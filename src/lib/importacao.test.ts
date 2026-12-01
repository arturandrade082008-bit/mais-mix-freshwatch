import { describe, expect, it } from "vitest";
import { analisar, criarLinhaVazia, eanValido, lerData, lerTexto, resumoImportacao } from "./importacao";

const HOJE = "2026-11-23";

describe("leitura inteligente", () => {
  it("lê texto livre com EAN, validade, quantidade e lote", () => {
    const { linhas } = lerTexto("Salgadinho Fofura Churrasco 7896004000015 val 20/11/2026 10 un lote AB12", [{ ean: "1", nome: "x", marca: "Fofura" }]);
    const l = linhas[0]!;
    expect(l.ean).toBe("7896004000015");
    expect(l.validade).toBe("2026-11-20");
    expect(l.quantidade).toBe("10");
    expect(l.codigo_lote).toBe("AB12");
    expect(l.marca).toBe("Fofura");
    expect(l.nome).toBe("Salgadinho Churrasco");
  });
  it("lê planilha com cabeçalho", () => {
    const { linhas } = lerTexto("Produto;Marca;EAN;Validade;Qtd\nLeite;Itambé;7896051111111;25/11/2026;12");
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({ nome: "Leite", marca: "Itambé", ean: "7896051111111", validade: "2026-11-25", quantidade: "12" });
  });
  it("não inventa marca nem quantidade ausentes", () => {
    const l = lerTexto("Biscoito recheado 25/12/2026").linhas[0]!;
    expect(l.marca).toBe("");
    expect(l.quantidade).toBe("");
    expect(l.ean).toBe("");
  });
  it("rejeita datas impossíveis e mês/ano sem dia", () => {
    expect(lerData("31/02/2026").iso).toBeUndefined();
    expect(lerData("11/2026").iso).toBeUndefined();
    expect(lerData("05-01-27").iso).toBe("2027-01-05");
  });
  it("valida dígito do EAN", () => {
    expect(eanValido("7891000315507")).toBe(true);
    expect(eanValido("7891000315508")).toBe(false);
  });
});

describe("conferência", () => {
  const base = { setor_id: "s", categoria: "c", unidade_medida: "un", nome: "A", marca: "B", ean: "7891000315507", quantidade: "1", codigo_lote: "", original: "" };
  it("marca duplicados, várias validades e vencidos", () => {
    const linhas = [
      { ...base, id: "1", validade: "2026-12-01" },
      { ...base, id: "2", validade: "2026-12-01" },
      { ...base, id: "3", validade: "2026-11-20" },
    ];
    const r = analisar(linhas, [], HOJE);
    expect(r.get("1")!.avisos.map((a) => a.t)).toContain("Duplicado na lista (quantidades serão somadas)");
    expect(r.get("3")!.avisos.some((a) => a.t.startsWith("Vencido há 3"))).toBe(true);
    expect(r.get("3")!.avisos.some((a) => a.t.startsWith("2 validades"))).toBe(true);
  });
  it("bloqueia linha incompleta", () => {
    const r = analisar([{ ...base, id: "1", validade: "", marca: "" }], [], HOJE);
    expect(r.get("1")!.pronto).toBe(false);
  });
  it("produto já cadastrado não exige setor/categoria", () => {
    const r = analisar([{ ...base, id: "1", validade: "2026-12-01", setor_id: "", categoria: "" }], [{ ean: base.ean, nome: "A", marca: "B" }], HOJE);
    expect(r.get("1")!.pronto).toBe(true);
    expect(r.get("1")!.cor).toBe("verde");
  });
  it("lê lista tabular sem cabeçalho (tabulação, ponto e vírgula, vírgula)", () => {
    const texto = [
      "7891000315507\tLeite Integral\t20/12/2026\t15\tLote L01",
      "7891000315507;Leite Integral;25/12/2026;8",
      "Biscoito Cream Cracker, 7896004000015, 10/01/2027, 24",
    ].join("\n");
    const { linhas } = lerTexto(texto);
    expect(linhas).toHaveLength(3);
    expect(linhas[0]).toMatchObject({ ean: "7891000315507", nome: "Leite Integral", validade: "2026-12-20", quantidade: "15", codigo_lote: "L01" });
    expect(linhas[1]).toMatchObject({ ean: "7891000315507", validade: "2026-12-25", quantidade: "8" });
    expect(linhas[2]).toMatchObject({ ean: "7896004000015", nome: "Biscoito Cream Cracker", validade: "2027-01-10", quantidade: "24" });
  });
  it("sinaliza ambiguidade sem inventar quando há vários números soltos", () => {
    const { linhas } = lerTexto("Produto X;7891000315507;20/12/2026;10;25");
    expect(linhas[0]!.quantidade).toBe("");
    expect(linhas[0]!.ambigua).toBe(true);
  });
  it("calcula resumo pré-salvamento corretamente (novos, lotes novos, lotes atualizados e erros)", () => {
    const linhas = [
      { ...base, id: "1", ean: "7891000315507", validade: "2026-12-20", quantidade: "10" }, // produto existente + lote existente -> atualiza
      { ...base, id: "2", ean: "7891000315507", validade: "2026-12-25", quantidade: "12" }, // produto existente + lote novo
      { ...base, id: "3", ean: "7896004000015", validade: "2027-01-10", quantidade: "5" },  // produto novo + lote novo
      { ...base, id: "4", ean: "7896004000015", validade: "2027-01-10", quantidade: "7" },  // mesmo produto novo + mesma validade -> atualiza
      { ...criarLinhaVazia(), id: "5", nome: "Incompleto" },                                 // erro
    ];
    const existentes = [{ ean: "7891000315507", nome: "A", marca: "B" }];
    const lotesAtivos = [{ ean: "7891000315507", data_validade: "2026-12-20" }];
    const an = analisar(linhas, existentes, HOJE);
    const res = resumoImportacao(linhas, an, existentes, lotesAtivos);
    expect(res).toMatchObject({
      totalLinhas: 5,
      produtosNovos: 1,
      lotesNovos: 2,
      lotesAtualizados: 2,
      quantidadeTotal: 34,
      comErro: 1,
      validas: 4,
    });
  });
  it("processa lista grande com 350 linhas rapidamente", () => {
    const texto = Array.from({ length: 350 }, (_, i) => `7891000315507\tProduto ${i}\t20/12/2026\t${(i % 20) + 1}`).join("\n");
    const { linhas } = lerTexto(texto);
    expect(linhas).toHaveLength(350);
    expect(linhas[349]!.quantidade).toBe("10");
  });
});
