import { useServerFn } from "@tanstack/react-start";
import { verificarImediato } from "@/lib/whatsapp.functions";
import { paginaHead } from "@/lib/seo";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Camera, Loader2, PackagePlus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { erroMsg, meQuery, produtosQuery } from "@/lib/dados";
import { formatarData } from "@/lib/validade";
import { PageHeader, Painel } from "@/components/app/ui";
import { BarcodeScanner } from "@/components/app/BarcodeScanner";
import { ProdutoCampos, produtoParaBanco, produtoVazio, validarProduto, type ProdutoFormDados } from "@/components/app/ProdutoForm";
import { CamposLote, loteParaBanco, loteVazio, validarLote, type LoteForm } from "@/components/app/LoteDialog";

export const Route = createFileRoute("/_authenticated/cadastrar")({
  head: () => paginaHead("Cadastrar produto", "Cadastro de produtos e lotes."),
  validateSearch: (s: Record<string, unknown>): { ean?: string } => (typeof s["ean"] === "string" ? { ean: s["ean"] as string } : {}),
  component: Cadastrar,
});

function Cadastrar() {
  const { ean: eanInicial } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: me } = useQuery(meQuery);
  const { data: produtos = [] } = useQuery(produtosQuery);
  const [busca, setBusca] = useState("");
  const [scan, setScan] = useState(false);
  const [novo, setNovo] = useState<ProdutoFormDados | null>(null);
  const [lote, setLote] = useState<LoteForm>(loteVazio);
  const [salvando, setSalvando] = useState(false);

  const verificarCodigo = useCallback(
    async (codigo: string) => {
      const ean = codigo.replace(/\D/g, "");
      if (!ean) return;
      if (me?.isOwner && !me.loja_id) { toast.error("Escolha no topo em qual unidade o produto será registrado."); return; }
      const { data } = await supabase.from("produtos").select("id,nome").eq("ean", ean).maybeSingle();
      if (data) {
        toast.info(`${data.nome} já está cadastrado nesta unidade. Some a uma validade existente ou cadastre uma nova validade.`);
        navigate({ to: "/produtos/$id", params: { id: data.id }, search: { novoLote: true } });
      } else {
        setNovo({ ...produtoVazio, ean, setor_id: me?.setor_id ?? "" });
        toast.message("Código não cadastrado. Preencha os dados do novo produto.");
      }
    },
    [navigate, me?.setor_id, me?.isOwner, me?.loja_id],
  );

  useEffect(() => {
    if (eanInicial) verificarCodigo(eanInicial);
  }, [eanInicial, verificarCodigo]);

  const resultados = useMemo(() => {
    const b = busca.trim().toLowerCase();
    if (b.length < 2) return [];
    return produtos.filter((p) => `${p.nome} ${p.marca} ${p.ean}`.toLowerCase().includes(b)).slice(0, 8);
  }, [busca, produtos]);

  const verificarFn = useServerFn(verificarImediato);
  async function salvar() {
    if (!novo) return;
    const e1 = validarProduto(novo) ?? validarLote(lote, true);
    if (e1) { toast.error(e1); return; }
    setSalvando(true);
    try {
      const { data: p, error } = await supabase.from("produtos").insert(produtoParaBanco(novo)).select("id").single();
      if (error) {
        if (error.code === "23505") throw new Error("Já existe um produto com este código de barras nesta unidade.");
        throw error;
      }
      const { error: e2 } = await supabase.from("lotes").insert({ ...loteParaBanco(lote), produto_id: p.id });
      if (e2) {
        await supabase.from("produtos").delete().eq("id", p.id);
        throw e2;
      }
      verificarFn().catch(() => {});
      toast.success("Produto e lote cadastrados!");
      qc.invalidateQueries();
      navigate({ to: "/produtos/$id", params: { id: p.id } });
    } catch (e) {
      toast.error(erroMsg(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <PageHeader titulo="Cadastrar produto" descricao="Leia o código de barras ou pesquise. Se o produto já existir, você adiciona apenas um novo lote." />
      <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <Painel titulo="1. Identificar o produto">
          <div className="space-y-4">
            <Button className="w-full h-14 text-base" onClick={() => setScan(true)}><Camera className="size-5!" /> Ler código de barras com a câmera</Button>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const v = new FormData(e.currentTarget).get("ean") as string;
                verificarCodigo(v);
              }}
            >
              <Input name="ean" inputMode="numeric" placeholder="Ou digite o código de barras" defaultValue={eanInicial} />
              <Button type="submit" variant="secondary">Verificar</Button>
            </form>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-8" placeholder="Pesquisar produto já cadastrado" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </div>
            {resultados.length > 0 && (
              <ul className="divide-y rounded-lg border">
                {resultados.map((p) => (
                  <li key={p.id}>
                    <Link to="/produtos/$id" params={{ id: p.id }} search={{ novoLote: true }} className="flex items-center justify-between gap-2 p-3 hover:bg-muted">
                      <span>
                        <span className="font-semibold block">{p.nome}</span>
                        <span className="text-xs text-muted-foreground">{p.marca} · {p.ean} · {p.setor_nome}</span>
                      </span>
                      <span className="text-xs text-right text-muted-foreground">{p.lotes_ativos} lote(s)<br />{p.proxima_validade ? `próx. ${formatarData(p.proxima_validade)}` : ""}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {!novo && (
              <Button variant="outline" className="w-full" onClick={() => setNovo({ ...produtoVazio, setor_id: me?.setor_id ?? "" })}>
                <PackagePlus /> Cadastrar produto novo sem leitura
              </Button>
            )}
          </div>
        </Painel>

        {novo ? (
          <Painel titulo="2. Dados do novo produto e primeiro lote">
            <div className="space-y-5">
              <ProdutoCampos f={novo} setF={setNovo} />
              <div className="rounded-lg border-2 border-primary/20 bg-primary-soft/50 p-3">
                <p className="mb-3 font-display text-lg font-bold text-primary">Primeiro lote</p>
                <CamposLote f={lote} setF={setLote} unidade={novo.unidade_medida} />
              </div>
              <p className="text-xs text-muted-foreground">Cadastrado por: <strong>{me?.nome}</strong> — data e horário registrados automaticamente.</p>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => { setNovo(null); setLote(loteVazio); }}>Cancelar</Button>
                <Button onClick={salvar} disabled={salvando} className="min-w-40">{salvando && <Loader2 className="animate-spin" />} Salvar cadastro</Button>
              </div>
            </div>
          </Painel>
        ) : (
          <div className="hidden lg:grid place-items-center rounded-xl border border-dashed bg-card p-10 text-center text-muted-foreground">
            <div>
              <PackagePlus className="mx-auto size-12 text-primary/40" />
              <p className="mt-3">Leia ou digite um código de barras para começar.</p>
            </div>
          </div>
        )}
      </div>
      <BarcodeScanner open={scan} onOpenChange={setScan} onDetect={verificarCodigo} />
    </>
  );
}
