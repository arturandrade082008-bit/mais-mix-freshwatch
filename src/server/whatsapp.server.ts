// Integração WhatsApp (somente servidor). Credenciais nunca saem daqui.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Admin = SupabaseClient<Database>;
const GATEWAY_URL = "https://connector-gateway.lovable.dev/whatsapp";

function modoDireto() {
  return Boolean(process.env["WHATSAPP_ACCESS_TOKEN"] && process.env["WHATSAPP_PHONE_NUMBER_ID"]);
}
function modoConector() {
  return Boolean(process.env["LOVABLE_API_KEY"] && process.env["WHATSAPP_API_KEY"]);
}

/** Conectado pela conexão Lovable ou pelas credenciais próprias da Meta (Cloud API). */
export function whatsappConfigurado() {
  return modoConector() || modoDireto();
}

const GRAPH_URL = "https://graph.facebook.com/v21.0";

function urlDireta(path: string) {
  const phone = process.env["WHATSAPP_PHONE_NUMBER_ID"]!;
  const waba = process.env["WHATSAPP_BUSINESS_ACCOUNT_ID"];
  const [base, qs] = path.split("?");
  const q = qs ? `?${qs}` : "";
  if (base === "/messages") return `${GRAPH_URL}/${phone}/messages${q}`;
  if (base === "/phone_number") return `${GRAPH_URL}/${phone}${q}`;
  if (base === "/message_templates") {
    if (!waba) throw new Error("WHATSAPP_BUSINESS_ACCOUNT_ID não configurado");
    return `${GRAPH_URL}/${waba}/message_templates${q}`;
  }
  throw new Error("Operação do WhatsApp não suportada: " + base);
}

export async function gateway(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  let url: string;
  let auth: Record<string, string>;
  if (modoConector()) {
    url = `${GATEWAY_URL}${path}`;
    auth = { Authorization: `Bearer ${process.env["LOVABLE_API_KEY"]}`, "X-Connection-Api-Key": process.env["WHATSAPP_API_KEY"]! };
  } else if (modoDireto()) {
    url = urlDireta(path);
    auth = { Authorization: `Bearer ${process.env["WHATSAPP_ACCESS_TOKEN"]}` };
  } else {
    throw new Error("WhatsApp não configurado: faltam as credenciais da Meta.");
  }
  const res = await fetch(url, {
    method: init.method ?? "GET",
    headers: { ...auth, "Content-Type": "application/json", ...(init.headers ?? {}) },
    body: init.body === undefined ? null : JSON.stringify(init.body),
  });
  const texto = await res.text();
  let json: any = null;
  try {
    json = texto ? JSON.parse(texto) : null;
  } catch {
    json = null;
  }
  if (!res.ok) console.error(`WhatsApp [${res.status}] ${path}: ${texto.slice(0, 500)}`);
  return { ok: res.ok, status: res.status, texto, json };
}

/** Erros que não adianta repetir (número inválido, modelo inexistente/não aprovado, parâmetros, permissão). */
const CODIGOS_PERMANENTES = new Set([100, 131008, 131009, 131021, 131026, 131030, 131051, 132000, 132001, 132005, 132007, 132012, 132015, 132016, 190, 200, 10]);
export function erroTemporario(status: number, codigo?: number) {
  if (codigo !== undefined && CODIGOS_PERMANENTES.has(codigo)) return false;
  return status >= 500 || status === 429 || codigo === 4 || codigo === 80007 || codigo === 130429 || codigo === 131048 || codigo === 131056;
}
export const MAX_TENTATIVAS = 5;
/** Intervalo progressivo: 5, 15, 45, 135 min… (máx. 6 h). */
export function proximaTentativa(tentativas: number, agora = Date.now()) {
  const min = Math.min(5 * 3 ** Math.max(0, tentativas - 1), 360);
  return new Date(agora + min * 60_000).toISOString();
}

export function corpoEnvio(opts: {
  telefone: string;
  modo: "template" | "texto";
  mensagem: string;
  parametros: string[];
  templateNome: string;
  templateIdioma: string;
}) {
  if (opts.modo === "texto") {
    return { messaging_product: "whatsapp", to: opts.telefone, type: "text", text: { body: opts.mensagem } };
  }
  return {
    messaging_product: "whatsapp",
    to: opts.telefone,
    type: "template",
    template: {
      name: opts.templateNome,
      language: { code: opts.templateIdioma },
      components: [{ type: "body", parameters: opts.parametros.map((t) => ({ type: "text", text: t })) }],
    },
  };
}

function erroDoGateway(r: { status: number; texto: string; json: any }) {
  const e = r.json?.error;
  const msg = e?.error_user_msg || e?.message || r.texto.slice(0, 300);
  return `HTTP ${r.status}${e?.code ? ` (código ${e.code})` : ""}: ${msg}`;
}

type Cfg = Database["public"]["Tables"]["configuracoes"]["Row"];

