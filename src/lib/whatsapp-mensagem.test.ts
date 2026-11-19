import { describe, it, expect } from "vitest";
import { normalizarTelefone, parametrosTemplate, linkWhatsapp, montarMensagem } from "./whatsapp-mensagem";
describe("Destinatários e conteúdo WhatsApp Mais Mix", () => {
  it("abre conversa oficial com número comum e mensagem codificada sem credenciais", () => {
    const mensagem = "Alerta: café & leite\nValidade: 24/01/2027";
    const url = new URL(linkWhatsapp("(11) 98765-4321", mensagem));
    expect(url.origin).toBe("https://wa.me");
    expect(url.pathname).toBe("/5511987654321");
    expect(url.searchParams.get("text")).toBe(mensagem);
    expect(() => linkWhatsapp("98765-4321", mensagem)).toThrow();
  });
  it("prepara os cinco dados do lote no alerta manual", () => {
    const mensagem = montarMensagem({ produto: "Maionese Hellmann's", marca: "Hellmann's", quantidade: 28, unidade: "un", validade: "2027-01-24", dias: 7, setor: "Mercearia", responsavelCadastro: "João" });
    expect(mensagem).toContain("Produto: Maionese Hellmann's");
    expect(mensagem).toContain("Marca: Hellmann's");
    expect(mensagem).toContain("Quantidade: 28 unidades");
    expect(mensagem).toContain("Validade: 24/01/2027");
    expect(mensagem).toContain("Dias restantes: 7 dias");
  });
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
