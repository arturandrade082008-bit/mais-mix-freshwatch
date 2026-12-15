export function informacoesDispositivo(ua: string) {
  const sistema = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Macintosh/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Não identificado';
  const navegador = /Edg\//i.test(ua) ? 'Edge' : /Firefox\//i.test(ua) ? 'Firefox' : /Chrome|CriOS/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : 'Não identificado';
  return { sistema, navegador, dispositivo: /Android|iPhone|iPad|Mobile/i.test(ua) ? 'Celular / tablet' : ua ? 'Computador' : 'Não identificado' };
}
export function acessoOwnerPermitido(owner: boolean, aal: string | undefined) { return owner && aal === 'aal2'; }
export function sessaoOnline(presenca: string, expira: string, saida: string | null, agora = Date.now()) {
  return !saida && Date.parse(expira) > agora && Date.parse(presenca) > agora - 120_000;
}
