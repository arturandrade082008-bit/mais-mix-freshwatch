import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Camera, FileDown, FileSpreadsheet, PackagePlus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { produtosQuery, setoresQuery } from "@/lib/dados";
import { diasAte, formatarData, formatarQtd } from "@/lib/validade";
import { agoraTexto, exportarExcel, exportarPDF, type Coluna } from "@/lib/exportar";
import type { VProduto } from "@/lib/tipos";
import { PageHeader, StatusValidade, Vazio } from "@/components/app/ui";
import { BarcodeScanner } from "@/components/app/BarcodeScanner";

export const Route = createFileRoute("/_authenticated/produtos/")({
  head: () => ({ meta: [{ title: "Produtos cadastrados – Mais Mix" }, { name: "description", content: "Lista de produtos cadastrados." }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(produtosQuery),
  component: Produtos,
});

function Produtos() {
  const { data: produtos } = useSuspenseQuery(produtosQuery);
  const { data: setores = [] } = useQuery(setoresQuery);
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  const [setor, setSetor] = useState("todos");
  const [scan, setScan] = useState(false);

  const lista = useMemo(() => {
    const b = busca.trim().toLowerCase();
    return produtos.filter(
      (p) => (!b || `${p.nome} ${p.marca} ${p.ean} ${p.categoria}`.toLowerCase().includes(b)) && (setor === "todos" || p.setor_id === setor),
    );
  }, [produtos, busca, setor]);

  async function aoLer(codigo: string) {
    const { data } = await supabase.from("produtos").select("id").eq("ean", codigo).maybeSingle();
    if (data) navigate({ to: "/produtos/$id", params: { id: data.id } });
    else {
      toast.message("Código não cadastrado. Vamos cadastrar o produto.");
      navigate({ to: "/cadastrar", search: { ean: codigo } });
    }
  }

  const colunas: Coluna<VProduto>[] = [
    { titulo: "Produto", valor: (p) => p.nome },
    { titulo: "Marca", valor: (p) => p.marca },
    { titulo: "Categoria", valor: (p) => p.categoria },
    { titulo: "Código de barras", valor: (p) => p.ean },
    { titulo: "Setor", valor: (p) => p.setor_nome },
    { titulo: "Lotes ativos", valor: (p) => p.lotes_ativos },
    { titulo: "Quantidade", valor: (p) => formatarQtd(p.quantidade_total, p.unidade_medida) },
    { titulo: "Próxima validade", valor: (p) => formatarData(p.proxima_validade) },
    { titulo: "Cadastrado por", valor: (p) => p.criado_por_nome },
  ];

  return (
    <>
      <PageHeader
        titulo="Produtos cadastrados"
        descricao={`${produtos.length} produto(s) no sistema.`}
        acoes={
          <>
            <Button variant="outline" onClick={() => setScan(true)}><Camera /> Ler código</Button>
            <Button asChild><Link to="/cadastrar"><PackagePlus /> Novo produto</Link></Button>
          </>
        }
      />
      <div className="rounded-xl border bg-card p-3 shadow-card mb-4 grid gap-2 sm:grid-cols-[1fr_220px_auto]">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-8" placeholder="Pesquisar por nome, marca, categoria ou código" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <Select value={setor} onValueChange={setSetor}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os setores</SelectItem>
            {setores.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" aria-label="Exportar PDF" onClick={() => exportarPDF("produtos", "Produtos cadastrados", `Gerado em ${agoraTexto()}`, colunas, lista)}><FileDown /></Button>
          <Button variant="outline" size="icon" aria-label="Exportar Excel" onClick={() => exportarExcel("produtos", "Produtos", colunas, lista)}><FileSpreadsheet /></Button>
        </div>
      </div>
      {lista.length === 0 ? (
        <Vazio texto="Nenhum produto encontrado." />
      ) : (
        <div className="rounded-xl border bg-card shadow-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-primary hover:bg-primary">
                {["Produto", "Marca", "Código", "Setor", "Lotes", "Quantidade", "Próxima validade"].map((t) => (
                  <TableHead key={t} className="text-primary-foreground whitespace-nowrap">{t}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {lista.map((p) => (
                <TableRow key={p.id} className="cursor-pointer" onClick={() => navigate({ to: "/produtos/$id", params: { id: p.id } })}>
                  <TableCell className="font-semibold text-primary">
                    {p.nome}
                    {p.demo && <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">DEMO</span>}
                    <span className="block text-xs font-normal text-muted-foreground">{p.categoria}</span>
                  </TableCell>
                  <TableCell>{p.marca}</TableCell>
                  <TableCell className="tabular">{p.ean}</TableCell>
                  <TableCell>{p.setor_nome}</TableCell>
                  <TableCell className="tabular">{p.lotes_ativos}</TableCell>
                  <TableCell className="tabular whitespace-nowrap">{formatarQtd(p.quantidade_total, p.unidade_medida)}</TableCell>
                  <TableCell>
                    {p.proxima_validade ? (
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <span className="tabular">{formatarData(p.proxima_validade)}</span>
                        <StatusValidade dias={diasAte(p.proxima_validade)} />
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Sem estoque</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <BarcodeScanner open={scan} onOpenChange={setScan} onDetect={aoLer} />
    </>
  );
}
