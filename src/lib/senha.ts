/** Regras de senha segura: mínimo 8 caracteres, com letra maiúscula, minúscula e número. */
export function problemasSenha(senha: string): string[] {
  const p: string[] = [];
  if (senha.length < 8) p.push("pelo menos 8 caracteres");
  if (!/[a-z]/.test(senha)) p.push("uma letra minúscula");
  if (!/[A-Z]/.test(senha)) p.push("uma letra maiúscula");
  if (!/[0-9]/.test(senha)) p.push("um número");
  return p;
}
