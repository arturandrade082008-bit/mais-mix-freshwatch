import { describe, expect, it } from "vitest";
import { analisar, eanValido, lerData, lerTexto } from "./importacao";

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
  });
});
