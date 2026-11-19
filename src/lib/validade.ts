export type NivelValidade = "verde" | "amarelo" | "laranja" | "vermelho" | "vencido";

export const NIVEL_LABEL: Record<NivelValidade, string> = {
  verde: "Mais de 30 dias",
  amarelo: "16 a 30 dias",
  laranja: "8 a 15 dias",
  vermelho: "Até 7 dias",
  vencido: "Vencido",
};

/** Classificação visual pelos dias restantes até o vencimento. */
export function classificarDias(dias: number): NivelValidade {
  if (dias < 0) return "vencido";
  if (dias <= 7) return "vermelho";
  if (dias <= 15) return "laranja";
  if (dias <= 30) return "amarelo";
  return "verde";
}

export const ETAPA_VENCIDO = -1;

/**
 * Etapa de alerta aplicável a um lote. Retorna a menor etapa configurada que já foi
 * alcançada (dias <= etapa), -1 quando vencido, ou null quando nenhuma se aplica.
 */
export function etapaAlerta(dias: number, etapas: number[], alertarVencidos: boolean): number | null {
  if (dias < 0) return alertarVencidos ? ETAPA_VENCIDO : null;
  const aplicaveis = etapas.filter((e) => e >= 0 && dias <= e);
  if (aplicaveis.length === 0) return null;
  return Math.min(...aplicaveis);
}

export function textoDias(dias: number): string {
  if (dias < 0) {
    const n = Math.abs(dias);
    return `Vencido há ${n} ${n === 1 ? "dia" : "dias"}`;
  }
  if (dias === 0) return "Vence hoje";
  return `${dias} ${dias === 1 ? "dia" : "dias"}`;
}

export function rotuloEtapa(etapa: number): string {
  if (etapa === ETAPA_VENCIDO) return "Após o vencimento";
  if (etapa === 0) return "No dia do vencimento";
  return `${etapa} dias antes`;
}

/** Data de hoje (YYYY-MM-DD) no fuso de São Paulo. */
export function hojeSP(agora: Date = new Date()): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(agora);
}

export function diasAte(dataISO: string, hoje: string = hojeSP()): number {
  const a = Date.UTC(+hoje.slice(0, 4), +hoje.slice(5, 7) - 1, +hoje.slice(8, 10));
  const b = Date.UTC(+dataISO.slice(0, 4), +dataISO.slice(5, 7) - 1, +dataISO.slice(8, 10));
  return Math.round((b - a) / 86400000);
}

export function formatarData(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = iso.slice(0, 10);
  return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
}

export function formatarDataHora(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatarQtd(q: number | string | null | undefined, unidade?: string | null): string {
  const n = Number(q ?? 0);
  const s = n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  return unidade ? `${s} ${unidade}` : s;
}
