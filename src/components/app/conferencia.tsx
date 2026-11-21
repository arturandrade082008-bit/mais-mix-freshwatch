import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ChevronLeft, ChevronRight, ImageOff, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { STATUS_CONF, urlsQuery, formatarDataHora, type FotoConf, type StatusConf } from "@/lib/conferencias";
import type { AnaliseConferencia, AnaliseFoto } from "@/lib/ia.functions";

export function StatusConfBadge({ status }: { status: string }) {
  const s = STATUS_CONF[status as StatusConf] ?? { label: status, classe: "bg-muted" };
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", s.classe)}>{s.label}</span>;
}

export function FotosGrade({ fotos, vazio = "Nenhuma foto enviada." }: { fotos: Pick<FotoConf, "id" | "storage_path" | "created_at" | "ia_analise">[]; vazio?: string }) {
  const paths = fotos.map((f) => f.storage_path);
  const { data: urls = {}, isLoading } = useQuery(urlsQuery(paths));
  const [aberta, setAberta] = useState<number | null>(null);
  if (!fotos.length) return <p className="text-sm text-muted-foreground py-6 text-center">{vazio}</p>;
  const atual = aberta != null ? fotos[aberta] : undefined;
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {fotos.map((f, i) => (
          <button key={f.id} type="button" onClick={() => setAberta(i)} className="group relative aspect-square overflow-hidden rounded-lg border bg-muted" aria-label={`Ampliar foto ${i + 1}`}>
            {urls[f.storage_path] ? (
              <img src={urls[f.storage_path]} alt={`Foto ${i + 1}`} loading="lazy" className="size-full object-cover transition group-hover:scale-105" />
            ) : (
              <span className="flex size-full items-center justify-center text-muted-foreground">{isLoading ? "…" : <ImageOff />}</span>
            )}
            <span className="absolute left-1.5 top-1.5 rounded bg-card/90 px-1.5 text-xs font-bold">{i + 1}</span>
            {(f.ia_analise as AnaliseFoto | null)?.problemas?.length ? (
              <span className="absolute right-1.5 top-1.5 rounded-full bg-st-laranja p-1 text-st-on-dark" title="A IA apontou possíveis problemas"><AlertTriangle className="size-3" /></span>
            ) : null}
          </button>
        ))}
      </div>
      <Dialog open={aberta != null} onOpenChange={(o) => !o && setAberta(null)}>
        <DialogContent className="max-w-4xl p-3 sm:p-5">
          <DialogHeader><DialogTitle>Foto {aberta != null ? aberta + 1 : ""} de {fotos.length}</DialogTitle></DialogHeader>
          {atual && (
            <div className="space-y-3">
              <div className="relative">
                {urls[atual.storage_path] && <img src={urls[atual.storage_path]} alt="Foto ampliada" className="max-h-[70vh] w-full rounded-lg object-contain bg-muted" />}
                {fotos.length > 1 && (
                  <>
                    <Button size="icon" variant="secondary" className="absolute left-2 top-1/2 -translate-y-1/2" aria-label="Foto anterior" onClick={() => setAberta(((aberta ?? 0) - 1 + fotos.length) % fotos.length)}><ChevronLeft /></Button>
                    <Button size="icon" variant="secondary" className="absolute right-2 top-1/2 -translate-y-1/2" aria-label="Próxima foto" onClick={() => setAberta(((aberta ?? 0) + 1) % fotos.length)}><ChevronRight /></Button>
                  </>
                )}
              </div>
              <p className="text-xs text-muted-foreground">Enviada em {formatarDataHora(atual.created_at)}</p>
              {atual.ia_analise ? <AnaliseFotoView a={atual.ia_analise as unknown as AnaliseFoto} /> : null}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Lista({ titulo, itens, tom }: { titulo: string; itens: string[]; tom?: string }) {
  if (!itens.length) return null;
  return (
    <div>
      <p className={cn("text-xs font-bold uppercase tracking-wider", tom ?? "text-muted-foreground")}>{titulo}</p>
      <ul className="mt-1 list-disc pl-5 text-sm space-y-0.5">{itens.map((t, i) => <li key={i}>{t}</li>)}</ul>
    </div>
  );
}

export function AnaliseFotoView({ a }: { a: AnaliseFoto }) {
  return (
    <div className="space-y-2 rounded-lg border bg-primary-soft/40 p-3 text-sm">
      <p className="flex items-center gap-1.5 font-semibold text-primary"><Sparkles className="size-4" /> Análise da IA (sugestão)</p>
      {!a.imagem_confiavel && <p className="rounded bg-st-amarelo-soft px-2 py-1 text-xs">Imagem com baixa confiabilidade: {a.observacao_confiabilidade}</p>}
      <p>{a.encontrado}</p>
      <Lista titulo="Possíveis problemas" itens={a.problemas} tom="text-alerta" />
      {a.etiquetas_validade.length > 0 && (
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Etiquetas de validade</p>
          <ul className="mt-1 space-y-0.5">
            {a.etiquetas_validade.map((e, i) => (
              <li key={i} className="text-sm">
                {e.legivel ? e.texto_lido : "A imagem não permite uma identificação confiável."}
                {e.possivel_vencido === true && <span className="ml-2 rounded bg-st-vencido px-1.5 text-xs text-st-on-dark">possivelmente vencido</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <Lista titulo="Recomendações" itens={a.recomendacoes} />
      <Lista titulo="Reconferir" itens={a.reconferir} />
    </div>
  );
}

const NIVEL: Record<string, string> = { baixo: "bg-st-verde text-st-on-dark", medio: "bg-st-amarelo text-st-on-light", alto: "bg-st-vermelho text-st-on-dark" };

export function AnaliseResumoView({ a, em }: { a: AnaliseConferencia; em: string | null }) {
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", NIVEL[a.nivel_atencao])}>Atenção {a.nivel_atencao === "medio" ? "média" : a.nivel_atencao}</span>
        <span className="text-xs text-muted-foreground">Analisado em {formatarDataHora(em)}</span>
      </div>
      <p>{a.resumo}</p>
      <Lista titulo="Recomendações" itens={a.recomendacoes_gerais} />
      <Lista titulo="Pontos para nova conferência" itens={a.pontos_reconferencia} tom="text-alerta" />
      <p className="text-xs text-muted-foreground border-t pt-2">A IA não aprova conferências e pode errar. A decisão final é sempre da gerência.</p>
    </div>
  );
}
