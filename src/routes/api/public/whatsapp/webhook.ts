import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhookRequest } from "@lovable.dev/webhooks-js";

export const Route = createFileRoute("/api/public/whatsapp/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["WHATSAPP_API_KEY"];
        if (!secret) return new Response("WhatsApp não configurado", { status: 500 });

        let payload: unknown;
        try {
          const v = await verifyWebhookRequest({ req: request, secret, maxBodyBytes: 4 * 1024 * 1024 });
          payload = v.payload;
        } catch {
          return new Response("Assinatura inválida", { status: 401 });
        }
        const deliveryId = request.headers.get("x-lovable-delivery")?.trim();
        const event = request.headers.get("x-lovable-event")?.trim();
        if (!deliveryId || !event) return new Response("Cabeçalhos ausentes", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const wa = await import("@/server/whatsapp.server");

        const { error: eIns } = await supabaseAdmin
          .from("whatsapp_webhook_events")
          .upsert({ delivery_id: deliveryId, event, payload: payload as never }, { onConflict: "delivery_id", ignoreDuplicates: true });
        if (eIns) {
          console.error("Falha ao gravar evento", eIns);
          return new Response("Falha ao gravar", { status: 500 });
        }
        const { data: row, error: eSel } = await supabaseAdmin
          .from("whatsapp_webhook_events")
          .select("*")
          .eq("delivery_id", deliveryId)
          .single();
        if (eSel || !row) return new Response("Falha ao ler evento", { status: 500 });

        try {
          await wa.processarEvento(supabaseAdmin, row);
        } catch (e) {
          await supabaseAdmin
            .from("whatsapp_webhook_events")
            .update({ processing_error: e instanceof Error ? e.message : String(e), attempts: row.attempts + 1 })
            .eq("id", row.id);
          return new Response("Falha ao processar", { status: 500 });
        }
        // Recuperação de eventos pendentes (status que chegaram antes do registro do envio)
        await wa.processarEventosPendentes(supabaseAdmin, 5, row.id);
        return new Response("ok");
      },
    },
  },
});
