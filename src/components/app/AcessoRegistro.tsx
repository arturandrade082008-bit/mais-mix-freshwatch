import { useQuery } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

/** Quando um registro não aparece, verifica no servidor se é de outra loja (e registra a tentativa). */
export function RegistroIndisponivel({ tipo, id, padrao }: { tipo: "produto" | "conferencia" | "lote"; id: string; padrao: string }) {
  const { data } = useQuery({
    queryKey: ["verificar_acesso", tipo, id],
    queryFn: async () => {
      const { data } = await supabase.rpc("verificar_acesso", { p_tipo: tipo, p_id: id });
      return (data as string | null) ?? "inexistente";
    },
  });
  const texto =
    data === "negado"
      ? "Este registro pertence a outra unidade e não pode ser acessado. A tentativa foi registrada para o proprietário."
      : data === "outra_loja"
        ? "Este registro é de outra unidade. Troque a unidade no topo da tela para abri-lo."
        : padrao;
  return (
    <div className="rounded-xl border bg-card p-10 text-center">
      <ShieldAlert className="mx-auto size-10 text-muted-foreground" />
      <p className="mt-3 text-muted-foreground">{texto}</p>
    </div>
  );
}
