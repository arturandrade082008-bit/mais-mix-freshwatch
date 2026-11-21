import { describe, expect, it } from "vitest";
import { calcularPrevisao, type LoteReg, type PerdaReg } from "./previsao";

const HOJE = "2026-11-21";
const lote = (o: Partial<LoteReg>): LoteReg => ({ produto_id: "a", produto_nome: "Leite", setor_nome: "Laticínios", quantidade: 10, quantidade_inicial: 10, dias_restantes: 5, data_validade: "2026-11-26", ...o });
const perda = (o: Partial<PerdaReg>): PerdaReg => ({ data: "2026-11-10", quantidade: 2, motivo: "vencido", produto_id: "a", produto_nome: "Leite", setor_nome: "Laticínios", ...o });

describe("previsão de perdas", () => {
  it("sem histórico, não estima e informa baixa confiança", () => {
    const r = calcularPrevisao([], [lote({})], { a: 5 }, HOJE);
    expect(r.confiavel).toBe(false);
    expect(r.previsoes[0]?.estimativa_qtd).toBeNull();
    expect(r.previsoes[0]?.exposicao_qtd).toBe(10);
    expect(r.previsoes[0]?.exposicao_valor).toBe(50);
  });

  it("separa as janelas de 7, 15 e 30 dias pela validade", () => {
    const r = calcularPrevisao([], [lote({ dias_restantes: 3 }), lote({ dias_restantes: 12 }), lote({ dias_restantes: 25 }), lote({ dias_restantes: 40 })], {}, HOJE);
    expect(r.previsoes.map((p) => p.lotes)).toEqual([1, 2, 3]);
  });

  it("estimativa = exposição × taxa histórica de perda", () => {
    // 4 unidades perdidas de 20 que venceram = 20%
    const r = calcularPrevisao([perda({ quantidade: 4 })], [lote({ dias_restantes: -10, quantidade: 0, quantidade_inicial: 20 }), lote({ dias_restantes: 5, quantidade: 10 })], { a: 3 }, HOJE);
    expect(r.taxa).toBe(0.2);
    expect(r.previsoes[0]?.estimativa_qtd).toBe(2);
    expect(r.previsoes[0]?.estimativa_valor).toBe(6);
  });

  it("valor das perdas usa o custo unitário do produto", () => {
    const r = calcularPrevisao([perda({ quantidade: 3 })], [], { a: 2.5 }, HOJE);
    expect(r.totais.valor).toBe(7.5);
  });

  it("detecta aumento comparando os últimos 30 dias com os 30 anteriores", () => {
    const r = calcularPrevisao([perda({ data: "2026-11-15", quantidade: 10 }), perda({ data: "2026-10-10", quantidade: 2 })], [], {}, HOJE);
    expect(r.tendencia.direcao).toBe("aumento");
  });
});
