export function tempoAberto(desde: string | null, agora = Date.now()): string {
  if (!desde) return "tempo não informado";
  const minutos = Math.max(0, Math.floor((agora - new Date(desde).getTime()) / 60_000));
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 48) return `${horas} h`;
  const dias = Math.floor(horas / 24);
  return `${dias} ${dias === 1 ? "dia" : "dias"}`;
}

export function etiquetaAlerta(etapa: number | null): string {
  if (etapa === null) return "Alerta";
  if (etapa < 0) return "Vencido";
  if (etapa === 0) return "Vence hoje";
  return `${etapa} dias antes`;
}

export function proximaCobrancaISO(intervaloHoras: number, agora = Date.now()): string {
  const horas = Math.min(720, Math.max(1, Math.floor(intervaloHoras)));
  return new Date(agora + horas * 3_600_000).toISOString();
}
