import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "node:crypto";

// Webhook direto da Meta (Cloud API): verificação GET + status assinados com App Secret.
export const Route = createFileRoute("/api/public/whatsapp/meta")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const u = new URL(request.url);
        const token = process.env["WHATSAPP_VERIFY_TOKEN"];
        if (token && u.searchParams.get("hub.mode") === "subscribe" && u.searchParams.get("hub.verify_token") === token) {
          return new Response(u.searchParams.get("hub.challenge") ?? "", { status: 200 });
        }
        return new Response("Proibido", { status: 403 });
      },
      POST: async ({ request }) => {
        const secret = process.env["WHATSAPP_APP_SECRET"];
        if (!secret) return new Response("Não configurado", { status: 500 });
        const corpo = await request.text();
        if (corpo.length > 4 * 1024 * 1024) return new Response("Muito grande", { status: 413 });
        const assinatura = request.headers.get("x-hub-signature-256") ?? "";
        const esperado = "sha256=" + createHmac("sha256", secret).update(corpo).digest("hex");
        const a = Buffer.from(assinatura), b = Buffer.from(esperado);
        if (a.length !== b.length || !timingSafeEqual(a, b)) return new Response("Assinatura inválida", { status: 401 });
        let payload: any;
        try { payload = JSON.parse(corpo); } catch { return new Response("JSON inválido", { status: 400 }); }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const wa = await import("@/server/whatsapp.server");
        const hash = createHmac("sha256", secret).update(corpo).digest("hex").slice(0, 40);
        let falhou = false;
        const entradas: any[] = Array.isArray(payload?.entry) ? payload.entry : [];
        for (const [i, entry] of entradas.entries()) {
          for (const [j, change] of (Array.isArray(entry?.changes) ? entry.changes : []).entries()) {
            const campo = change?.field === "messages" && change?.value?.statuses ? "status" : change?.value?.messages ? "message" : String(change?.field ?? "desconhecido");
            const deliveryId = `meta-${hash}-${i}-${j}`;
            const ev = { object: payload.object, entry: [{ ...entry, changes: [change] }] };
            const { error } = await supabaseAdmin.from("whatsapp_webhook_events")
              .upsert({ delivery_id: deliveryId, event: `whatsapp.${campo}`, payload: ev as never }, { onConflict: "delivery_id", ignoreDuplicates: true });
            if (error) return new Response("Falha ao gravar", { status: 500 });
            const { data: row } = await supabaseAdmin.from("whatsapp_webhook_events").select("*").eq("delivery_id", deliveryId).single();
            if (!row) return new Response("Falha ao ler", { status: 500 });
            try { await wa.processarEvento(supabaseAdmin, row); } catch (e) {
              falhou = true;
              await supabaseAdmin.from("whatsapp_webhook_events").update({ processing_error: e instanceof Error ? e.message : String(e), attempts: row.attempts + 1 }).eq("id", row.id);
            }
          }
        }
        if (falhou) return new Response("Falha ao processar", { status: 500 });
        await wa.processarEventosPendentes(supabaseAdmin, 5);
        return new Response("ok");
      },
    },
  },
});
