import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { classificarDias, NIVEL_LABEL, textoDias, type NivelValidade } from "@/lib/validade";

export function PageHeader({ titulo, descricao, acoes }: { titulo: string; descricao?: string; acoes?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-3xl md:text-4xl font-extrabold text-primary leading-none">{titulo}</h1>
        {descricao && <p className="mt-1.5 text-muted-foreground">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2 no-print">{acoes}</div>}
    </div>
  );
}

const NIVEL_CLASSE: Record<NivelValidade, string> = {
  verde: "bg-st-verde text-st-on-dark",
  amarelo: "bg-st-amarelo text-st-on-light",
  laranja: "bg-st-laranja text-st-on-dark",
  vermelho: "bg-st-vermelho text-st-on-dark",
  vencido: "bg-st-vencido text-st-on-dark",
};
const NIVEL_LINHA: Record<NivelValidade, string> = {
  verde: "",
  amarelo: "bg-st-amarelo-soft/60",
  laranja: "bg-st-laranja-soft/60",
  vermelho: "bg-st-vermelho-soft",
  vencido: "bg-st-vencido-soft",
};

export function classeLinha(dias: number) {
  return NIVEL_LINHA[classificarDias(dias)];
}

export function StatusValidade({ dias, compacto }: { dias: number; compacto?: boolean }) {
  const n = classificarDias(dias);
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", NIVEL_CLASSE[n])}>
      {compacto ? NIVEL_LABEL[n] : textoDias(dias)}
    </span>
  );
}

export function NivelPonto({ nivel }: { nivel: NivelValidade }) {
  return <span className={cn("inline-block size-3 rounded-full", NIVEL_CLASSE[nivel])} />;
}

export function Kpi({ titulo, valor, icone, tom = "primario", detalhe }: { titulo: string; valor: ReactNode; icone?: ReactNode; tom?: "primario" | "alerta" | "vencido" | "laranja" | "amarelo" | "verde" | "neutro"; detalhe?: string }) {
  const tons = {
    primario: "border-l-primary text-primary",
    alerta: "border-l-st-vermelho text-st-vermelho",
    vencido: "border-l-st-vencido text-st-vencido",
    laranja: "border-l-st-laranja text-st-laranja",
    amarelo: "border-l-st-amarelo text-st-on-light",
    verde: "border-l-st-verde text-st-verde",
    neutro: "border-l-muted-foreground text-foreground",
  };
  return (
    <div className={cn("rounded-xl border border-l-4 bg-card p-4 shadow-card", tons[tom])}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-muted-foreground leading-tight">{titulo}</p>
        <span className="opacity-80 [&_svg]:size-5">{icone}</span>
      </div>
      <p className="mt-2 font-display text-4xl font-extrabold tabular leading-none">{valor}</p>
      {detalhe && <p className="mt-1 text-xs text-muted-foreground">{detalhe}</p>}
    </div>
  );
}

export function Vazio({ texto }: { texto: string }) {
  return <div className="rounded-xl border border-dashed bg-card p-10 text-center text-muted-foreground">{texto}</div>;
}

export function Painel({ titulo, children, acoes, className }: { titulo?: string; children: ReactNode; acoes?: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border bg-card shadow-card print-area", className)}>
      {titulo && (
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <h2 className="font-display text-lg font-bold text-foreground">{titulo}</h2>
          {acoes}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}
