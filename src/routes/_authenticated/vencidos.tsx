import { paginaHead } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { lotesVencidosQuery } from "@/lib/dados";
import { PageHeader } from "@/components/app/ui";
import { LotesTabela } from "@/components/app/LotesTabela";

export const Route = createFileRoute("/_authenticated/vencidos")({
  head: () => paginaHead("Produtos vencidos", "Controle de produtos vencidos."),
  loader: ({ context }) => context.queryClient.ensureQueryData(lotesVencidosQuery),
  component: Pagina,
});

function Pagina() {
  const { data } = useSuspenseQuery(lotesVencidosQuery);
  const pendentes = data.filter((l) => Number(l.quantidade) > 0 && l.total_providencias === 0).length;
  return (
    <>
      <PageHeader
        titulo="Produtos vencidos"
        descricao={pendentes ? `${pendentes} lote(s) vencido(s) aguardando providência.` : "Nenhum lote vencido pendente."}
      />
      <LotesTabela lotes={data} modo="vencidos" />
    </>
  );
}
