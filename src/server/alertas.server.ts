import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { etapaAlerta } from "@/lib/validade";
import { montarMensagem, parametrosTemplate } from "@/lib/whatsapp-mensagem";
import type { VLote } from "@/lib/tipos";
import { enviarPendentes, processarEventosPendentes, whatsappConfigurado } from "./whatsapp.server";

type Admin = SupabaseClient<Database>;

/** Verificação diária: cria alertas por etapa (sem duplicar) e envia pelo WhatsApp. */
export async function executarVerificacao(admin: Admin, orcamentoMs = 4000, registrarVerificacao = true) {
  const prazo = Date.now() + orcamentoMs;
  const { data: cfg, error: eCfg } = await admin.from("configuracoes").select("*").eq("id", 1).single();
  if (eCfg || !cfg) throw new Error("Configurações não encontradas");

  const etapas = (cfg.etapas_alerta ?? []).filter((e) => e >= 0);
  const maxEtapa = Math.max(0, ...etapas);

  const lotes: VLote[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await admin
      .from("v_lotes")
      .select("*")
      .gt("quantidade", 0)
      .lte("dias_restantes", maxEtapa)
      .range(de, de + 999);
    if (error) throw new Error(error.message);
    lotes.push(...((data ?? []) as unknown as VLote[]));
    if (!data || data.length < 1000) break;
  }

  const candidatos = lotes
    .map((l) => ({ l, etapa: etapaAlerta(l.dias_restantes, etapas, cfg.alertar_vencidos) }))
    .filter((c): c is { l: VLote; etapa: number } => c.etapa !== null);

  const novos: Database["public"]["Tables"]["alertas"]["Row"][] = [];
  for (let i = 0; i < candidatos.length; i += 500) {
    const fatia = candidatos.slice(i, i + 500).map(({ l, etapa }) => ({
      lote_id: l.id,
      etapa,
      data_validade: l.data_validade,
      dias_restantes: l.dias_restantes,
      produto_nome: l.produto_nome,
      marca: l.marca,
      setor_id: l.setor_id,
      setor_nome: l.setor_nome,
      quantidade: l.quantidade,
    }));
    const { data, error } = await admin
      .from("alertas")
      .upsert(fatia, { onConflict: "lote_id,etapa,data_validade", ignoreDuplicates: true })
      .select();
    if (error) throw new Error(error.message);
    novos.push(...(data ?? []));
  }

  let enviosCriados = 0;
  if (cfg.whatsapp_ativo && novos.length) {
    const { data: resp } = await admin.from("whatsapp_responsaveis").select("*").eq("ativo", true);
    const porLote = new Map(lotes.map((l) => [l.id, l]));
    const linhas = [];
    for (const a of novos) {
      const l = porLote.get(a.lote_id);
      if (!l) continue;
      const dados = {
        produto: l.produto_nome,
        marca: l.marca,
        quantidade: Number(l.quantidade),
        unidade: l.unidade_medida,
        validade: l.data_validade,
        dias: l.dias_restantes,
        setor: l.setor_nome,
        responsavelCadastro: l.criado_por_nome,
      };
      for (const r of resp ?? []) {
        // Responsável só recebe alertas da própria unidade
        if (r.store_id !== l.store_id) continue;
        if (r.setor_id && r.setor_id !== l.setor_id) continue;
        if (!(r.etapas ?? []).includes(a.etapa)) continue;
        linhas.push({
          alerta_id: a.id,
          lote_id: l.id,
          responsavel_id: r.id,
          responsavel_nome: r.nome,
          telefone: r.telefone,
          produto_nome: l.produto_nome,
          etapa: a.etapa,
          tipo: "alerta",
          modo: cfg.whatsapp_modo,
          mensagem: montarMensagem(dados),
          parametros: parametrosTemplate(dados),
        });
      }
    }
    for (let i = 0; i < linhas.length; i += 500) {
      const { data, error } = await admin
        .from("whatsapp_envios")
        .upsert(linhas.slice(i, i + 500), { onConflict: "alerta_id,responsavel_id", ignoreDuplicates: true })
        .select("id");
      if (error) throw new Error(error.message);
      enviosCriados += data?.length ?? 0;
    }
  }

  const envio = cfg.whatsapp_ativo ? await enviarPendentes(admin, cfg, prazo) : { enviados: 0, falhas: 0, adiados: 0 };
  await processarEventosPendentes(admin, 20);
  if (registrarVerificacao) await admin.from("configuracoes").update({ ultima_verificacao: new Date().toISOString() }).eq("id", 1);

  return {
    lotesVerificados: lotes.length,
    alertasCriados: novos.length,
    enviosCriados,
    ...envio,
    whatsappAtivo: cfg.whatsapp_ativo,
    whatsappConectado: whatsappConfigurado(),
  };
}
