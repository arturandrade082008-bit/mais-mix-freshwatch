import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { etapaAlerta } from "@/lib/validade";
import { montarMensagem, montarMensagemGrupo, parametrosTemplate, type DadosGrupoAlerta } from "@/lib/whatsapp-mensagem";
import { proximaCobrancaISO, tempoAberto } from "@/lib/automacao";
import type { VLote } from "@/lib/tipos";
import { enviarPendentes, processarEventosPendentes, whatsappConfigurado } from "./whatsapp.server";
import { enviarFilaGrupo } from "./grupo-whatsapp.server";

type Admin = SupabaseClient<Database>;
type Cfg = Database["public"]["Tables"]["configuracoes"]["Row"];
type Pendencia = Database["public"]["Tables"]["alerta_pendencias"]["Row"];
type Alerta = Database["public"]["Tables"]["alertas"]["Row"];
type EnvioInsert = Database["public"]["Tables"]["whatsapp_envios"]["Insert"];
type Responsavel = Database["public"]["Tables"]["whatsapp_responsaveis"]["Row"];
type TipoGrupo = DadosGrupoAlerta["tipo"];

async function buscarEmBlocos<T>(ids: string[], buscar: (bloco: string[]) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await buscar(ids.slice(i, i + 200));
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
  }
  return out;
}

async function inserirFila(admin: Admin, linhas: EnvioInsert[]) {
  if (!linhas.length) return [] as { id: string; chave_dedupe: string | null }[];
  const { data, error } = await admin.from("whatsapp_envios").insert(linhas).select("id,chave_dedupe");
  if (!error) return data ?? [];
  if (error.code !== "23505") throw new Error(error.message);
  const inseridos: { id: string; chave_dedupe: string | null }[] = [];
  for (const linha of linhas) {
    const r = await admin.from("whatsapp_envios").insert(linha).select("id,chave_dedupe");
    if (r.error?.code === "23505") continue;
    if (r.error) throw new Error(r.error.message);
    inseridos.push(...(r.data ?? []));
  }
  return inseridos;
}

function mensagemGrupo(p: Pendencia, a: Alerta, l: VLote, tipo: TipoGrupo, agora: number) {
  return montarMensagemGrupo({
    produto: l.produto_nome,
    marca: l.marca,
    quantidade: Number(l.quantidade),
    unidade: l.unidade_medida,
    validade: l.data_validade,
    dias: l.dias_restantes,
    setor: l.setor_nome,
    responsavelCadastro: p.responsavel_nome,
    loja: l.loja_nome,
    lote: l.codigo_lote,
    abertaHa: tempoAberto(p.created_at, agora),
    tipo,
  });
}

function linhaGrupo(cfg: Cfg, p: Pendencia, a: Alerta, l: VLote, tipo: TipoGrupo, sequencia: number, agora: number): EnvioInsert {
  const grupoId = cfg.whatsapp_grupo_id!;
  return {
    alerta_id: a.id,
    lote_id: l.id,
    pendencia_id: p.id,
    store_id: p.store_id,
    responsavel_nome: p.responsavel_nome,
    telefone: grupoId,
    produto_nome: l.produto_nome,
    etapa: a.etapa,
    tipo: tipo === "inicial" ? "alerta" : tipo,
    modo: "texto",
    mensagem: mensagemGrupo(p, a, l, tipo, agora),
    destino_tipo: "grupo",
    grupo_id: grupoId,
    grupo_nome: cfg.whatsapp_grupo_nome,
    provedor: cfg.whatsapp_provedor,
    chave_dedupe: `grupo:${p.id}:${sequencia}`,
  };
}

function linhaIndividual(cfg: Cfg, p: Pendencia, a: Alerta, l: VLote, r: Responsavel, tipo: TipoGrupo, sequencia: number, agora: number): EnvioInsert {
  return {
    alerta_id: a.id,
    lote_id: l.id,
    pendencia_id: p.id,
    store_id: p.store_id,
    responsavel_id: r.id,
    responsavel_nome: r.nome,
    telefone: r.telefone,
    produto_nome: l.produto_nome,
    etapa: a.etapa,
    tipo: tipo === "inicial" ? "alerta" : tipo,
    modo: "texto",
    mensagem: mensagemGrupo(p, a, l, tipo, agora),
    destino_tipo: "individual",
    grupo_id: cfg.whatsapp_grupo_id,
    grupo_nome: cfg.whatsapp_grupo_nome,
    provedor: cfg.whatsapp_provedor,
    chave_dedupe: `individual:${p.id}:${r.id}:${sequencia}`,
  };
}

