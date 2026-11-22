import { paginaHead } from "@/lib/seo";
import { RegistroIndisponivel } from "@/components/app/AcessoRegistro";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ClipboardCheck, Loader2, Pencil, Plus, Trash2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { configQuery, erroMsg, meQuery, produtoQuery } from "@/lib/dados";
import { formatarData, formatarDataHora, formatarQtd } from "@/lib/validade";
import { MOTIVO_LABEL, type Motivo } from "@/lib/constants";
import type { VLote } from "@/lib/tipos";
import { classeLinha, PageHeader, Painel, StatusValidade, Vazio } from "@/components/app/ui";
import { LoteDialog } from "@/components/app/LoteDialog";
import { ProvidenciaDialog } from "@/components/app/ProvidenciaDialog";
import { WhatsAppManualDialog } from "@/components/app/WhatsAppManualDialog";
import { ProdutoCampos, produtoParaBanco, validarProduto, type ProdutoFormDados } from "@/components/app/ProdutoForm";

export const Route = createFileRoute("/_authenticated/produtos/$id")({
  head: () => paginaHead("Ficha do produto", "Lotes e histórico do produto."),
  validateSearch: (s: Record<string, unknown>): { novoLote?: boolean } => (s["novoLote"] === true || s["novoLote"] === "true" ? { novoLote: true } : {}),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(produtoQuery(params.id)),
  component: Ficha,
});

