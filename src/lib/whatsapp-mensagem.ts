import { formatarData, formatarQtd, textoDias } from "./validade";

export interface DadosAlerta {
  produto: string;
  marca: string;
  quantidade: number;
  unidade: string;
  validade: string; // YYYY-MM-DD
  dias: number;
  setor: string;
  responsavelCadastro: string;
}

export const TEMPLATE_CORPO =
  "🚨 ALERTA DE VALIDADE – MAIS MIX\n\nProduto: {{1}}\nMarca: {{2}}\nQuantidade: {{3}}\nValidade: {{4}}\nDias restantes: {{5}}\nSetor: {{6}}\nResponsável pelo cadastro: {{7}}\n\nATENÇÃO! Verifique a mercadoria e tome as providências necessárias.";

export const TEMPLATE_EXEMPLO = [
  "Maionese Hellmann's",
  "Hellmann's",
  "28 unidades",
  "24/01/2027",
  "7 dias",
  "Mercearia",
  "João",
];

function qtdTexto(d: DadosAlerta) {
  if (d.unidade === "un") return `${formatarQtd(d.quantidade)} ${d.quantidade === 1 ? "unidade" : "unidades"}`;
  return formatarQtd(d.quantidade, d.unidade);
}

function limpo(s: string) {
  const t = s.replace(/[\n\t]+/g, " ").replace(/\s{4,}/g, "   ").trim();
  return t.length ? t : "-";
}

/** Parâmetros posicionais do modelo aprovado ({{1}}..{{7}}). */
export function parametrosTemplate(d: DadosAlerta): string[] {
  return [
    d.produto,
    d.marca,
    qtdTexto(d),
    formatarData(d.validade),
    textoDias(d.dias),
    d.setor,
    d.responsavelCadastro,
  ].map(limpo);
}

/** Mensagem completa em texto livre (usada no histórico e no modo texto). */
export function montarMensagem(d: DadosAlerta): string {
  const aviso =
    d.dias < 0
      ? "ATENÇÃO! Este produto está VENCIDO. Retire a mercadoria e registre a providência."
      : "ATENÇÃO! Este produto está próximo do vencimento. Verifique a mercadoria e tome as providências necessárias.";
  return [
    "🚨 ALERTA DE VALIDADE – MAIS MIX",
    "",
    `Produto: ${d.produto}`,
    `Marca: ${d.marca}`,
    `Quantidade: ${qtdTexto(d)}.`,
    `Validade: ${formatarData(d.validade)}.`,
    `Dias restantes: ${textoDias(d.dias)}.`,
    `Setor: ${d.setor}.`,
    `Responsável pelo cadastro: ${d.responsavelCadastro}.`,
    "",
    aviso,
  ].join("\n");
}

export interface DadosGrupoAlerta extends DadosAlerta {
  loja: string;
  lote: string | null;
  abertaHa: string;
  tipo: "inicial" | "cobranca" | "escalacao" | "teste";
}

/** Texto da automação para o grupo; valores ausentes são sinalizados, nunca inventados. */
export function montarMensagemGrupo(d: DadosGrupoAlerta): string {
  const titulo = d.tipo === "cobranca" ? "🔁 COBRANÇA DE VALIDADE — MAIS MIX" : d.tipo === "escalacao" ? "🚨 PENDÊNCIA ESCALADA — MAIS MIX" : "🚨 ALERTA DE VALIDADE — MAIS MIX";
  return [
    titulo,
    "",
    `🏪 Unidade: ${limpo(d.loja)}`,
    `📦 Produto: ${limpo(d.produto)}`,
    `🏬 Setor: ${limpo(d.setor)}`,
    `🔢 Quantidade: ${qtdTexto(d)}`,
    `📋 Lote: ${d.lote?.trim() || "Não informado"}`,
    `📅 Validade: ${formatarData(d.validade)}`,
    `👤 Responsável: ${limpo(d.responsavelCadastro)}`,
    `⏱️ Pendência aberta há: ${d.abertaHa}`,
    "",
    "⚠️ AÇÃO NECESSÁRIA:",
    "Verificar o produto e registrar a providência tomada.",
    "",
    "🤖 Mensagem automática do Sistema Mais Mix.",
  ].join("\n");
}

/**
 * Normaliza um número brasileiro (com DDD) para o formato internacional só com dígitos.
 * Retorna null se inválido.
 */
export function normalizarTelefone(entrada: string): string | null {
  let d = entrada.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 10 || d.length === 11) d = "55" + d;
  if (!d.startsWith("55")) return null;
  if (d.length !== 12 && d.length !== 13) return null;
  const ddd = Number(d.slice(2, 4));
  if (ddd < 11 || ddd > 99) return null;
  return d;
}

/** Link oficial para envio manual; a confirmação acontece no WhatsApp. */
export function linkWhatsapp(telefone: string, mensagem: string): string {
  const numero = normalizarTelefone(telefone);
  if (!numero) throw new Error("Informe um WhatsApp válido com DDD.");
  if (!mensagem.trim() || mensagem.length > 8000) throw new Error("Mensagem inválida.");
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
}

export function formatarTelefone(d: string): string {
  if (!d) return "";
  const local = d.startsWith("55") ? d.slice(2) : d;
  const ddd = local.slice(0, 2);
  const num = local.slice(2);
  const meio = num.length === 9 ? `${num.slice(0, 5)}-${num.slice(5)}` : `${num.slice(0, 4)}-${num.slice(4)}`;
  return `+55 (${ddd}) ${meio}`;
}