/** Cria e reconcilia alertas iniciais e cobranças, sem duplicar mensagens. */
async function prepararFilaGrupo(admin: Admin, cfg: Cfg) {
  if (!cfg.whatsapp_grupo_ativo || !cfg.whatsapp_grupo_id || !cfg.whatsapp_teste_aceito_em) return { criados: 0, cobrancas: 0 };
  const { data: pendencias, error } = await admin.from("alerta_pendencias").select("*").eq("status", "aberta").order("created_at").limit(1000);
  if (error) throw new Error(error.message);
  const lista = pendencias ?? [];
  if (!lista.length) return { criados: 0, cobrancas: 0 };
  const alertas = await buscarEmBlocos<Alerta>(lista.map((p) => p.alerta_id), (ids) => admin.from("alertas").select("*").in("id", ids));
  const mapaAlertas = new Map(alertas.map((a) => [a.id, a]));
  const loteIds = Array.from(new Set(alertas.map((a) => a.lote_id)));
  const lotes = await buscarEmBlocos<VLote>(loteIds, async (ids) => {
    const r = await admin.from("v_lotes").select("*").in("id", ids);
    return { data: (r.data ?? []) as unknown as VLote[], error: r.error };
  });
  const mapaLotes = new Map(lotes.map((l) => [l.id, l]));
  const agora = Date.now();
  const { data: responsaveis, error: eResp } = cfg.whatsapp_individual_complementar
    ? await admin.from("whatsapp_responsaveis").select("*").eq("ativo", true)
    : { data: [] as Responsavel[], error: null };
  if (eResp) throw new Error(eResp.message);
  const linhas: EnvioInsert[] = [];
  const cobrancas: { p: Pendencia; sequencia: number; tipo: TipoGrupo }[] = [];
  for (const p of lista) {
    const a = mapaAlertas.get(p.alerta_id);
    const l = a ? mapaLotes.get(a.lote_id) : undefined;
    if (!a || !l) continue;
    linhas.push(linhaGrupo(cfg, p, a, l, "inicial", 0, agora));
    const vencida = p.proxima_cobranca_em !== null && new Date(p.proxima_cobranca_em).getTime() <= agora;
    if (vencida) {
      const sequencia = p.cobrancas + 1;
      const escalada = p.escalada_em !== null || agora - new Date(p.created_at).getTime() >= cfg.escalacao_horas * 3_600_000;
      const tipo: TipoGrupo = escalada ? "escalacao" : "cobranca";
      linhas.push(linhaGrupo(cfg, p, a, l, tipo, sequencia, agora));
      cobrancas.push({ p, sequencia, tipo });
    }
    for (const r of responsaveis ?? []) {
      if (r.store_id !== p.store_id || (r.setor_id && r.setor_id !== l.setor_id) || !(r.etapas ?? []).includes(a.etapa)) continue;
      linhas.push(linhaIndividual(cfg, p, a, l, r, "inicial", 0, agora));
      if (vencida) {
        const sequencia = p.cobrancas + 1;
        const escalada = p.escalada_em !== null || agora - new Date(p.created_at).getTime() >= cfg.escalacao_horas * 3_600_000;
        // Após escalar, somente os contatos gerais recebem a cobrança complementar.
        if (!escalada || r.setor_id === null) linhas.push(linhaIndividual(cfg, p, a, l, r, escalada ? "escalacao" : "cobranca", sequencia, agora));
      }
    }
  }
  const inseridos = await inserirFila(admin, linhas);
  const agoraISO = new Date(agora).toISOString();
  let totalCobrancas = 0;
  for (const { p, sequencia, tipo } of cobrancas) {
    const { data: atualizada, error: eUpdate } = await admin.from("alerta_pendencias").update({
      cobrancas: sequencia,
      ultima_cobranca_em: agoraISO,
      proxima_cobranca_em: proximaCobrancaISO(cfg.cobranca_intervalo_horas, agora),
      escalada_em: tipo === "escalacao" ? (p.escalada_em ?? agoraISO) : p.escalada_em,
      updated_at: agoraISO,
    }).eq("id", p.id).eq("status", "aberta").eq("cobrancas", p.cobrancas).select("id");
    if (eUpdate) throw new Error(eUpdate.message);
    if (!atualizada?.length) continue;
    totalCobrancas++;
    const { error: eEvento } = await admin.from("pendencia_eventos").insert({
      pendencia_id: p.id,
      store_id: p.store_id,
      tipo,
      descricao: tipo === "escalacao" ? `Pendência escalada para a gerência após ${cfg.escalacao_horas} h.` : `Cobrança ${sequencia} preparada para o grupo.`,
      dados: { sequencia, grupo: cfg.whatsapp_grupo_nome },
    });
    if (eEvento) throw new Error(eEvento.message);
  }
  return { criados: inseridos.length, cobrancas: totalCobrancas };
}

