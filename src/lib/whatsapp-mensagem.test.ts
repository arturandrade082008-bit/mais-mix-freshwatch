import { describe, it, expect } from "vitest";
import { normalizarTelefone, parametrosTemplate } from "./whatsapp-mensagem";
describe("Destinatários e conteúdo WhatsApp Mais Mix", () => {
  it("aceita número brasileiro com DDD para receber no WhatsApp comum", () => {
    expect(normalizarTelefone("(11) 98765-4321")).toBe("5511987654321");
  });
  it("não aceita número sem DDD", () => {
    expect(normalizarTelefone("98765-4321")).toBeNull();
  });
  it("inclui dados independentes do lote e funcionário no alerta", () => {
    const d = {
      produto: "Maionese Hellmann's",
      marca: "Hellmann's",
      quantidade: 28,
      unidade: "un",
      validade: "2027-01-24",
      dias: 7,
      setor: "Mercearia",
      responsavelCadastro: "João",
    };
    expect(parametrosTemplate(d)).toEqual([
      "Maionese Hellmann's",
      "Hellmann's",
      "28 unidades",
      "24/01/2027",
      "7 dias",
      "Mercearia",
      "João",
    ]);
  });
});
