import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Atualiza automaticamente os dados quando outro funcionário altera algo. */
export function useRealtimeInvalidate() {
  const qc = useQueryClient();
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const invalidar = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        qc.invalidateQueries({ predicate: (q) => !["me", "setores", "status-inicial"].includes(String(q.queryKey[0])) });
      }, 400);
    };
    const ch = supabase.channel(`mudancas-${Math.random().toString(36).slice(2)}`);
    for (const table of ["lotes", "produtos", "providencias", "alertas"]) {
      ch.on("postgres_changes", { event: "*", schema: "public", table }, invalidar);
    }
    ch.subscribe();
    return () => {
      clearTimeout(t);
      supabase.removeChannel(ch);
    };
  }, [qc]);
}