/** Verificação diária e imediata: cria alertas por etapa e processa as filas reais. */
export async function executarVerificacao(admin: Admin, orcamentoMs = 4000, registrarVerificacao = true) {
  const prazo = Date.now() + orcamentoMs;
  const { data: cfg, error: eCfg } = await admin.from("configuracoes").select("*").eq("id", 1).single();
  if (eCfg || !cfg) throw new Error("Configurações não encontradas");
  const etapas = (cfg.etapas_alerta ?? []).filter((e) => e >= 0);
  const maxEtapa = Math.max(0, ...etapas);
  const lotes: VLote[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await admin.from("v_lotes").select("*").gt("quantidade", 0).lte("dias_restantes", maxEtapa).range(de, de + 999);
    if (error) throw new Error(error.message);
    lotes.push(...((data ?? []) as unknown as VLote[]));
    if (!data || data.length < 1000) break;
  }
  const candidatos = lotes.map((l) => ({ l, etapa: etapaAlerta(l.dias_restantes, etapas, cfg.alertar_vencidos) }))
    .filter((c): c is { l: VLote; etapa: number } => c.etapa !== null);
  const novos: Alerta[] = [];
  for (let i = 0; i < candidatos.length; i += 500) {
    const fatia = candidatos.slice(i, i + 500).map(({ l, etapa }) => ({
      lote_id: l.id, etapa, data_validade: l.data_validade, dias_restantes: l.dias_restantes,
      produto_nome: l.produto_nome, marca: l.marca, setor_id: l.setor_id, setor_nome: l.setor_nome,
      quantidade: l.quantidade, store_id: l.store_id,
    }));
    const { data, error } = await admin.from("alertas").upsert(fatia, { onConflict: "lote_id,etapa,data_validade", ignoreDuplicates: true }).select();
    if (error) throw new Error(error.message);
    novos.push(...(data ?? []));
  }

  let enviosMetaCriados = 0;
  if (cfg.whatsapp_ativo && novos.length) {
    const { data: resp } = await admin.from("whatsapp_responsaveis").select("*").eq("ativo", true);
    const porLote = new Map(lotes.map((l) => [l.id, l]));
    const linhas: EnvioInsert[] = [];
    for (const a of novos) {
      const l = porLote.get(a.lote_id);
      if (!l) continue;
      const dados = { produto: l.produto_nome, marca: l.marca, quantidade: Number(l.quantidade), unidade: l.unidade_medida, validade: l.data_validade, dias: l.dias_restantes, setor: l.setor_nome, responsavelCadastro: l.criado_por_nome };
      for (const r of resp ?? []) {
        if (r.store_id !== l.store_id || (r.setor_id && r.setor_id !== l.setor_id) || !(r.etapas ?? []).includes(a.etapa)) continue;
        linhas.push({ alerta_id: a.id, lote_id: l.id, store_id: l.store_id, responsavel_id: r.id, responsavel_nome: r.nome, telefone: r.telefone, produto_nome: l.produto_nome, etapa: a.etapa, tipo: "alerta", modo: cfg.whatsapp_modo, mensagem: montarMensagem(dados), parametros: parametrosTemplate(dados), provedor: "meta", destino_tipo: "individual" });
      }
    }
    for (let i = 0; i < linhas.length; i += 500) {
      const { data, error } = await admin.from("whatsapp_envios").upsert(linhas.slice(i, i + 500), { onConflict: "alerta_id,responsavel_id", ignoreDuplicates: true }).select("id");
      if (error) throw new Error(error.message);
      enviosMetaCriados += data?.length ?? 0;
    }
  }

  const grupo = await prepararFilaGrupo(admin, cfg);
  const envioMeta = cfg.whatsapp_ativo ? await enviarPendentes(admin, cfg, prazo) : { enviados: 0, falhas: 0, adiados: 0 };
  const envioGrupo = cfg.whatsapp_grupo_ativo ? await enviarFilaGrupo(admin, prazo) : { enviados: 0, falhas: 0, adiados: 0 };
  await processarEventosPendentes(admin, 20);
  if (registrarVerificacao) await admin.from("configuracoes").update({ ultima_verificacao: new Date().toISOString() }).eq("id", 1);
  return {
    lotesVerificados: lotes.length,
    alertasCriados: novos.length,
    enviosCriados: enviosMetaCriados + grupo.criados,
    cobrancasCriadas: grupo.cobrancas,
    enviados: envioMeta.enviados + envioGrupo.enviados,
    falhas: envioMeta.falhas + envioGrupo.falhas,
    adiados: envioMeta.adiados + envioGrupo.adiados,
    whatsappAtivo: cfg.whatsapp_ativo,
    grupoAtivo: cfg.whatsapp_grupo_ativo,
    whatsappConectado: whatsappConfigurado(),
  };
}
