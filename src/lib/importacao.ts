import { diasAte, hojeSP } from "./validade";

export interface LinhaImport {
  id: string;
  original: string;
  nome: string;
  marca: string;
  ean: string;
  validade: string; // ISO yyyy-mm-dd ou ""
  quantidade: string;
  codigo_lote: string;
  setor_id: string;
  categoria: string;
  unidade_medida: string;
}

export interface ProdutoExistente { ean: string; nome: string; marca: string }

export type Gravidade = "erro" | "aviso" | "info";
export interface Aviso { g: Gravidade; t: string }

let seq = 0;
const novoId = () => `l${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Valida GTIN (EAN-8/12/13/14) pelo dígito verificador. */
export function eanValido(ean: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(ean)) return false;
  const d = ean.split("").map(Number);
  const dv = d.pop()!;
  const soma = d.reverse().reduce((s, n, i) => s + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (soma % 10)) % 10 === dv;
}

function isoValida(a: number, m: number, d: number): string | null {
  if (a < 100) a += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31 || a < 2000 || a > 2100) return null;
  const dt = new Date(Date.UTC(a, m - 1, d));
  if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const RE_DATA_BR = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/;
const RE_DATA_ISO = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/;
const RE_MES_ANO = /\b(\d{1,2})[/.-](\d{4})\b/;

/** Lê uma data de um trecho. Retorna iso (válida), invalida (texto que parecia data) ou nada. */
export function lerData(s: string): { iso?: string; invalida?: string; trecho?: string } {
  let m = s.match(RE_DATA_ISO);
  if (m) { const iso = isoValida(+m[1]!, +m[2]!, +m[3]!); return iso ? { iso, trecho: m[0] } : { invalida: m[0], trecho: m[0] }; }
  m = s.match(RE_DATA_BR);
  if (m) { const iso = isoValida(+m[3]!, +m[2]!, +m[1]!); return iso ? { iso, trecho: m[0] } : { invalida: m[0], trecho: m[0] }; }
  m = s.match(RE_MES_ANO);
  if (m) return { invalida: m[0], trecho: m[0] }; // só mês/ano: dia não é inventado
  return {};
}

const CABECALHOS: Record<string, keyof LinhaImport> = {
  produto: "nome", nome: "nome", descricao: "nome", "descrição": "nome", item: "nome",
  marca: "marca", fabricante: "marca",
  ean: "ean", "código": "ean", codigo: "ean", "cod barras": "ean", "código de barras": "ean", "codigo de barras": "ean", gtin: "ean",
  validade: "validade", vencimento: "validade", venc: "validade", val: "validade", "data de validade": "validade",
  quantidade: "quantidade", qtd: "quantidade", qtde: "quantidade", quant: "quantidade", qt: "quantidade",
  lote: "codigo_lote", "nº lote": "codigo_lote", "numero do lote": "codigo_lote",
};

const norm = (s: string) => s.trim().toLowerCase().replace(/[:.]+$/, "");

function separar(linha: string): string[] | null {
  for (const sep of ["\t", ";", "|"]) if (linha.includes(sep)) return linha.split(sep).map((c) => c.trim());
  if ((linha.match(/,/g) ?? []).length >= 2 && !/\d,\d/.test(linha)) return linha.split(",").map((c) => c.trim());
  return null;
}

function numero(s: string): string {
  const v = s.replace(/\s/g, "").replace(",", ".");
  return /^\d+(\.\d+)?$/.test(v) && Number(v) > 0 ? String(Number(v)) : "";
}

function vazia(original: string): LinhaImport {
  return { id: novoId(), original, nome: "", marca: "", ean: "", validade: "", quantidade: "", codigo_lote: "", setor_id: "", categoria: "", unidade_medida: "" };
}

/** Linha em texto livre: extrai cada informação somente quando ela aparece. */
function lerLivre(original: string, marcas: string[]): LinhaImport & { dataInvalida?: string } {
  const r: LinhaImport & { dataInvalida?: string } = vazia(original);
  let s = ` ${original} `;
  const tirar = (t: string) => { s = s.replace(t, " "); };

  const mLote = s.match(/\b(?:lote|lt)\s*[:#nº°.-]*\s*([A-Za-z0-9][A-Za-z0-9-]*)/i);
  if (mLote) { r.codigo_lote = mLote[1]!; tirar(mLote[0]); }

  const mVal = s.match(/\b(?:val(?:idade)?|venc(?:imento)?|vence(?:\s+em)?)\s*[:.-]?\s*/i);
  const d = lerData(mVal ? s.slice(s.indexOf(mVal[0])) : s);
  if (d.trecho) { tirar(d.trecho); if (d.iso) r.validade = d.iso; else if (d.invalida) r.dataInvalida = d.invalida; }
  if (mVal) tirar(mVal[0]);

  const mEan = s.match(/\b(?:ean|c[óo]d(?:igo)?(?:\s+de\s+barras)?|gtin)?\s*[:.-]?\s*(\d{8,14})\b/i);
  if (mEan) { r.ean = mEan[1]!; tirar(mEan[0]); }

  const mQtd =
    s.match(/\b(?:qtd[e]?|quant(?:idade)?|qt)\s*[:.-]?\s*(\d+(?:[.,]\d+)?)/i) ??
    s.match(/\b(\d+(?:[.,]\d+)?)\s*(?:un|und|unid|unidades?|cx|caixas?|pct|pacotes?|fd|fardos?)\b\.?/i) ??
    s.match(/(?:^|\s)x\s*(\d+)\b/i) ?? s.match(/\b(\d+)\s*x(?:\s|$)/i);
  if (mQtd) { r.quantidade = numero(mQtd[1]!); tirar(mQtd[0]); }

  const mMarca = s.match(/\bmarca\s*[:.-]?\s*([^\s,;-][^,;-]*)/i);
  if (mMarca) { r.marca = mMarca[1]!.trim(); tirar(mMarca[0]); }

  let desc = s.replace(/\s+[-–—:]+\s+/g, " ").replace(/[\s,;|]+/g, " ").replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, "").trim();
  if (!r.marca) {
    const achada = marcas
      .filter((m) => m.length >= 2)
      .sort((a, b) => b.length - a.length)
      .find((m) => new RegExp(`(^|\\s)${m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`, "i").test(desc));
    if (achada) {
      r.marca = achada;
      desc = desc.replace(new RegExp(achada.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " ").replace(/\s+/g, " ").trim();
    }
  }
  r.nome = desc;
  return r;
}

export interface ResultadoLeitura { linhas: (LinhaImport & { dataInvalida?: string })[]; ignoradas: number }

/** Transforma qualquer texto colado em linhas. Nada é inventado: o que não aparece fica vazio. */
export function lerTexto(texto: string, existentes: ProdutoExistente[] = []): ResultadoLeitura {
  const marcas = [...new Set(existentes.map((p) => p.marca).filter(Boolean))];
  const brutas = texto.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•▪·]|\d{1,3}[).]\s)\s*/, "").trim()).filter(Boolean);
  let colunas: (keyof LinhaImport | null)[] | null = null;
  const linhas: ResultadoLeitura["linhas"] = [];
  let ignoradas = 0;
  for (const original of brutas) {
    const partes = separar(original);
    if (partes && !colunas && partes.filter((p) => CABECALHOS[norm(p)]).length >= 2) {
      colunas = partes.map((p) => CABECALHOS[norm(p)] ?? null);
      continue;
    }
    if (!/[A-Za-zÀ-ú]/.test(original) && !/\d{8,14}/.test(original)) { ignoradas++; continue; }
    if (partes && colunas) {
      const r: LinhaImport & { dataInvalida?: string } = vazia(original);
      colunas.forEach((c, i) => {
        const v = partes[i] ?? "";
        if (!c || !v) return;
        if (c === "validade") { const d = lerData(v); if (d.iso) r.validade = d.iso; else r.dataInvalida = v; }
        else if (c === "quantidade") r.quantidade = numero(v);
        else if (c === "ean") r.ean = v.replace(/\D/g, "");
        else (r[c] as string) = v;
      });
      linhas.push(r);
    } else {
      linhas.push(lerLivre(partes ? partes.join(" ") : original, marcas));
    }
  }
  // Completa nome/marca SOMENTE a partir do cadastro real da loja (mesmo EAN).
  const porEan = new Map(existentes.map((p) => [p.ean, p]));
  for (const l of linhas) {
    const p = porEan.get(l.ean);
    if (p) { if (!l.nome) l.nome = p.nome; if (!l.marca) l.marca = p.marca; }
  }
  return { linhas, ignoradas };
}

export interface Analise { avisos: Aviso[]; existente: boolean; pronto: boolean; dias: number | null }

/** Conferência de cada linha considerando toda a lista. */
export function analisar(linhas: (LinhaImport & { dataInvalida?: string })[], existentes: ProdutoExistente[], hoje = hojeSP()): Map<string, Analise> {
  const eans = new Set(existentes.map((p) => p.ean));
  const chave = (l: LinhaImport) => `${l.ean || l.nome.toLowerCase()}|${l.validade}`;
  const contChave = new Map<string, number>();
  const validadesPorProduto = new Map<string, Set<string>>();
  for (const l of linhas) {
    contChave.set(chave(l), (contChave.get(chave(l)) ?? 0) + 1);
    const k = l.ean || l.nome.toLowerCase();
    if (l.validade) validadesPorProduto.set(k, (validadesPorProduto.get(k) ?? new Set()).add(l.validade));
  }
  const res = new Map<string, Analise>();
  for (const l of linhas) {
    const a: Aviso[] = [];
    const existente = eans.has(l.ean);
    if (!l.ean) a.push({ g: "erro", t: "Sem código de barras" });
    else if (!eanValido(l.ean)) a.push({ g: "erro", t: "Código de barras inválido" });
    if (!existente) {
      if (!l.nome) a.push({ g: "erro", t: "Sem nome" });
      if (!l.marca) a.push({ g: "erro", t: "Sem marca" });
      if (!l.setor_id) a.push({ g: "erro", t: "Sem setor" });
      if (!l.categoria) a.push({ g: "erro", t: "Sem categoria" });
      if (!l.unidade_medida) a.push({ g: "erro", t: "Sem unidade" });
    }
    if (l.dataInvalida && !l.validade) a.push({ g: "erro", t: `Data inválida ou incompleta: ${l.dataInvalida}` });
    else if (!l.validade) a.push({ g: "erro", t: "Sem validade" });
    if (!l.quantidade || !(Number(l.quantidade) > 0)) a.push({ g: "erro", t: "Sem quantidade" });
    let dias: number | null = null;
    if (l.validade) {
      dias = diasAte(l.validade, hoje);
      if (dias < 0) a.push({ g: "aviso", t: `Vencido há ${-dias} dia(s)` });
      else if (dias === 0) a.push({ g: "aviso", t: "Vence hoje" });
    }
    if ((contChave.get(chave(l)) ?? 0) > 1) a.push({ g: "aviso", t: "Duplicado na lista (quantidades serão somadas)" });
    const vs = validadesPorProduto.get(l.ean || l.nome.toLowerCase());
    if (vs && vs.size > 1) a.push({ g: "info", t: `${vs.size} validades diferentes (lotes separados)` });
    if (existente) a.push({ g: "info", t: "Já cadastrado: entra só o lote" });
    res.set(l.id, { avisos: a, existente, pronto: !a.some((x) => x.g === "erro"), dias });
  }
  return res;
}
