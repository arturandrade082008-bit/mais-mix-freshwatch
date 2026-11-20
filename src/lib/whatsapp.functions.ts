import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { TEMPLATE_CORPO, TEMPLATE_EXEMPLO, normalizarTelefone } from "@/lib/whatsapp-mensagem";

async function exigirAdmin(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (error || !data) throw new Error("Apenas administradores podem realizar esta ação.");
}

export const statusWhatsapp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context);
    const wa = await import("@/server/whatsapp.server");
    if (!wa.whatsappConfigurado()) return { conectado: false as const };
    const { data: cfg } = await context.supabase.from("configuracoes").select("*").eq("id", 1).single();
    const [num, tpl] = await Promise.all([
      wa.gateway("/phone_number?fields=display_phone_number,verified_name,quality_rating"),
      wa.gateway(`/message_templates?name=${encodeURIComponent(cfg?.whatsapp_template_nome ?? "")}&fields=name,status,language`),
    ]);
    const modelos: { name: string; status: string; language: string }[] = tpl.json?.data ?? [];
    const modelo = modelos.find((m) => m.name === cfg?.whatsapp_template_nome && m.language === cfg?.whatsapp_template_idioma) ?? modelos[0] ?? null;
    return {
      conectado: true as const,
      numero: num.ok ? (num.json as { display_phone_number?: string; verified_name?: string; quality_rating?: string }) : null,
      erroNumero: num.ok ? null : `HTTP ${num.status}: ${num.texto.slice(0, 200)}`,
      modelo,
      erroModelo: tpl.ok ? null : `HTTP ${tpl.status}: ${tpl.texto.slice(0, 200)}`,
    };
  });

export const criarModeloWhatsapp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context);
    const wa = await import("@/server/whatsapp.server");
    const { data: cfg } = await context.supabase.from("configuracoes").select("*").eq("id", 1).single();
    const r = await wa.gateway("/message_templates", {
      method: "POST",
      body: {
        name: cfg?.whatsapp_template_nome ?? "alerta_validade_maismix",
        language: cfg?.whatsapp_template_idioma ?? "pt_BR",
        category: "UTILITY",
        components: [{ type: "BODY", text: TEMPLATE_CORPO, example: { body_text: [TEMPLATE_EXEMPLO] } }],
      },
    });
    if (!r.ok) throw new Error(`O WhatsApp recusou o modelo (HTTP ${r.status}): ${r.json?.error?.error_user_msg ?? r.json?.error?.message ?? r.texto.slice(0, 300)}`);
    return { status: r.json?.status ?? "PENDING" };
  });

export const enviarTesteWhatsapp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ telefone: z.string().min(8).max(30), modo: z.enum(["template", "texto"]) }).parse(i))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const tel = normalizarTelefone(data.telefone);
    if (!tel) throw new Error("Número inválido. Use DDD + número, ex.: (11) 98765-4321.");
    const wa = await import("@/server/whatsapp.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: cfg } = await supabaseAdmin.from("configuracoes").select("*").eq("id", 1).single();
    const mensagem = "✅ Teste do sistema de validades – Supermercado Mais Mix. Se você recebeu esta mensagem, a integração com o WhatsApp está funcionando.";
    const { data: envio, error } = await supabaseAdmin
      .from("whatsapp_envios")
      .insert({
        telefone: tel,
        tipo: "teste",
        modo: data.modo,
        produto_nome: data.modo === "template" ? (TEMPLATE_EXEMPLO[0] ?? "Produto de teste") : "Mensagem de teste",
        mensagem,
        parametros: TEMPLATE_EXEMPLO,
        status: "enviando",
        tentativas: 1,
      })
      .select()
      .single();
    if (error || !envio) throw new Error("Falha ao registrar envio: " + error?.message);
    const r = await wa.gateway("/messages", {
      method: "POST",
      body: wa.corpoEnvio({
        telefone: tel,
        modo: data.modo,
        mensagem,
        parametros: TEMPLATE_EXEMPLO,
        templateNome: cfg?.whatsapp_template_nome ?? "",
        templateIdioma: cfg?.whatsapp_template_idioma ?? "pt_BR",
      }),
    });
    const agora = new Date().toISOString();
    if (r.ok && r.json?.messages?.[0]?.id) {
      await supabaseAdmin
        .from("whatsapp_envios")
        .update({ status: "accepted", wa_message_id: r.json.messages[0].id, enviado_em: agora, updated_at: agora })
        .eq("id", envio.id);
      await wa.processarEventosPendentes(supabaseAdmin, 10);
      return { ok: true };
    }
    const msg = `HTTP ${r.status}: ${r.json?.error?.error_user_msg ?? r.json?.error?.message ?? r.texto.slice(0, 300)}`;
    await supabaseAdmin.from("whatsapp_envios").update({ status: "failed", erro: msg, failed_at: agora, updated_at: agora }).eq("id", envio.id);
    throw new Error("O WhatsApp recusou o envio — " + msg);
  });

