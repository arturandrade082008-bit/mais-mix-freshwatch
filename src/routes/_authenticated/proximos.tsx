import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { lotesAtivosQuery } from "@/lib/dados";
import { PageHeader } from "@/components/app/ui";
import { LotesTabela } from "@/components/app/LotesTabela";

export const Route = createFileRoute("/_authenticated/proximos")({
  head: () => ({ meta: [{ title: "Próximos do vencimento – Mais Mix" }, { name: "description", content: "Lotes próximos do vencimento." }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(lotesAtivosQuery),
  component: Pagina,
});

function Pagina() {
  const { data } = useSuspenseQuery(lotesAtivosQuery);
  const lotes = data.filter((l) => l.dias_restantes >= 0);
  return (
    <>
      <PageHeader titulo="Próximos do vencimento" descricao="Ordenados do vencimento mais próximo para o mais distante." />
      <LotesTabela lotes={lotes} modo="proximos" />
    </>
  );
}
