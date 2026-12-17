import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { registrosQuery, enviosQuery, aberturasQuery, pendenciasQuery } from "@/lib/gestao";
import { meQuery, erroMsg } from "@/lib/dados";
import { reenviarEnvio } from "@/lib/whatsapp.functions";
import { paginaHead } from "@/lib/seo";
import { formatarDataHora } from "@/lib/validade";
import { formatarTelefone } from "@/lib/whatsapp-mensagem";
import { STATUS_ENVIO_LABEL } from "@/lib/constants";
import { PageHeader, Vazio } from "@/components/app/ui";
import { RegistrosTabela } from "@/components/app/RegistrosTabela";
import { PendenciasLista } from "@/components/app/PendenciasLista";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
export const Route = createFileRoute("/_authenticated/notificacoes")({
  head: () =>
    paginaHead("Notificações", "Alertas de validade e histórico real de envio e entrega."),
  loader: ({ context }) => context.queryClient.ensureQueryData(registrosQuery("alertas")),
  component: Pagina,
});
function Pagina() {
  const { data: alertas } = useSuspenseQuery(registrosQuery("alertas"));
  const { data: aberturas = [], error: erroAberturas, isPending: carregandoAberturas } = useQuery(aberturasQuery);
  const { data: pendencias = [] } = useQuery(pendenciasQuery);
  const { data: me } = useQuery(meQuery);
  const { data: envios = [], error } = useQuery({ ...enviosQuery, enabled: !!me?.isGestor });
  const qc = useQueryClient();
  const reenviar = useServerFn(reenviarEnvio);
  const [busca, setBusca] = useState(""),
    [ocupado, setOcupado] = useState(false),
    [reenvio, setReenvio] = useState("");
  async function confirmar() {
    setOcupado(true);
    try {
      await reenviar({ data: { id: reenvio } });
      toast.success("Reenvio solicitado.");
      setReenvio("");
      await qc.invalidateQueries({ queryKey: ["whatsapp-envios"] });
    } catch (e) {
      toast.error(erroMsg(e));
    } finally {
      setOcupado(false);
    }
  }
  return (
    <>
      <PageHeader titulo="Notificações" />
      <Tabs defaultValue="alertas">
        <TabsList className="mb-4 flex flex-wrap h-auto justify-start">
          <TabsTrigger value="alertas">Alertas de validade</TabsTrigger>
          <TabsTrigger value="pendencias">Pendências e resoluções</TabsTrigger>
          <TabsTrigger value="manual">WhatsApp manual</TabsTrigger>
          {me?.isGestor && <TabsTrigger value="envios">Envios WhatsApp</TabsTrigger>}
        </TabsList>
        <TabsContent value="alertas">
          <RegistrosTabela registros={alertas} titulo="Alertas de validade" />
        </TabsContent>
        <TabsContent value="pendencias">
          <p className="mb-4 text-sm text-muted-foreground">Registre a providência para encerrar as cobranças do lote. Abrir ou ler uma mensagem não resolve a pendência.</p>
          <PendenciasLista pendencias={pendencias} />
        </TabsContent>
        <TabsContent value="manual">
          <p className="mb-4 text-sm text-muted-foreground">Aberturas solicitadas · envio e entrega não confirmados</p>
          {!carregandoAberturas && !erroAberturas && <div className="grid gap-3 md:hidden">{aberturas.map((r) => <article key={r.id} className="border rounded-lg bg-card p-3 space-y-2">
            <h2 className="font-semibold">{r.produto_nome}</h2>
            <p className="text-sm">{r.responsavel_nome} · {formatarTelefone(r.telefone)}</p>
            <p className="text-xs text-muted-foreground">{formatarDataHora(r.created_at)} · Abertura solicitada</p>
            <details><summary className="cursor-pointer text-sm text-primary">Ver mensagem</summary><p className="mt-2 whitespace-pre-wrap break-words text-sm">{r.mensagem}</p></details>
          </article>)}</div>}
          {erroAberturas ? <Vazio texto="Não foi possível carregar o histórico." /> : carregandoAberturas ? <Vazio texto="Carregando histórico…" /> : !aberturas.length ? <Vazio texto="Nenhuma abertura de alerta registrada." /> : <div className="hidden md:block overflow-x-auto border rounded-lg bg-card"><Table>
            <TableHeader><TableRow>{["Data / hora", "Produto", "Responsável", "Status", "Mensagem"].map((c) => <TableHead key={c}>{c}</TableHead>)}</TableRow></TableHeader>
            <TableBody>{aberturas.map((r) => <TableRow key={r.id}>
              <TableCell className="whitespace-nowrap">{formatarDataHora(r.created_at)}</TableCell><TableCell>{r.produto_nome}</TableCell>
              <TableCell>{r.responsavel_nome}<p className="text-xs text-muted-foreground">{formatarTelefone(r.telefone)}</p></TableCell>
              <TableCell>Abertura solicitada</TableCell><TableCell><details><summary className="cursor-pointer">Ver mensagem</summary><p className="whitespace-pre-wrap min-w-52 max-w-80 break-words text-sm">{r.mensagem}</p></details></TableCell>
            </TableRow>)}</TableBody>
          </Table></div>}
        </TabsContent>
        {me?.isGestor && (
          <TabsContent value="envios">
            <Input
              aria-label="Pesquisar envios"
              className="max-w-md mb-4"
              placeholder="Produto, responsável, número ou status"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
            {error ? (
              <Vazio texto="Não foi possível carregar os envios." />
            ) : !envios.length ? (
              <Vazio texto="Nenhum envio registrado. Os envios aparecem após a ativação do WhatsApp." />
            ) : (
              <div className="overflow-x-auto border rounded-lg bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {[
                        "Data / hora",
                        "Produto",
                        "Destinatário",
                        "Status",
                        "Entrega / leitura",
                        "Erro",
                        "",
                      ].map((c, i) => (
                        <TableHead key={i}>{c}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {envios
                      .filter((r) =>
                        `${r.produto_nome} ${r.responsavel_nome} ${r.telefone} ${STATUS_ENVIO_LABEL[r.status]}`
                          .toLowerCase()
                          .includes(busca.toLowerCase()),
                      )
                      .map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="whitespace-nowrap">
                            {formatarDataHora(r.enviado_em ?? r.created_at)}
                          </TableCell>
                          <TableCell>{r.produto_nome ?? "Teste"}</TableCell>
                          <TableCell>
                            {r.responsavel_nome}
                            <p className="text-xs text-muted-foreground">
                              {formatarTelefone(r.telefone)}
                            </p>
                          </TableCell>
                          <TableCell>{STATUS_ENVIO_LABEL[r.status] ?? r.status}</TableCell>
                          <TableCell>
                            <p>Entrega: {formatarDataHora(r.delivered_at)}</p>
                            <p>Leitura: {formatarDataHora(r.read_at)}</p>
                          </TableCell>
                          <TableCell className="text-destructive min-w-44 max-w-80 whitespace-normal">
                            {r.erro ?? "—"}
                          </TableCell>
                          <TableCell>
                            {me.isAdmin && ["failed", "incerto"].includes(r.status) && (
                              <Button variant="outline" size="sm" onClick={() => setReenvio(r.id)}>
                                <RefreshCw /> Reenviar
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </TabsContent>
        )}
      </Tabs>
      <Dialog open={!!reenvio} onOpenChange={() => setReenvio("")}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reenviar mensagem?</DialogTitle>
          </DialogHeader>
          <p>
            Confira se a mensagem já chegou. Um envio sem confirmação pode ter sido entregue e o
            reenvio pode duplicá-lo.
          </p>
          <Button disabled={ocupado} onClick={confirmar}>
            Confirmar reenvio
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
