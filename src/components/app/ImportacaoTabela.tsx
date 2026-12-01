import { useMemo, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UNIDADES } from "@/lib/constants";
import type { Analise, CorStatus, LinhaImport } from "@/lib/importacao";
import { cn } from "@/lib/utils";

export interface SetorRef { id: string; nome: string }

const POR_PAGINA = 50;

const COR_BADGE: Record<CorStatus, string> = {
  verde: "bg-st-verde text-st-on-dark",
  amarelo: "bg-st-amarelo text-st-on-light",
  vermelho: "bg-st-vermelho text-st-on-dark",
};
const COR_FUNDO: Record<CorStatus, string> = {
  verde: "bg-st-verde-soft/35",
  amarelo: "bg-st-amarelo-soft/55",
  vermelho: "bg-st-vermelho-soft/55",
};
const COR_LABEL: Record<CorStatus, string> = {
  verde: "Pronto",
  amarelo: "Conferir",
  vermelho: "Corrigir",
};

function StatusIcon({ cor }: { cor: CorStatus }) {
  if (cor === "verde") return <CheckCircle2 className="size-3.5 shrink-0" />;
  if (cor === "amarelo") return <AlertTriangle className="size-3.5 shrink-0" />;
  return <AlertCircle className="size-3.5 shrink-0" />;
}