/** Envia os envios pendentes respeitando um orçamento de tempo. */
export async function enviarPendentes(admin: Admin, cfg: Cfg, prazo: number, limite = 40) {
  const resultado = { enviados: 0, falhas: 0, adiados: 0 };
  if (!whatsappConfigurado()) return resultado;

  // envios travados em "enviando" há mais de 10 min ficam sem confirmação (nunca reenviados às cegas)
  await admin
    .from("whatsapp_envios")
    .update({ status: "incerto", erro: "Envio interrompido sem resposta do WhatsApp. Verifique antes de reenviar.", updated_at: new Date().toISOString() })
    .eq("status", "enviando")
    .lt("updated_at", new Date(Date.now() - 10 * 60_000).toISOString());

  const { data: fila, error } = await admin
    .from("whatsapp_envios")
    .select("*")
    .eq("status", "pendente")
    .eq("provedor", "meta")
    .lt("tentativas", MAX_TENTATIVAS)
    .lte("proximo_envio_em", new Date().toISOString())
    .order("created_at")
    .limit(limite);
  if (error) throw new Error(error.message);

  const lista = [...(fila ?? [])];
  const worker = async () => {
    while (lista.length) {
      if (Date.now() > prazo) {
        resultado.adiados += lista.length;
        lista.length = 0;
        return;
      }
      const e = lista.shift();
      if (!e) return;
      const tentativas = e.tentativas + 1;
      const { data: claim } = await admin
        .from("whatsapp_envios")
        .update({ status: "enviando", tentativas, updated_at: new Date().toISOString() })
        .eq("id", e.id)
        .eq("status", "pendente")
        .select("id");
      if (!claim || claim.length === 0) continue;
      try {
        const r = await gateway("/messages", {
          method: "POST",
          body: corpoEnvio({
            telefone: e.telefone,
            modo: (e.modo as "template" | "texto") ?? "template",
            mensagem: e.mensagem ?? "",
            parametros: (e.parametros as string[]) ?? [],
            templateNome: cfg.whatsapp_template_nome,
            templateIdioma: cfg.whatsapp_template_idioma,
          }),
        });
        const agora = new Date().toISOString();
        if (r.ok && r.json?.messages?.[0]?.id) {
          await admin
            .from("whatsapp_envios")
            .update({ status: "accepted", wa_message_id: r.json.messages[0].id, enviado_em: agora, erro: null, updated_at: agora })
            .eq("id", e.id);
          resultado.enviados++;
        } else {
          const temporario = erroTemporario(r.status, r.json?.error?.code);
          const final = !temporario || tentativas >= MAX_TENTATIVAS;
          await admin
            .from("whatsapp_envios")
            .update({
              status: final ? "failed" : "pendente",
              erro: erroDoGateway(r),
              failed_at: final ? agora : null,
              proximo_envio_em: final ? agora : proximaTentativa(tentativas),
              updated_at: agora,
            })
            .eq("id", e.id);
          resultado.falhas++;
        }
      } catch (err) {
        await admin
          .from("whatsapp_envios")
          .update({
            status: "incerto",
            erro: "Sem resposta do WhatsApp: " + (err instanceof Error ? err.message : String(err)),
            updated_at: new Date().toISOString(),
          })
          .eq("id", e.id);
        resultado.falhas++;
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return resultado;
}

type Evento = Database["public"]["Tables"]["whatsapp_webhook_events"]["Row"];

function backoff(tentativas: number) {
  const minutos = Math.min(2 ** tentativas, 360);
  return new Date(Date.now() + minutos * 60_000).toISOString();
}

/** Processa um evento armazenado de forma idempotente. Retorna "ok" ou "pendente". */
export async function processarEvento(admin: Admin, ev: Evento): Promise<"ok" | "pendente"> {
  if (ev.processed_at) return "ok";
  const value = (ev.payload as any)?.entry?.[0]?.changes?.[0]?.value ?? {};
  let pendente = false;

  if (ev.event === "whatsapp.status") {
    const statuses: any[] = Array.isArray(value.statuses) ? value.statuses : [];
    for (const s of statuses) {
      if (!s?.id || !s?.status) continue;
      const ts = s.timestamp ? new Date(Number(s.timestamp) * 1000).toISOString() : new Date().toISOString();
      const erro = Array.isArray(s.errors) && s.errors.length
        ? s.errors.map((x: any) => `${x.code ?? ""} ${x.title ?? ""} ${x.message ?? x.error_data?.details ?? ""}`.trim()).join("; ")
        : null;
      const { data, error } = await admin.rpc("aplicar_status_whatsapp", {
        p_wa_id: s.id,
        p_status: s.status,
        p_ts: ts,
        p_erro: erro as string,
      });
      if (error) throw new Error(error.message);
      if (!data) pendente = true;
    }
  }

  const agora = new Date().toISOString();
  if (pendente) {
    const antigo = Date.now() - new Date(ev.received_at).getTime() > 7 * 86400_000;
    const { error } = await admin
      .from("whatsapp_webhook_events")
      .update(
        antigo
          ? { processed_at: agora, processing_error: "Mensagem correspondente não encontrada" }
          : { processing_error: "Aguardando registro do envio", attempts: ev.attempts + 1, next_attempt_at: backoff(ev.attempts + 1) },
      )
      .eq("id", ev.id);
    if (error) throw new Error(error.message);
    return antigo ? "ok" : "pendente";
  }
  const { error } = await admin
    .from("whatsapp_webhook_events")
    .update({ processed_at: agora, processing_error: null, attempts: ev.attempts + 1 })
    .eq("id", ev.id);
  if (error) throw new Error(error.message);
  return "ok";
}

/** Recupera eventos não concluídos (status que chegaram antes do envio, falhas temporárias). */
export async function processarEventosPendentes(admin: Admin, limite = 20, ignorar?: string) {
  let q = admin
    .from("whatsapp_webhook_events")
    .select("*")
    .is("processed_at", null)
    .lte("next_attempt_at", new Date().toISOString())
    .order("next_attempt_at")
    .limit(limite);
  if (ignorar) q = q.neq("id", ignorar);
  const { data, error } = await q;
  if (error) return 0;
  let n = 0;
  for (const ev of data ?? []) {
    try {
      await processarEvento(admin, ev);
      n++;
    } catch (e) {
      await admin
        .from("whatsapp_webhook_events")
        .update({
          processing_error: e instanceof Error ? e.message : String(e),
          attempts: ev.attempts + 1,
          next_attempt_at: backoff(ev.attempts + 1),
        })
        .eq("id", ev.id);
    }
  }
  return n;
}
