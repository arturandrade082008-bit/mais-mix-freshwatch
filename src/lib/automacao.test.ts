import { describe, expect, it } from "vitest";
import { montarMensagemGrupo } from "./whatsapp-mensagem";
import { etiquetaAlerta, proximaCobrancaISO, tempoAberto } from "./automacao";

const dados = {
  produto: "Iogurte morango",
  marca: "Frutap",
  quantidade: 3,
  unidade: "un",
  validade: "2026-12-20",
  dias: 4,
  setor: "Laticínios",
  responsavelCadastro: "Gabriel",
  loja: "Mais Mix União",
  lote: "L-42",
  abertaHa: "2 dias",
  tipo: "cobranca" as const,
};

describe("automação do grupo", () => {
  it("monta cobrança com unidade, lote e responsável reais", () => {
    const m = montarMensagemGrupo(dados);
    expect(m).toContain("🔁 COBRANÇA");
    expect(m).toContain("🏪 Unidade: Mais Mix União");
    expect(m).toContain("📋 Lote: L-42");
    expect(m).toContain("👤 Responsável: Gabriel");
    expect(m).toContain("⏱️ Pendência aberta há: 2 dias");
  });

  it("sinaliza lote ausente sem inventar identificação", () => {
    expect(montarMensagemGrupo({ ...dados, lote: null })).toContain("📋 Lote: Não informado");
  });

  it("calcula tempo aberto e intervalo mínimo de cobrança", () => {
    const agora = new Date("2026-12-16T12:00:00Z").getTime();
    expect(tempoAberto("2026-12-14T12:00:00Z", agora)).toBe("2 dias");
    expect(proximaCobrancaISO(0, agora)).toBe("2026-12-16T13:00:00.000Z");
  });

  it("distingue vencimento no dia e vencido", () => {
    expect(etiquetaAlerta(0)).toBe("Vence hoje");
    expect(etiquetaAlerta(-1)).toBe("Vencido");
  });
});
