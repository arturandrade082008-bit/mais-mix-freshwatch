import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { registrosQuery } from "@/lib/gestao";
import { meQuery } from "@/lib/dados";
import { paginaHead } from "@/lib/seo";
import { PageHeader } from "@/components/app/ui";
import { SemPermissao } from "@/components/app/AppShell";
import { RegistrosTabela } from "@/components/app/RegistrosTabela";
export const Route = createFileRoute("/_authenticated/historico")({
  head: () =>
    paginaHead("Histórico de atividades", "Operações e alterações registradas por funcionário."),
  loader: ({ context }) => context.queryClient.ensureQueryData(registrosQuery("atividades")),
  component: Pagina,
});
function Pagina() {
  const { data } = useSuspenseQuery(registrosQuery("atividades"));
  const { data: me } = useQuery(meQuery);
  if (!me?.isGestor) return <SemPermissao />;
  return (
    <>
      <PageHeader titulo="Histórico de atividades" />
      <RegistrosTabela registros={data} titulo="Histórico de atividades" />
    </>
  );
}