export function ImportacaoTabela({
  linhas,
  analises,
  setores,
  onAlterar,
  onExcluir,
  onAdicionar,
}: {
  linhas: LinhaImport[];
  analises: Map<string, Analise>;
  setores: SetorRef[];
  onAlterar: (id: string, campo: keyof LinhaImport, valor: string) => void;
  onExcluir: (id: string) => void;
  onAdicionar: () => void;
}) {
  const [filtro, setFiltro] = useState<"todos" | CorStatus>("todos");
  const [pagina, setPagina] = useState(0);

  const filtradas = useMemo(() => {
    if (filtro === "todos") return linhas;
    return linhas.filter((l) => analises.get(l.id)?.cor === filtro);
  }, [linhas, analises, filtro]);

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const pag = Math.min(pagina, totalPaginas - 1);
  const visiveis = useMemo(() => filtradas.slice(pag * POR_PAGINA, (pag + 1) * POR_PAGINA), [filtradas, pag]);

  function mudarFiltro(f: "todos" | CorStatus) { setFiltro(f); setPagina(0); }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(["todos", "vermelho", "amarelo", "verde"] as const).map((f) => (
            <Button key={f} type="button" size="sm" variant={filtro === f ? "default" : "outline"} onClick={() => mudarFiltro(f)}>
              {f === "todos" ? `Todos (${linhas.length})` : COR_LABEL[f]}
            </Button>
          ))}
        </div>
        <Button type="button" size="sm" variant="outline" onClick={onAdicionar}>
          <Plus /> Adicionar produto
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[780px] text-sm">
          <thead className="bg-muted/70 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-2 text-left w-[30%]">Produto</th>
              <th className="p-2 text-left w-[15%]">Código de barras</th>
              <th className="p-2 text-left w-[14%]">Validade</th>
              <th className="p-2 text-left w-[11%]">Lote</th>
              <th className="p-2 text-left w-[10%]">Quantidade</th>
              <th className="p-2 text-left w-[20%]">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {visiveis.map((l) => {
              const an = analises.get(l.id);
              const cor: CorStatus = an?.cor ?? "vermelho";
              const novo = !an?.existente;
              return (
                <tr key={l.id} className={cn("align-top transition-colors", COR_FUNDO[cor])}>
                  <td className="p-2 space-y-1.5">
                    <Input
                      aria-label="Nome do produto"
                      value={l.nome}
                      placeholder="Nome do produto *"
                      className="h-8 bg-card text-sm"
                      onChange={(e) => onAlterar(l.id, "nome", e.target.value)}
                    />
                    {novo && (
                      <div className="grid grid-cols-2 gap-1.5">
                        <Input
                          aria-label="Marca"
                          value={l.marca}
                          placeholder="Marca *"
                          className="h-7 bg-card text-xs"
                          onChange={(e) => onAlterar(l.id, "marca", e.target.value)}
                        />
                        <Input
                          aria-label="Categoria"
                          value={l.categoria}
                          placeholder="Categoria *"
                          className="h-7 bg-card text-xs"
                          onChange={(e) => onAlterar(l.id, "categoria", e.target.value)}
                        />
                        <Select value={l.setor_id} onValueChange={(v) => onAlterar(l.id, "setor_id", v)}>
                          <SelectTrigger aria-label="Setor" className="h-7 bg-card text-xs">
                            <SelectValue placeholder="Setor *" />
                          </SelectTrigger>
                          <SelectContent>
                            {setores.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Select value={l.unidade_medida} onValueChange={(v) => onAlterar(l.id, "unidade_medida", v)}>
                          <SelectTrigger aria-label="Unidade" className="h-7 bg-card text-xs">
                            <SelectValue placeholder="Unidade *" />
                          </SelectTrigger>
                          <SelectContent>
                            {UNIDADES.map((u) => <SelectItem key={u.v} value={u.v}>{u.v}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </td>
                  <td className="p-2">
                    <Input
                      aria-label="Código de barras"
                      inputMode="numeric"
                      value={l.ean}
                      placeholder="EAN / GTIN"
                      maxLength={14}
                      className="h-8 bg-card font-mono text-xs tabular"
                      onChange={(e) => onAlterar(l.id, "ean", e.target.value.replace(/\D/g, ""))}
                    />
                  </td>
                  <td className="p-2">
                    <Input
                      aria-label="Validade"
                      type="date"
                      value={l.validade}
                      className="h-8 bg-card text-xs tabular"
                      onChange={(e) => onAlterar(l.id, "validade", e.target.value)}
                    />
                  </td>
                  <td className="p-2">
                    <Input
                      aria-label="Lote"
                      value={l.codigo_lote}
                      placeholder="Opcional"
                      maxLength={60}
                      className="h-8 bg-card text-xs"
                      onChange={(e) => onAlterar(l.id, "codigo_lote", e.target.value)}
                    />
                  </td>
                  <td className="p-2">
                    <Input
                      aria-label="Quantidade"
                      inputMode="decimal"
                      value={l.quantidade}
                      placeholder="Qtd *"
                      className="h-8 bg-card text-xs tabular"
                      onChange={(e) => onAlterar(l.id, "quantidade", e.target.value.replace(/[^0-9.,]/g, "").replace(",", "."))}
                    />
                  </td>
                  <td className="p-2">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="space-y-1 min-w-0">
                        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold", COR_BADGE[cor])}>
                          <StatusIcon cor={cor} /> {COR_LABEL[cor]}
                        </span>
                        {an && an.avisos.length > 0 && (
                          <ul className="space-y-0.5 text-[11px] leading-snug text-foreground/85">
                            {an.avisos.map((a, idx) => (
                              <li key={idx} className={a.g === "erro" ? "font-semibold text-st-vermelho" : ""}>• {a.t}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
                        aria-label="Excluir linha"
                        onClick={() => onExcluir(l.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {visiveis.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">Nenhuma linha neste filtro.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPaginas > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Mostrando {pag * POR_PAGINA + 1}–{Math.min((pag + 1) * POR_PAGINA, filtradas.length)} de {filtradas.length} linhas</span>
          <div className="flex items-center gap-1">
            <Button type="button" size="sm" variant="outline" disabled={pag === 0} onClick={() => setPagina((p) => Math.max(0, p - 1))}><ChevronLeft className="size-4" /></Button>
            <span className="px-2 tabular">Página {pag + 1} / {totalPaginas}</span>
            <Button type="button" size="sm" variant="outline" disabled={pag >= totalPaginas - 1} onClick={() => setPagina((p) => Math.min(totalPaginas - 1, p + 1))}><ChevronRight className="size-4" /></Button>
          </div>
        </div>
      )}
    </div>
  );
}