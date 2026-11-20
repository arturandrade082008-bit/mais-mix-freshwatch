import { describe, expect, it } from "vitest";
import { erroTemporario, proximaTentativa, MAX_TENTATIVAS } from "./whatsapp.server";

describe("novas tentativas do WhatsApp", () => {
  it("número inválido é erro permanente", () => expect(erroTemporario(400, 131026)).toBe(false));
  it("modelo inexistente é erro permanente", () => expect(erroTemporario(404, 132001)).toBe(false));
  it("instabilidade da Meta é temporária", () => expect(erroTemporario(503)).toBe(true));
  it("limite de envio é temporário", () => expect(erroTemporario(429, 130429)).toBe(true));
  it("intervalo progressivo 5 → 15 min", () => {
    expect(proximaTentativa(1, 0)).toBe(new Date(5 * 60_000).toISOString());
    expect(proximaTentativa(2, 0)).toBe(new Date(15 * 60_000).toISOString());
  });
  it("até 5 tentativas", () => expect(MAX_TENTATIVAS).toBe(5));
});
