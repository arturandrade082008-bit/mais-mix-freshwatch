import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Contexto = { supabase: any; userId: string };
async function exigirOwner(ctx: Contexto) {
  const { data, error } = await ctx.supabase.rpc("is_owner");
  if (error || !data) throw new Error("Acesso exclusivo do OWNER.");
}
const limpar = (s: string) => s.replace(/[%_]/g, "").slice(0, 120);
const filtros = z.object({
  busca: z.string().max(120).optional(),
  setor: z.string().uuid().optional(),
  funcionario: z.string().max(120).optional(),
  status: z.string().max(30).optional(),
  etapa: z.number().int().min(-365).max(365).optional(),
  inicio: z.string().datetime().optional(),
  fim: z.string().datetime().optional(),
});

export const carregarAutomacao = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => filtros.parse(v))
  .handler(async ({ context, data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    await exigirOwner(context);
    let envios = context.supabase.from("v_automacao_envios").select("*").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(100);
    let pendencias = context.supabase.from("v_automacao_pendencias").select("*").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(100);
    if (data.busca) {
      const q = `%${limpar(data.busca)}%`;
      envios = envios.ilike("produto_nome", q);
      pendencias = pendencias.ilike("produto_nome", q);
    }
    if (data.setor) {
      envios = envios.eq("setor_id", data.setor);
      pendencias = pendencias.eq("setor_id", data.setor);
    }
    if (data.funcionario) {
      const q = `%${limpar(data.funcionario)}%`;
      envios = envios.ilike("responsavel_nome", q);
      pendencias = pendencias.ilike("responsavel_nome", q);
    }
    if (data.status) {
      if (["aberta", "resolvida"].includes(data.status)) pendencias = pendencias.eq("status", data.status);
      else envios = envios.eq("status", data.status);
    }
    if (data.etapa !== undefined) {
      envios = envios.eq("etapa", data.etapa);
      pendencias = pendencias.eq("etapa", data.etapa);
    }
    if (data.inicio) {
      envios = envios.gte("created_at", data.inicio);
      pendencias = pendencias.gte("created_at", data.inicio);
    }
    if (data.fim) {
      envios = envios.lte("created_at", data.fim);
      pendencias = pendencias.lte("created_at", data.fim);
    }
    const conta = (table: "whatsapp_envios" | "alerta_pendencias", statuses?: string[]) => {
      let q = context.supabase.from(table).select("id", { count: "exact", head: true });
      if (statuses) q = q.in("status", statuses);
      return q;
    };
    const [cfg, ev, pe, enviados, falhas, abertas, resolvidas, ultima] = await Promise.all([
      context.supabase.from("configuracoes").select("*").eq("id", 1).single(),
      envios,
      pendencias,
      conta("whatsapp_envios", ["accepted", "sent", "delivered", "read"]),
      conta("whatsapp_envios", ["failed", "incerto"]),
      conta("alerta_pendencias", ["aberta"]),
      conta("alerta_pendencias", ["resolvida"]),
      context.supabase.from("whatsapp_envios").select("created_at,enviado_em,produto_nome,status").in("status", ["accepted", "sent", "delivered", "read"]).order("enviado_em", { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (cfg.error || ev.error || pe.error) throw new Error("Não foi possível carregar a automação.");
    return {
      configuracao: cfg.data,
      envios: ev.data ?? [],
      pendencias: pe.data ?? [],
      kpis: {
        enviados: enviados.count ?? 0,
        falhas: falhas.count ?? 0,
        abertas: abertas.count ?? 0,
        resolvidas: resolvidas.count ?? 0,
      },
      ultima: ultima.data ?? null,
    };
  });

export const salvarAutomacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({
    ativo: z.boolean(),
    individual: z.boolean(),
    intervalo: z.number().int().min(1).max(720),
    escalacao: z.number().int().min(1).max(720),
  }).parse(v))
  .handler(async ({ context, data }) => {
    await exigirOwner(context);
    const { data: cfg, error: eCfg } = await context.supabase.from("configuracoes").select("whatsapp_grupo_id,whatsapp_conexao_status,whatsapp_teste_aceito_em").eq("id", 1).single();
    if (eCfg) throw new Error("Não foi possível validar a conexão.");
    if (data.ativo && (!cfg.whatsapp_grupo_id || cfg.whatsapp_conexao_status !== "conectado" || !cfg.whatsapp_teste_aceito_em)) {
      throw new Error("Conecte o WhatsApp, selecione o grupo e obtenha um teste aceito pelo provedor antes de ativar.");
    }
    const { error } = await context.supabase.from("configuracoes").update({
      whatsapp_grupo_ativo: data.ativo,
      whatsapp_individual_complementar: data.individual,
      cobranca_intervalo_horas: data.intervalo,
      escalacao_horas: data.escalacao,
      updated_at: new Date().toISOString(),
    }).eq("id", 1);
    if (error) throw new Error("Não foi possível salvar as configurações.");
    return { ok: true };
  });

export const resolverPendencia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({
    id: z.string().uuid(),
    acao: z.enum(["retirada", "transferencia", "outra"]),
    retirado: z.boolean(),
    transferido: z.boolean(),
    observacoes: z.string().trim().min(2).max(1000),
  }).parse(v))
  .handler(async ({ context, data }) => {
    const { data: total, error } = await context.supabase.rpc("resolver_pendencia", {
      p_id: data.id,
      p_acao: data.acao,
      p_retirado: data.retirado,
      p_transferido: data.transferido,
      p_obs: data.observacoes,
    });
    if (error) throw new Error(error.message);
    return { resolvidas: total ?? 0 };
  });
