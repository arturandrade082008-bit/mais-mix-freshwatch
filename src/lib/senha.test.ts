import { describe, expect, it } from "vitest";
import { problemasSenha } from "./senha";

describe("senha segura", () => {
  it("rejeita senha com menos de 8 caracteres", () => expect(problemasSenha("Ab1")).toContain("pelo menos 8 caracteres"));
  it("exige número", () => expect(problemasSenha("Abcdefgh")).toEqual(["um número"]));
  it("exige maiúscula", () => expect(problemasSenha("abcdefg1")).toEqual(["uma letra maiúscula"]));
  it("aceita senha forte", () => expect(problemasSenha("MaisMix2026")).toEqual([]));
});
