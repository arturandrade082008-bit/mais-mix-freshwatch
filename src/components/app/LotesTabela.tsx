import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, FileDown, FileSpreadsheet, Printer, Search, MessageCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { setoresQuery } from "@/lib/dados";
import { classificarDias, formatarData, formatarQtd, NIVEL_LABEL, textoDias, type NivelValidade } from "@/lib/validade";
import { MOTIVO_LABEL, type Motivo } from "@/lib/constants";
import type { VLote } from "@/lib/tipos";
import { agoraTexto, exportarExcel, exportarPDF, type Coluna } from "@/lib/exportar";
import { cn } from "@/lib/utils";
import { classeLinha, StatusValidade, Vazio } from "./ui";
import { ProvidenciaDialog } from "./ProvidenciaDialog";
import { WhatsAppManualDialog } from "./WhatsAppManualDialog";

export function situacaoLote(l: VLote): "pendente" | "providenciado" | "baixado" {
  if (Number(l.quantidade) <= 0) return "baixado";
  if (l.total_providencias > 0) return "providenciado";
  return "pendente";
}
const SITUACAO_LABEL = { pendente: "Pendente", providenciado: "Providência registrada", baixado: "Baixado" };

export function LotesTabela({ lotes, modo }: { lotes: VLote[]; modo: "proximos" | "vencidos" }) {
  const { data: setores = [] } = useQuery(setoresQuery);
  const [busca, setBusca] = useState("");
  const [setor, setSetor] = useState("todos");
  const [func, setFunc] = useState("todos");
  const [periodo, setPeriodo] = useState(modo === "proximos" ? "30" : "todos");
  const [nivel, setNivel] = useState("todos");
  const [situacao, setSituacao] = useState("todos");
  const [lotePv, setLotePv] = useState<VLote | null>(null);
  const [loteWa, setLoteWa] = useState<VLote | null>(null);

  const funcionarios = useMemo(() => [...new Set(lotes.map((l) => l.criado_por_nome))].sort(), [lotes]);

  const filtrados = useMemo(() => {
    const b = busca.trim().toLowerCase();
    return lotes.filter((l) => {
      if (b && !(`${l.produto_nome} ${l.marca} ${l.ean} ${l.codigo_lote ?? ""}`.toLowerCase().includes(b))) return false;
      if (setor !== "todos" && l.setor_id !== setor) return false;
      if (func !== "todos" && l.criado_por_nome !== func) return false;
      if (modo === "proximos" && periodo !== "todos" && l.dias_restantes > Number(periodo)) return false;
      if (modo === "vencidos" && periodo !== "todos" && Math.abs(l.dias_restantes) > Number(periodo)) return false;
      if (nivel !== "todos" && classificarDias(l.dias_restantes) !== nivel) return false;
      if (situacao !== "todos" && situacaoLote(l) !== situacao) return false;
      return true;
    });
  }, [lotes, busca, setor, func, periodo, nivel, situacao, modo]);

  const colunas: Coluna<VLote>[] = [
    { titulo: "Produto", valor: (l) => l.produto_nome },
    { titulo: "Marca", valor: (l) => l.marca },
    { titulo: "Código de barras", valor: (l) => l.ean },
    { titulo: "Quantidade", valor: (l) => formatarQtd(l.quantidade, l.unidade_medida) },
    { titulo: modo === "vencidos" ? "Vencimento" : "Validade", valor: (l) => formatarData(l.data_validade) },
    { titulo: "Dias", valor: (l) => textoDias(l.dias_restantes) },
    { titulo: "Setor", valor: (l) => l.setor_nome },
    { titulo: "Cadastrado por", valor: (l) => l.criado_por_nome },
    modo === "vencidos"
      ? { titulo: "Situação", valor: (l) => SITUACAO_LABEL[situacaoLote(l)] + (l.ultima_providencia ? ` (${MOTIVO_LABEL[l.ultima_providencia as Motivo]})` : "") }
      : { titulo: "Status", valor: (l) => NIVEL_LABEL[classificarDias(l.dias_restantes)] },
  ];
  const titulo = modo === "vencidos" ? "Produtos vencidos" : "Produtos próximos do vencimento";

  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-card p-3 shadow-card no-print">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-8" placeholder="Nome, marca ou código de barras" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          <Select value={setor} onValueChange={setSetor}>
            <SelectTrigger><SelectValue placeholder="Setor" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os setores</SelectItem>
              {setores.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={func} onValueChange={setFunc}>
            <SelectTrigger><SelectValue placeholder="Funcionário" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os funcionários</SelectItem>
              {funcionarios.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={periodo} onValueChange={setPeriodo}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {modo === "proximos" ? (
                <>
                  <SelectItem value="3">Vencem em até 3 dias</SelectItem>
                  <SelectItem value="7">Vencem em até 7 dias</SelectItem>
                  <SelectItem value="15">Vencem em até 15 dias</SelectItem>
                  <SelectItem value="30">Vencem em até 30 dias</SelectItem>
                  <SelectItem value="60">Vencem em até 60 dias</SelectItem>
                  <SelectItem value="todos">Todos os lotes</SelectItem>
                </>
              ) : (
                <>
                  <SelectItem value="7">Vencidos há até 7 dias</SelectItem>
                  <SelectItem value="30">Vencidos há até 30 dias</SelectItem>
                  <SelectItem value="90">Vencidos há até 90 dias</SelectItem>
                  <SelectItem value="todos">Qualquer período</SelectItem>
                </>
              )}
            </SelectContent>
          </Select>
          {modo === "proximos" ? (
            <Select value={nivel} onValueChange={setNivel}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os status</SelectItem>
                {(["vermelho", "laranja", "amarelo", "verde"] as NivelValidade[]).map((n) => <SelectItem key={n} value={n}>{NIVEL_LABEL[n]}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <Select value={situacao} onValueChange={setSituacao}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas as situações</SelectItem>
                <SelectItem value="pendente">Pendente</SelectItem>
                <SelectItem value="providenciado">Providência registrada</SelectItem>
                <SelectItem value="baixado">Baixado</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground"><strong className="text-foreground">{filtrados.length}</strong> lote(s)</p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => exportarPDF(modo, titulo, `Gerado em ${agoraTexto()}`, colunas, filtrados)}><FileDown /> PDF</Button>
            <Button size="sm" variant="outline" onClick={() => exportarExcel(modo, titulo, colunas, filtrados)}><FileSpreadsheet /> Excel</Button>
            <Button size="sm" variant="outline" onClick={() => window.print()}><Printer /> Imprimir</Button>
          </div>
        </div>
      </div>

      {filtrados.length === 0 ? (
        <Vazio texto="Nenhum lote encontrado com estes filtros." />
      ) : (
        <>
          {/* Celular: cartões */}
          <div className="grid gap-2 md:hidden no-print">
            {filtrados.map((l) => (
              <div key={l.id} className={cn("rounded-xl border bg-card p-3 shadow-card", classeLinha(l.dias_restantes))}>
                <div className="flex items-start justify-between gap-2">
                  <Link to="/produtos/$id" params={{ id: l.produto_id }} className="font-semibold text-primary leading-tight">{l.produto_nome}</Link>
                  <StatusValidade dias={l.dias_restantes} />
                </div>
                <p className="text-sm text-muted-foreground">{l.marca} · {l.setor_nome}</p>
                <div className="mt-2 grid grid-cols-2 gap-1 text-sm">
                  <span>Validade: <strong>{formatarData(l.data_validade)}</strong></span>
                  <span>Qtd: <strong>{formatarQtd(l.quantidade, l.unidade_medida)}</strong></span>
                  <span className="col-span-2 text-xs text-muted-foreground">EAN {l.ean} · por {l.criado_por_nome}</span>
                  {modo === "vencidos" && <span className="col-span-2 text-xs font-semibold">{SITUACAO_LABEL[situacaoLote(l)]}</span>}
                </div>
                {Number(l.quantidade) > 0 && (
                  <Button size="sm" variant={modo === "vencidos" ? "destructive" : "outline"} className="mt-2 w-full" onClick={() => setLotePv(l)}>
                    <ClipboardCheck /> Registrar providência
                  </Button>
                )}
                {Number(l.quantidade) > 0 && <Button size="sm" variant="outline" className="mt-2 w-full h-auto min-h-9 whitespace-normal" onClick={() => setLoteWa(l)}><MessageCircle /> Enviar alerta pelo WhatsApp</Button>}
              </div>
            ))}
          </div>
          {/* Computador: tabela */}
          <div className="hidden md:block rounded-xl border bg-card shadow-card overflow-x-auto print:block print-area">
            <Table>
              <TableHeader>
                <TableRow className="bg-primary hover:bg-primary">
                  {colunas.map((c) => <TableHead key={c.titulo} className="text-primary-foreground whitespace-nowrap">{c.titulo}</TableHead>)}
                  <TableHead className="text-primary-foreground no-print" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtrados.map((l) => (
                  <TableRow key={l.id} className={classeLinha(l.dias_restantes)}>
                    <TableCell className="font-medium"><Link to="/produtos/$id" params={{ id: l.produto_id }} className="text-primary hover:underline">{l.produto_nome}</Link></TableCell>
                    <TableCell>{l.marca}</TableCell>
                    <TableCell className="tabular">{l.ean}</TableCell>
                    <TableCell className="tabular whitespace-nowrap">{formatarQtd(l.quantidade, l.unidade_medida)}</TableCell>
                    <TableCell className="tabular">{formatarData(l.data_validade)}</TableCell>
                    <TableCell><StatusValidade dias={l.dias_restantes} /></TableCell>
                    <TableCell>{l.setor_nome}</TableCell>
                    <TableCell>{l.criado_por_nome}</TableCell>
                    <TableCell className="text-sm">
                      {modo === "vencidos" ? (
                        <span className={cn("font-semibold", situacaoLote(l) === "pendente" && "text-destructive")}>
                          {SITUACAO_LABEL[situacaoLote(l)]}
                          {l.ultima_providencia && <span className="block text-xs font-normal text-muted-foreground">{MOTIVO_LABEL[l.ultima_providencia as Motivo]}</span>}
                        </span>
                      ) : (
                        NIVEL_LABEL[classificarDias(l.dias_restantes)]
                      )}
                    </TableCell>
                    <TableCell className="no-print">
                      {Number(l.quantidade) > 0 && <Button size="sm" variant="outline" className="mb-2" onClick={() => setLoteWa(l)}><MessageCircle /> Enviar alerta pelo WhatsApp</Button>}
                      {Number(l.quantidade) > 0 && (
                        <Button size="sm" variant={modo === "vencidos" ? "destructive" : "outline"} onClick={() => setLotePv(l)}>
                          <ClipboardCheck /> Providência
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
      <ProvidenciaDialog lote={lotePv} onOpenChange={(v) => !v && setLotePv(null)} />
      <WhatsAppManualDialog key={loteWa?.id ?? "fechado"} lote={loteWa} onClose={() => setLoteWa(null)} />
    </div>
  );
}
