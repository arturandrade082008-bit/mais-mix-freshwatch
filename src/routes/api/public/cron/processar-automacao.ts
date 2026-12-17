import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/cron/processar-automacao")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { executarVerificacao } = await import("@/server/alertas.server");
          const r = await executarVerificacao(supabaseAdmin, 4000, false);
          return Response.json({ success: true, ...r });
        } catch (e) {
          console.error("Falha na automação de validade", e);
          return Response.json({ success: false, error: e instanceof Error ? e.message : String(e) }, { status: 500 });
        }
      },
    },
  },
});
