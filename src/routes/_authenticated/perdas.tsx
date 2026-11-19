import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plus } from "lucide-react";
import { registrosQuery } from "@/lib/gestao";
import { lotesAtivosQuery } from "@/lib/dados";
import { paginaHead } from "@/lib/seo";
import { PageHeader } from "@/components/app/ui";
import { RegistrosTabela } from "@/components/app/RegistrosTabela";
import { ProvidenciaDialog } from "@/components/app/ProvidenciaDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { VLote } from "@/lib/tipos";
import { formatarData, formatarQtd } from "@/lib/validade";
export const Route = createFileRoute("/_authenticated/perdas")({
  head: () => paginaHead("Controle de perdas", "Histórico de retiradas, baixas e providências."),
  loader: ({ context }) => context.queryClient.ensureQueryData(registrosQuery("providencias")),
  component: Pagina,
});
function Pagina() {
  const { data } = useSuspenseQuery(registrosQuery("providencias"));
  const { data: lotes = [] } = useQuery(lotesAtivosQuery);
  const [escolher, setEscolher] = useState(false),
    [busca, setBusca] = useState(""),
    [lote, setLote] = useState<VLote | null>(null);
  return (
    <>
      <PageHeader
        titulo="Controle de perdas"
        acoes={
          <Button onClick={() => setEscolher(true)}>
            <Plus /> Registrar providência
          </Button>
        }
      />
      <RegistrosTabela registros={data} titulo="Perdas e providências" />
      <Dialog open={escolher} onOpenChange={setEscolher}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Selecionar lote</DialogTitle>
          </DialogHeader>
          <Input
            aria-label="Pesquisar lote"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Produto ou código de barras"
          />
          <div className="max-h-80 overflow-auto space-y-2">
            {lotes
              .filter((l) =>
                `${l.produto_nome} ${l.ean}`.toLowerCase().includes(busca.toLowerCase()),
              )
              .map((l) => (
                <Button
                  key={l.id}
                  variant="outline"
                  className="w-full h-auto py-3 justify-start whitespace-normal text-left"
                  onClick={() => {
                    setEscolher(false);
                    setLote(l);
                  }}
                >
                  {l.produto_nome} · {formatarData(l.data_validade)} ·{" "}
                  {formatarQtd(l.quantidade, l.unidade_medida)}
                </Button>
              ))}
          </div>
        </DialogContent>
      </Dialog>
      <ProvidenciaDialog lote={lote} onOpenChange={() => setLote(null)} />
    </>
  );
}