function Ficha() {
  const { id } = Route.useParams();
  const { novoLote } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(produtoQuery(id));
  const { data: me } = useQuery(meQuery);
  const { data: cfg } = useQuery(configQuery);
  const [loteAberto, setLoteAberto] = useState(false);
  const [loteEdit, setLoteEdit] = useState<VLote | null>(null);
  const [lotePv, setLotePv] = useState<VLote | null>(null);
  const [loteWa, setLoteWa] = useState<VLote | null>(null);
  const [excluirLote, setExcluirLote] = useState<VLote | null>(null);
  const [excluirProduto, setExcluirProduto] = useState(false);
  const [editando, setEditando] = useState<ProdutoFormDados | null>(null);
  const [salvando, setSalvando] = useState(false);

  const { data: providencias = [] } = useQuery({
    queryKey: ["providencias", "produto", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("providencias").select("*").eq("produto_id", id).order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
  });
  const { data: atividades = [] } = useQuery({
    queryKey: ["atividades", "produto", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("atividades").select("*").eq("produto_id", id).order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (novoLote) setLoteAberto(true);
  }, [novoLote]);

  const p = data.produto;
  if (!p) return <RegistroIndisponivel tipo="produto" id={id} padrao="Produto não encontrado (pode ter sido excluído)." />;

  const podeEditarProduto = me?.isGestor || p.created_by === me?.id;
  const podeEditarLote = (l: VLote) => me?.isGestor || l.created_by === me?.id || cfg?.funcionario_edita_lotes;

  async function salvarProduto() {
    if (!editando) return;
    const e = validarProduto(editando);
    if (e) { toast.error(e); return; }
    setSalvando(true);
    const { data: r, error } = await supabase.from("produtos").update(produtoParaBanco(editando)).eq("id", id).select("id");
    setSalvando(false);
    if (error) { toast.error(error.code === "23505" ? "Já existe outro produto com este código de barras." : error.message); return; }
    if (!r?.length) { toast.error("Você não tem permissão para editar este produto."); return; }
    toast.success("Produto atualizado.");
    setEditando(null);
    qc.invalidateQueries();
  }

  async function confirmarExcluirLote() {
    if (!excluirLote) return;
    const { error, data: r } = await supabase.from("lotes").delete().eq("id", excluirLote.id).select("id");
    if (error || !r?.length) toast.error(error ? erroMsg(error) : "Somente administradores podem excluir lotes.");
    else toast.success("Lote excluído.");
    setExcluirLote(null);
    qc.invalidateQueries();
  }

  async function confirmarExcluirProduto() {
    const { error, data: r } = await supabase.from("produtos").delete().eq("id", id).select("id");
    if (error || !r?.length) { toast.error(error ? erroMsg(error) : "Somente administradores podem excluir produtos."); return; }
    toast.success("Produto excluído.");
    qc.invalidateQueries();
    navigate({ to: "/produtos" });
  }

  return (
    <>
      <Button variant="link" asChild className="px-0 mb-1"><Link to="/produtos"><ArrowLeft /> Produtos</Link></Button>
      <PageHeader
        titulo={p.nome}
        descricao={`${p.marca} · ${p.categoria} · EAN ${p.ean} · ${p.setor_nome}`}
        acoes={
          <>
            <Button onClick={() => setLoteAberto(true)}><Plus /> Novo lote</Button>
            {podeEditarProduto && (
              <Button variant="outline" onClick={async () => { const { data: c } = await supabase.from("produtos").select("custo_unitario").eq("id", p.id).maybeSingle(); setEditando({ nome: p.nome, marca: p.marca, categoria: p.categoria, ean: p.ean, unidade_medida: p.unidade_medida, setor_id: p.setor_id, observacoes: p.observacoes ?? "", custo_unitario: c?.custo_unitario != null ? String(c.custo_unitario).replace(".", ",") : "" }); }}>
                <Pencil /> Editar produto
              </Button>
            )}
            {me?.isAdmin && <Button variant="outline" className="text-destructive" onClick={() => setExcluirProduto(true)}><Trash2 /> Excluir</Button>}
          </>
        }
      />
      <div className="grid gap-3 sm:grid-cols-4 mb-5">
        <Info titulo="Lotes com estoque" valor={String(p.lotes_ativos)} />
        <Info titulo="Quantidade total" valor={formatarQtd(p.quantidade_total, p.unidade_medida)} />
        <Info titulo="Próxima validade" valor={formatarData(p.proxima_validade)} />
        <Info titulo="Cadastrado por" valor={`${p.criado_por_nome}`} sub={formatarDataHora(p.created_at)} />
      </div>
      {p.observacoes && <p className="mb-5 rounded-lg bg-muted p-3 text-sm"><strong>Observações:</strong> {p.observacoes}</p>}

      <Painel titulo={`Lotes (${data.lotes.length})`} className="mb-5">
        {data.lotes.length === 0 ? (
          <Vazio texto="Nenhum lote cadastrado." />
        ) : (
          <div className="overflow-x-auto -m-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lote</TableHead><TableHead>Validade</TableHead><TableHead>Status</TableHead><TableHead>Quantidade</TableHead>
                  <TableHead>Fabricação</TableHead><TableHead>Cadastrado por</TableHead><TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.lotes.map((l) => (
                  <TableRow key={l.id} className={Number(l.quantidade) > 0 ? classeLinha(l.dias_restantes) : "opacity-60"}>
                    <TableCell className="font-medium">{l.codigo_lote ?? "—"}</TableCell>
                    <TableCell className="tabular font-semibold">{formatarData(l.data_validade)}</TableCell>
                    <TableCell>{Number(l.quantidade) > 0 ? <StatusValidade dias={l.dias_restantes} /> : <span className="text-xs font-semibold">Baixado</span>}</TableCell>
                    <TableCell className="tabular whitespace-nowrap">
                      {formatarQtd(l.quantidade, p.unidade_medida)}
                      <span className="block text-xs text-muted-foreground">inicial {formatarQtd(l.quantidade_inicial)}</span>
                    </TableCell>
                    <TableCell className="tabular">{formatarData(l.data_fabricacao)}</TableCell>
                    <TableCell>{l.criado_por_nome}<span className="block text-xs text-muted-foreground">{formatarDataHora(l.created_at)}</span></TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      {Number(l.quantidade) > 0 && <Button size="sm" variant="outline" onClick={() => setLoteWa(l)}><MessageCircle /> Enviar alerta pelo WhatsApp</Button>}
                      {Number(l.quantidade) > 0 && <Button size="sm" variant="outline" onClick={() => setLotePv(l)}><ClipboardCheck /> Providência</Button>}
                      {podeEditarLote(l) && <Button size="icon" variant="ghost" aria-label="Editar lote" onClick={() => setLoteEdit(l)}><Pencil /></Button>}
                      {me?.isAdmin && <Button size="icon" variant="ghost" aria-label="Excluir lote" className="text-destructive" onClick={() => setExcluirLote(l)}><Trash2 /></Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Painel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Painel titulo="Providências e perdas">
          {providencias.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma providência registrada.</p> : (
            <ul className="divide-y text-sm">
              {providencias.map((pv) => (
                <li key={pv.id} className="py-2">
                  <p className="font-semibold">{MOTIVO_LABEL[pv.motivo as Motivo]} · {formatarQtd(pv.quantidade, p.unidade_medida)}</p>
                  <p className="text-muted-foreground">{pv.user_nome} · {formatarData(pv.data)} · lote val. {formatarData(pv.data_validade)}</p>
                  {pv.observacoes && <p className="text-muted-foreground italic">"{pv.observacoes}"</p>}
                </li>
              ))}
            </ul>
          )}
        </Painel>
        <Painel titulo="Histórico deste produto">
          {atividades.length === 0 ? <p className="text-sm text-muted-foreground">Sem registros visíveis para o seu acesso.</p> : (
            <ul className="divide-y text-sm">
              {atividades.map((a) => (
                <li key={a.id} className="py-2">
                  <p>{a.descricao}</p>
                  <p className="text-xs text-muted-foreground">{a.user_nome} · {formatarDataHora(a.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Painel>
      </div>

      <LoteDialog
        open={loteAberto || !!loteEdit}
        onOpenChange={(v) => {
          if (!v) {
            setLoteAberto(false);
            setLoteEdit(null);
            if (novoLote) navigate({ to: "/produtos/$id", params: { id }, search: {}, replace: true });
          }
        }}
        produto={{ id: p.id, nome: p.nome, unidade_medida: p.unidade_medida }}
        lote={loteEdit}
      />
      <ProvidenciaDialog lote={lotePv} onOpenChange={(v) => !v && setLotePv(null)} />
      <WhatsAppManualDialog key={loteWa?.id ?? "fechado"} lote={loteWa} onClose={() => setLoteWa(null)} />

      <Dialog open={!!editando} onOpenChange={(v) => !v && setEditando(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Editar produto</DialogTitle></DialogHeader>
          {editando && <ProdutoCampos f={editando} setF={setEditando} />}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditando(null)}>Cancelar</Button>
            <Button onClick={salvarProduto} disabled={salvando}>{salvando && <Loader2 className="animate-spin" />} Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!excluirLote} onOpenChange={(v) => !v && setExcluirLote(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir este lote?</AlertDialogTitle>
            <AlertDialogDescription>A exclusão fica registrada no histórico. Para baixas por vencimento, prefira "Providência".</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={confirmarExcluirLote}>Excluir</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={excluirProduto} onOpenChange={setExcluirProduto}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir o produto e todos os lotes?</AlertDialogTitle>
            <AlertDialogDescription>Esta ação não pode ser desfeita. O registro da exclusão fica no histórico.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={confirmarExcluirProduto}>Excluir produto</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Info({ titulo, valor, sub }: { titulo: string; valor: string; sub?: string }) {
  return (
    <div className="rounded-xl border bg-card p-3 shadow-card">
      <p className="text-xs text-muted-foreground">{titulo}</p>
      <p className="font-display text-xl font-bold">{valor}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}
