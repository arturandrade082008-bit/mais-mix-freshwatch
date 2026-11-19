import type { VLote, VProduto } from "./tipos";
import { formatarData, formatarQtd, hojeSP } from "./validade";
import type { Coluna } from "./exportar";

export function normalizarEAN(codigo: string): string {
  return codigo.replace(/\D/g, "");
}

export function dataValida(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const d = new Date(`${data}T12:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === data;
}

export function filtrarProdutos(produtos: VProduto[], filtros: { busca: string; setor: string; funcionario: string; inicio: string; fim: string }) {
  const b = filtros.busca.trim().toLocaleLowerCase("pt-BR");
  return produtos.filter((p) => {
    const dia = hojeSP(new Date(p.created_at));
    return (!b || `${p.nome} ${p.marca} ${p.ean} ${p.categoria}`.toLocaleLowerCase("pt-BR").includes(b))
      && (filtros.setor === "todos" || p.setor_id === filtros.setor)
      && (filtros.funcionario === "todos" || p.created_by === filtros.funcionario)
      && (!filtros.inicio || dia >= filtros.inicio)
      && (!filtros.fim || dia <= filtros.fim);
  });
}

export function resumoLotes(lotes: VLote[]) {
  const ativos = lotes.filter((l) => Number(l.quantidade) > 0);
  return {
    quantidade: ativos.reduce((soma, l) => soma + Number(l.quantidade), 0),
    total: lotes.length,
    ativos: ativos.length,
    primeiro: [...ativos].sort((a, b) => a.data_validade.localeCompare(b.data_validade) || a.created_at.localeCompare(b.created_at))[0] ?? null,
  };
}

export function identificarLote(lote: Pick<VLote, "id" | "codigo_lote">) {
  return lote.codigo_lote || `L-${lote.id.slice(0, 8).toUpperCase()}`;
}

export const colunasLotes: Coluna<VLote>[] = [
  { titulo: "Produto", valor: (l) => l.produto_nome },
  { titulo: "Marca", valor: (l) => l.marca },
  { titulo: "EAN", valor: (l) => l.ean },
  { titulo: "Lote", valor: identificarLote },
  { titulo: "Quantidade", valor: (l) => formatarQtd(l.quantidade, l.unidade_medida) },
  { titulo: "Validade", valor: (l) => formatarData(l.data_validade) },
  { titulo: "Setor", valor: (l) => l.setor_nome },
  { titulo: "Funcionário", valor: (l) => l.criado_por_nome },
];