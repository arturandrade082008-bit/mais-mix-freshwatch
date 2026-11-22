import { CheckCircle2, Circle } from "lucide-react";
import { NIVEL_LABEL, type Nivel, type Previsao } from "@/lib/previsao";

export const NIVEL_COR: Record<Nivel, string> = { 1: "bg-st-amarelo text-st-on-light", 2: "bg-st-laranja text-st-on-dark", 3: "bg-st-verde text-st-on-dark" };

export function IndicadorConfiabilidade({ c, compacto }: { c: Previsao["confiabilidade"]; compacto?: boolean }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${NIVEL_COR[c.nivel]}`}>Nível {c.nivel} · {NIVEL_LABEL[c.nivel]}</span>
        <span className="text-sm text-muted-foreground">{c.progresso}% dos critérios de confiabilidade</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={c.progresso} aria-valuemin={0} aria-valuemax={100} aria-label="Evolução da confiabilidade">
        <div className="h-full bg-primary transition-all" style={{ width: `${c.progresso}%` }} />
      </div>
      <ul className={`mt-3 grid gap-1.5 text-sm ${compacto ? "" : "sm:grid-cols-3"}`}>
        {c.itens.map((i) => (
          <li key={i.chave} className="flex items-center gap-2">
            {i.ok ? <CheckCircle2 className="size-4 text-st-verde" /> : <Circle className="size-4 text-muted-foreground" />}
            <span><b>{Math.min(i.atual, 999)} de {i.meta}</b> {i.label}</span>
          </li>
        ))}
      </ul>
      {!compacto && c.nivel < 3 && (
        <p className="mt-2 text-sm text-muted-foreground">
          {c.nivel === 1
            ? "Ainda há pouco histórico para estimar perdas futuras. Os números abaixo são dados reais do estoque. Registre todas as baixas em “Controle de perdas” para a previsão evoluir."
            : "Já existem estimativas iniciais, mas com limitações. Continue registrando as perdas para chegar à previsão confiável."}
        </p>
      )}
    </div>
  );
}

