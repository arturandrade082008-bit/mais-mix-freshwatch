import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Printer, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { setoresQuery } from "@/lib/dados";
import { type Registro } from "@/lib/gestao";
import { ACAO_LABEL, MOTIVO_LABEL } from "@/lib/constants";
import { formatarData, formatarDataHora, formatarQtd } from "@/lib/validade";
import { agoraTexto, exportarExcel, exportarPDF, type Coluna } from "@/lib/exportar";
import { Vazio } from "./ui";
import { toast } from "sonner";
const rotulo = (r: Registro) =>
  ACAO_LABEL[r.acao] ?? MOTIVO_LABEL[r.acao as keyof typeof MOTIVO_LABEL] ?? r.acao;
export function RegistrosTabela({ registros, titulo }: { registros: Registro[]; titulo: string }) {
  const { data: setores = [] } = useQuery(setoresQuery);
  const [busca, setBusca] = useState(""),
    [setor, setSetor] = useState("todos"),
    [func, setFunc] = useState("todos"),
    [de, setDe] = useState(""),
    [ate, setAte] = useState(""),
    [detalhe, setDetalhe] = useState<Registro | null>(null);
  const nomes = Array.from(new Set(registros.map((r) => r.funcionario).filter(Boolean))).sort();
  const linhas = registros.filter(
    (r) =>
      `${r.produto} ${r.marca} ${r.ean} ${r.observacoes} ${rotulo(r)}`
        .toLowerCase()
        .includes(busca.toLowerCase()) &&
      (setor === "todos" || r.setorId === setor) &&
      (func === "todos" || r.funcionario === func) &&
      (!de || r.data.slice(0, 10) >= de) &&
      (!ate || r.data.slice(0, 10) <= ate),
  );
  const colunas: Coluna<Registro>[] = [
    {
      titulo: "Data/hora",
      valor: (r) => (r.data.length > 10 ? formatarDataHora(r.data) : formatarData(r.data)),
    },
    { titulo: "Produto", valor: (r) => r.produto },
    { titulo: "Marca", valor: (r) => r.marca },
    { titulo: "EAN", valor: (r) => r.ean },
    { titulo: "Validade", valor: (r) => formatarData(r.validade) },
    { titulo: "Quantidade", valor: (r) => r.quantidade },
    ...(registros.some((r) => r.valor !== undefined)
      ? [{ titulo: "Valor (R$)", valor: (r: Registro) => (r.valor == null ? "—" : r.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })) }]
      : []),
    { titulo: "Setor", valor: (r) => r.setor },
    ...(registros.some((r) => r.loja) ? [{ titulo: "Unidade", valor: (r: Registro) => r.loja ?? "" }] : []),
    { titulo: "Funcionário", valor: (r) => r.funcionario },
    { titulo: "Operação", valor: rotulo },
    { titulo: "Observações", valor: (r) => r.observacoes },
  ];
  async function baixar(tipo: "pdf" | "excel") {
    try {
      if (tipo === "pdf")
        await exportarPDF("mais-mix-registros", titulo, agoraTexto(), colunas, linhas);
      else await exportarExcel("mais-mix-registros", titulo, colunas, linhas);
    } catch {
      toast.error("Não foi possível exportar.");
    }
  }
  return (
    <>
      <div className="no-print mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            aria-label="Pesquisar registros"
            className="pl-9"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Produto, marca, EAN…"
          />
        </div>
        <Select value={setor} onValueChange={setSetor}>
          <SelectTrigger aria-label="Filtrar por setor">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os setores</SelectItem>
            {setores.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={func} onValueChange={setFunc}>
          <SelectTrigger aria-label="Filtrar por funcionário">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os funcionários</SelectItem>
            {nomes.map((n) => (
              <SelectItem key={n} value={n}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div>
          <Label>De</Label>
          <Input
            aria-label="Data inicial"
            type="date"
            value={de}
            onChange={(e) => setDe(e.target.value)}
          />
        </div>
        <div>
          <Label>Até</Label>
          <Input
            aria-label="Data final"
            type="date"
            value={ate}
            onChange={(e) => setAte(e.target.value)}
          />
        </div>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="mr-auto text-sm text-muted-foreground">{linhas.length} registros</span>
        <Button variant="outline" size="sm" className="no-print" onClick={() => baixar("pdf")}>
          <Download /> PDF
        </Button>
        <Button variant="outline" size="sm" className="no-print" onClick={() => baixar("excel")}>
          <FileSpreadsheet /> Excel
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="no-print"
          title="Imprimir"
          onClick={() => window.print()}
        >
          <Printer />
        </Button>
      </div>
      {linhas.length === 0 ? (
        <Vazio texto="Nenhum registro encontrado." />
      ) : (
        <div className="overflow-x-auto border rounded-lg bg-card print-area">
          <Table>
            <TableHeader>
              <TableRow>
                {[
                  "Data",
                  "Produto / marca",
                  "Validade",
                  "Quantidade",
                  "Setor / unidade",
                  "Funcionário",
                  "Operação",
                  "Observações",
                ].map((c) => (
                  <TableHead key={c}>{c}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {linhas.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap">
                    {r.data.length > 10 ? formatarDataHora(r.data) : formatarData(r.data)}
                  </TableCell>
                  <TableCell>
                    <p className="font-semibold">{r.produto}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.marca} · {r.ean}
                    </p>
                  </TableCell>
                  <TableCell>{formatarData(r.validade)}</TableCell>
                  <TableCell>
                    {formatarQtd(r.quantidade)}
                    {r.valor != null && <span className="block text-xs text-muted-foreground">{r.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>}
                  </TableCell>
                  <TableCell>
                    {r.setor}
                    {r.loja && <span className="block text-xs text-muted-foreground">{r.loja}</span>}
                  </TableCell>
                  <TableCell>{r.funcionario || "—"}</TableCell>
                  <TableCell>{rotulo(r)}</TableCell>
                  <TableCell className="min-w-44 max-w-72 whitespace-normal">
                    {r.observacoes}
                    {r.detalhes && (
                      <Button variant="link" size="sm" onClick={() => setDetalhe(r)}>
                        Ver alterações
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <Dialog open={!!detalhe} onOpenChange={() => setDetalhe(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Detalhes da operação</DialogTitle>
          </DialogHeader>
          <p>{detalhe?.observacoes}</p>
          <pre className="max-h-96 overflow-auto text-xs whitespace-pre-wrap break-words">
            {detalhe?.detalhes}
          </pre>
        </DialogContent>
      </Dialog>
    </>
  );
}
