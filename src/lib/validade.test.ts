import { describe, expect, it } from "vitest";
import { classificarDias, etapaAlerta, diasAte, hojeSP, textoDias } from "./validade";
import { normalizarTelefone, parametrosTemplate } from "./whatsapp-mensagem";

describe("classificação de validade", () => {
  it("mais de 30 dias é verde", () => expect(classificarDias(31)).toBe("verde"));
  it("entre 16 e 30 dias é amarelo", () => {
    expect(classificarDias(30)).toBe("amarelo");
    expect(classificarDias(16)).toBe("amarelo");
  });
  it("entre 8 e 15 dias é laranja", () => {
    expect(classificarDias(15)).toBe("laranja");
    expect(classificarDias(8)).toBe("laranja");
  });
  it("entre 1 e 7 dias é vermelho", () => {
    expect(classificarDias(7)).toBe("vermelho");
    expect(classificarDias(1)).toBe("vermelho");
  });
  it("produto vencido é vermelho escuro", () => expect(classificarDias(-1)).toBe("vencido"));
});

describe("etapas de alerta", () => {
  const etapas = [30, 15, 7, 3, 0];
  it("dispara 30 dias antes", () => expect(etapaAlerta(30, etapas, true)).toBe(30));
  it("lote com 10 dias entra na etapa de 15", () => expect(etapaAlerta(10, etapas, true)).toBe(15));
  it("dispara 7 e 3 dias antes", () => {
    expect(etapaAlerta(7, etapas, true)).toBe(7);
    expect(etapaAlerta(3, etapas, true)).toBe(3);
  });
  it("dispara no dia do vencimento", () => expect(etapaAlerta(0, etapas, true)).toBe(0));
  it("dispara após o vencimento", () => expect(etapaAlerta(-2, etapas, true)).toBe(-1));
  it("não alerta vencido se desativado", () => expect(etapaAlerta(-2, etapas, false)).toBeNull());
  it("sem alerta com mais de 30 dias", () => expect(etapaAlerta(45, etapas, true)).toBeNull());
});

describe("datas em São Paulo", () => {
  it("23:30 UTC-3 ainda é o mesmo dia em São Paulo", () => {
    expect(hojeSP(new Date("2026-11-19T02:30:00Z"))).toBe("2026-11-18");
  });
  it("conta dias restantes", () => expect(diasAte("2026-11-25", "2026-11-18")).toBe(7));
  it("texto de dias", () => {
    expect(textoDias(0)).toBe("Vence hoje");
    expect(textoDias(-3)).toBe("Vencido há 3 dias");
  });
});

describe("WhatsApp", () => {
  it("normaliza número com DDD", () => {
    expect(normalizarTelefone("(11) 98765-4321")).toBe("5511987654321");
    expect(normalizarTelefone("+55 21 3333-4444")).toBe("552133334444");
    expect(normalizarTelefone("12345")).toBeNull();
  });
  it("gera 7 parâmetros do modelo", () => {
    const p = parametrosTemplate({
      produto: "Maionese Hellmann's",
      marca: "Hellmann's",
      quantidade: 28,
      unidade: "un",
      validade: "2027-01-24",
      dias: 7,
      setor: "Mercearia",
      responsavelCadastro: "João",
    });
    expect(p).toEqual(["Maionese Hellmann's", "Hellmann's", "28 unidades", "24/01/2027", "7 dias", "Mercearia", "João"]);
  });
});
