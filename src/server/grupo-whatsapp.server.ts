import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { proximaTentativa, MAX_TENTATIVAS } from "./whatsapp.server";

type Admin = SupabaseClient<Database>;
type Envio = Database["public"]["Tables"]["whatsapp_envios"]["Row"];

/** Ponto de integração do provedor externo escolhido pelo OWNER. Nenhum envio é simulado. */
async function enviarPeloProvedor(_envio: Envio): Promise<{ id: string }> {
  throw new Error("O provedor de grupos ainda não foi identificado e conectado.");
}

/** Processa somente a fila do provedor de grupos; a fila Meta permanece separada. */
export async function enviarFilaGrupo(admin: Admin, prazo: number, limite = 20) {
  const resultado = { enviados: 0, falhas: 0, adiados: 0 };
  const { data, error } = await admin.from("whatsapp_envios").select("*")
    .eq("status", "pendente").neq("provedor", "meta").lt("tentativas", MAX_TENTATIVAS)
    .lte("proximo_envio_em", new Date().toISOString()).order("created_at").limit(limite);
  if (error) throw new Error(error.message);
  for (const envio of data ?? []) {
    if (Date.now() > prazo) { resultado.adiados++; continue; }
    const tentativas = envio.tentativas + 1;
    const { data: claim } = await admin.from("whatsapp_envios").update({ status: "enviando", tentativas, updated_at: new Date().toISOString() })
      .eq("id", envio.id).eq("status", "pendente").select("id");
    if (!claim?.length) continue;
    try {
      const r = await enviarPeloProvedor(envio);
      const agora = new Date().toISOString();
      await admin.from("whatsapp_envios").update({ status: "accepted", wa_message_id: r.id, enviado_em: agora, erro: null, updated_at: agora }).eq("id", envio.id);
      await admin.from("configuracoes").update({ whatsapp_ultima_mensagem_em: agora, whatsapp_ultimo_erro: null }).eq("id", 1);
      resultado.enviados++;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const agora = new Date().toISOString();
      const final = tentativas >= MAX_TENTATIVAS;
      await admin.from("whatsapp_envios").update({
        status: final ? "failed" : "pendente",
        erro: msg,
        failed_at: final ? agora : null,
        proximo_envio_em: final ? agora : proximaTentativa(tentativas),
        updated_at: agora,
      }).eq("id", envio.id);
      await admin.from("configuracoes").update({ whatsapp_ultimo_erro: msg.slice(0, 1000), updated_at: agora }).eq("id", 1);
      resultado.falhas++;
    }
  }
  return resultado;
}
