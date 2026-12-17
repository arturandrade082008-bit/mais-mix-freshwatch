import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";
import { resolverPendencia } from "@/lib/automacao.functions";
import { erroMsg } from "@/lib/dados";
import { etiquetaAlerta, tempoAberto } from "@/lib/automacao";
import { formatarData, formatarDataHora, formatarQtd } from "@/lib/validade";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Vazio } from "./ui";

export type Pendencia = Database["public"]["Views"]["v_automacao_pendencias"]["Row"];
type Acao = "retirada" | "transferencia" | "outra";

export function PendenciasLista({ pendencias }: { pendencias: Pendencia[] }) {
  const [selecionada, setSelecionada] = useState<Pendencia | null>(null);
  const [acao, setAcao] = useState<Acao>("retirada");
  const [retirado, setRetirado] = useState(true);
  const [transferido, setTransferido] = useState(false);
  const [observacoes, setObservacoes] = useState("");
  const resolver = useServerFn(resolverPendencia);
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: resolver,
    onSuccess: async (r) => {
      toast.success(`${r.resolvidas} ${r.resolvidas === 1 ? "pendência resolvida" : "pendências do lote resolvidas"}. Cobranças interrompidas.`);
      setSelecionada(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["automacao"] }),
        qc.invalidateQueries({ queryKey: ["pendencias"] }),
        qc.invalidateQueries({ queryKey: ["alertas"] }),
      ]);
    },
    onError: (e) => toast.error(erroMsg(e)),
  });
  function abrir(p: Pendencia) {
    setSelecionada(p);
    setAcao("retirada");
    setRetirado(true);
    setTransferido(false);
    setObservacoes("");
  }
  function escolherAcao(v: Acao) {
    setAcao(v);
    setRetirado(v === "retirada");
    setTransferido(v === "transferencia");
  }
  if (!pendencias.length) return <Vazio texto="Nenhuma pendência encontrada para os filtros." />;
  return (
    <>
      <div className="grid gap-3 md:hidden">
        {pendencias.map((p) => <article key={p.id} className="rounded-lg border bg-card p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div><h3 className="font-semibold">{p.produto_nome}</h3><p className="text-xs text-muted-foreground">{p.loja_nome} · {p.setor_nome}</p></div>
            <span className={`rounded-full px-2 py-1 text-xs font-semibold ${p.status === "aberta" ? "bg-st-vermelho-soft text-st-vermelho" : "bg-st-verde-soft text-st-verde"}`}>{p.status === "aberta" ? "Aberta" : "Resolvida"}</span>
          </div>
          <p className="text-sm">{etiquetaAlerta(p.etapa)} · Validade {formatarData(p.data_validade)}</p>
          <p className="text-sm">Lote: {p.codigo_lote || "Não informado"} · {formatarQtd(Number(p.quantidade ?? 0), p.unidade_medida)}</p>
          <p className="text-xs text-muted-foreground">Responsável: {p.responsavel_nome} · Aberta há {tempoAberto(p.created_at)} · {p.cobrancas} cobranças</p>
          {p.status === "aberta" ? <Button size="sm" variant="outline" onClick={() => abrir(p)}><CheckCircle2 /> Registrar resolução</Button> : <p className="text-xs">{p.resolvido_por_nome} · {formatarDataHora(p.resolvida_em)}<br />{p.observacoes}</p>}
        </article>)}
      </div>
      <div className="hidden md:block overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left">{["Produto / unidade", "Validade / lote", "Responsável", "Pendência", "Resolução", ""].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>{pendencias.map((p) => <tr key={p.id} className="border-b align-top">
            <td className="p-3"><p className="font-semibold">{p.produto_nome}</p><p className="text-xs text-muted-foreground">{p.loja_nome} · {p.setor_nome}</p></td>
            <td className="p-3 whitespace-nowrap">{formatarData(p.data_validade)}<p className="text-xs">{etiquetaAlerta(p.etapa)} · Lote {p.codigo_lote || "não informado"}</p><p className="text-xs">{formatarQtd(Number(p.quantidade ?? 0), p.unidade_medida)}</p></td>
            <td className="p-3">{p.responsavel_nome}</td>
            <td className="p-3"><span className={`inline-block rounded-full px-2 py-1 text-xs font-semibold ${p.status === "aberta" ? "bg-st-vermelho-soft text-st-vermelho" : "bg-st-verde-soft text-st-verde"}`}>{p.status === "aberta" ? "Aberta" : "Resolvida"}</span><p className="mt-1 text-xs">Há {tempoAberto(p.created_at)} · {p.cobrancas} cobranças</p>{p.escalada_em && <p className="text-xs text-st-vermelho">Escalada {formatarDataHora(p.escalada_em)}</p>}</td>
            <td className="p-3 max-w-64">{p.status === "resolvida" ? <><p>{p.observacoes}</p><p className="text-xs text-muted-foreground">{p.resolvido_por_nome} · {formatarDataHora(p.resolvida_em)}</p><p className="text-xs">{p.retirado ? "Retirado da venda · " : ""}{p.transferido ? "Transferido" : ""}</p></> : "—"}</td>
            <td className="p-3">{p.status === "aberta" && <Button size="sm" variant="outline" onClick={() => abrir(p)}><CheckCircle2 /> Resolver</Button>}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <Dialog open={!!selecionada} onOpenChange={(v) => !v && setSelecionada(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Registrar resolução</DialogTitle><DialogDescription>{selecionada?.produto_nome} · Validade {formatarData(selecionada?.data_validade ?? null)}</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Providência tomada</Label><Select value={acao} onValueChange={(v) => escolherAcao(v as Acao)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="retirada">Retirada do produto</SelectItem><SelectItem value="transferencia">Transferência</SelectItem><SelectItem value="outra">Outra ação</SelectItem></SelectContent></Select></div>
            <div className="flex items-center justify-between gap-4"><Label htmlFor="resolve-retirado">Produto retirado da área de venda</Label><Switch id="resolve-retirado" checked={retirado} onCheckedChange={setRetirado} /></div>
            <div className="flex items-center justify-between gap-4"><Label htmlFor="resolve-transferido">Produto transferido</Label><Switch id="resolve-transferido" checked={transferido} onCheckedChange={setTransferido} /></div>
            <div className="space-y-2"><Label htmlFor="resolve-obs">Descreva o que foi feito</Label><Textarea id="resolve-obs" value={observacoes} onChange={(e) => setObservacoes(e.target.value)} maxLength={1000} rows={4} /></div>
            <p className="text-xs text-muted-foreground">Seu nome e o horário serão registrados. Todas as cobranças deste lote serão interrompidas.</p>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setSelecionada(null)}>Cancelar</Button><Button disabled={observacoes.trim().length < 2 || mutation.isPending} onClick={() => selecionada?.id && mutation.mutate({ data: { id: selecionada.id, acao, retirado, transferido, observacoes } })}>{mutation.isPending ? "Salvando…" : "Confirmar resolução"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
