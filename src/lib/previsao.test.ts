import { describe, expect, it } from "vitest";
import { calcularPrevisao, nivelConfiabilidade, type LoteReg, type PerdaReg } from "./previsao";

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
    // 6 unidades perdidas (3 registros) de 30 que venceram = 20% – nível experimental
    const r = calcularPrevisao([perda({}), perda({}), perda({})], [lote({ dias_restantes: -10, quantidade: 0, quantidade_inicial: 30 }), lote({ dias_restantes: 5, quantidade: 10 })], { a: 3 }, HOJE);
    expect(r.confiabilidade.nivel).toBe(2);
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

  it("1 perda em 1 mês sem lotes vencidos = dados insuficientes, com o que falta", () => {
    const n = nivelConfiabilidade(1, 1, 0);
    expect(n.nivel).toBe(1);
    expect(n.faltam.map((f) => `${f.atual} de ${f.meta}`)).toEqual(["1 de 5", "1 de 2", "0 de 3"]);
  });

  it("5 perdas, 2 meses e 3 lotes vencidos = previsão confiável", () => {
    expect(nivelConfiabilidade(5, 2, 3).nivel).toBe(3);
    expect(nivelConfiabilidade(4, 2, 3).nivel).toBe(2);
  });

  it("critérios configuráveis por loja mudam o nível", () => {
    expect(nivelConfiabilidade(2, 1, 1, { exp_perdas: 2, exp_meses: 1, conf_perdas: 10, conf_meses: 3, conf_lotes_vencidos: 5 }).nivel).toBe(2);
  });

  it("nível 1 não gera estimativa mesmo com taxa mensurável, mas mostra a exposição real", () => {
    const r = calcularPrevisao([perda({})], [lote({ dias_restantes: -3, quantidade: 4, quantidade_inicial: 10 }), lote({ dias_restantes: 2, quantidade: 6 })], { a: 2 }, HOJE);
    expect(r.confiabilidade.nivel).toBe(1);
    expect(r.previsoes[0]?.estimativa_qtd).toBeNull();
    expect(r.exposicao.unidades_risco).toBe(10);
    expect(r.exposicao.valor_risco).toBe(20);
    expect(r.exposicao.atencao_imediata).toBe(2);
  });

  it("usa o valor financeiro gravado na perda quando existir", () => {
    const r = calcularPrevisao([perda({ quantidade: 2, valor_total: 9 })], [], { a: 1 }, HOJE);
    expect(r.totais.valor).toBe(9);
  });
});