export const verificarAgora = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await exigirAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { executarVerificacao } = await import("@/server/alertas.server");
    return executarVerificacao(supabaseAdmin, 20000);
  });

export const reenviarEnvio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await exigirAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("whatsapp_envios")
      .update({ status: "pendente", tentativas: 0, erro: null, wa_message_id: null, failed_at: null, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .in("status", ["failed", "incerto"]);
    if (error) throw new Error(error.message);
    const { data: cfg } = await supabaseAdmin.from("configuracoes").select("*").eq("id", 1).single();
    const { enviarPendentes } = await import("@/server/whatsapp.server");
    if (!cfg) throw new Error("Configurações não encontradas.");
    return enviarPendentes(supabaseAdmin, cfg, Date.now() + 15000, 10);
  });

/** Verificação imediata após cadastro/alteração de lote (qualquer funcionário ativo). Idempotente. */
export const verificarImediato = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: ativo } = await context.supabase.rpc("is_active_staff");
    if (!ativo) throw new Error("Usuário sem permissão.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { executarVerificacao } = await import("@/server/alertas.server");
    const r = await executarVerificacao(supabaseAdmin, 8000, false);
    return { alertasCriados: r.alertasCriados, enviados: r.enviados, falhas: r.falhas };
  });

/** Resumo para a área "Automação de alertas" do painel (admin/gerência). */
export const resumoAutomacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: a }, { data: g }] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "gerencia" }),
    ]);
    if (!a && !g) throw new Error("Sem permissão.");
    const wa = await import("@/server/whatsapp.server");
    const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
    const conta = async (st: string[]) => {
      const { count } = await sb.from("whatsapp_envios").select("id", { count: "exact", head: true }).eq("tipo", "alerta").in("status", st);
      return count ?? 0;
    };
    const [cfg, enviados, pendentes, falhas, risco] = await Promise.all([
      sb.from("configuracoes").select("ultima_verificacao, whatsapp_ativo").eq("id", 1).single(),
      conta(["accepted", "sent", "delivered", "read"]),
      conta(["pendente", "enviando"]),
      conta(["failed", "incerto"]),
      sb.from("v_lotes").select("id", { count: "exact", head: true }).gt("quantidade", 0).lte("dias_restantes", 30),
    ]);
    // próxima execução: 08:00 de São Paulo (11:00 UTC)
    const prox = new Date(); prox.setUTCHours(11, 0, 0, 0);
    if (prox.getTime() <= Date.now()) prox.setUTCDate(prox.getUTCDate() + 1);
    return {
      conectado: wa.whatsappConfigurado(),
      ativo: cfg.data?.whatsapp_ativo ?? false,
      ultima: cfg.data?.ultima_verificacao ?? null,
      proxima: prox.toISOString(),
      enviados, pendentes, falhas, risco: risco.count ?? 0,
    };
  });
