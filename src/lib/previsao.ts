/** Cálculos da Previsão de Perdas – usam apenas dados reais do sistema. */

export interface PerdaReg {
  data: string; // AAAA-MM-DD
  quantidade: number;
  motivo: string;
  produto_id: string | null;
  produto_nome: string;
  setor_nome: string | null;
}
export interface LoteReg {
  produto_id: string;
  produto_nome: string;
  setor_nome: string;
  quantidade: number;
  quantidade_inicial: number;
  dias_restantes: number;
  data_validade: string;
}

export const MOTIVOS_VENCIMENTO = ["vencido", "proximo_retirado"];
export const MIN_REGISTROS = 5;
export const MIN_MESES = 2;

const r2 = (n: number) => Math.round(n * 100) / 100;

function addDias(iso: string, d: number) {
  const t = new Date(iso + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() + d);
  return t.toISOString().slice(0, 10);
}

export function valorPerda(qtd: number, custo: number | null | undefined): number | null {
  return custo == null ? null : r2(qtd * custo);
}

export function calcularPrevisao(perdas: PerdaReg[], lotes: LoteReg[], custos: Record<string, number | null>, hoje: string) {
  const custoDe = (id: string | null) => (id ? custos[id] ?? null : null);

  // Histórico mensal (últimos 6 meses)
  const meses: string[] = [];
  const base = new Date(hoje.slice(0, 7) + "-15T12:00:00Z");
  for (let i = 5; i >= 0; i--) {
    const d = new Date(base);
    d.setUTCMonth(d.getUTCMonth() - i);
    meses.push(d.toISOString().slice(0, 7));
  }
  const mensal = meses.map((m) => {
    const doMes = perdas.filter((p) => p.data.startsWith(m));
    return {
      mes: m,
      quantidade: r2(doMes.reduce((s, p) => s + p.quantidade, 0)),
      valor: r2(doMes.reduce((s, p) => s + (valorPerda(p.quantidade, custoDe(p.produto_id)) ?? 0), 0)),
      registros: doMes.length,
    };
  });

  const agrupar = (chave: (p: PerdaReg) => string) => {
    const m = new Map<string, { nome: string; quantidade: number; valor: number; ocorrencias: number }>();
    for (const p of perdas) {
      const k = chave(p);
      const a = m.get(k) ?? { nome: k, quantidade: 0, valor: 0, ocorrencias: 0 };
      a.quantidade = r2(a.quantidade + p.quantidade);
      a.valor = r2(a.valor + (valorPerda(p.quantidade, custoDe(p.produto_id)) ?? 0));
      a.ocorrencias++;
      m.set(k, a);
    }
    return [...m.values()].sort((a, b) => b.valor - a.valor || b.quantidade - a.quantidade);
  };
  const porSetor = agrupar((p) => p.setor_nome || "Sem setor");
  const porProduto = agrupar((p) => p.produto_nome || "Produto removido");

  // Taxa histórica: quanto do que venceu (últimos 90 dias) virou perda registrada
  const inicio90 = addDias(hoje, -90);
  const perdidoVenc = perdas
    .filter((p) => MOTIVOS_VENCIMENTO.includes(p.motivo) && p.data >= inicio90)
    .reduce((s, p) => s + p.quantidade, 0);
  const expostoPassado = lotes
    .filter((l) => l.dias_restantes < 0 && l.dias_restantes >= -90)
    .reduce((s, l) => s + (l.quantidade_inicial || l.quantidade), 0);
  const taxa = expostoPassado > 0 ? Math.min(1, perdidoVenc / expostoPassado) : null;

  const ocorrPorProduto = new Map<string, number>();
  for (const p of perdas) if (p.produto_id) ocorrPorProduto.set(p.produto_id, (ocorrPorProduto.get(p.produto_id) ?? 0) + 1);

  const ativos = lotes.filter((l) => l.quantidade > 0);
  const semCusto = new Set<string>();
  const previsoes = [7, 15, 30].map((n) => {
    const janela = ativos.filter((l) => l.dias_restantes >= 0 && l.dias_restantes <= n);
    const qtd = janela.reduce((s, l) => s + l.quantidade, 0);
    let valor = 0;
    for (const l of janela) {
      const c = custoDe(l.produto_id);
      if (c == null) semCusto.add(l.produto_id);
      else valor += l.quantidade * c;
    }
    return {
      dias: n,
      lotes: janela.length,
      exposicao_qtd: r2(qtd),
      exposicao_valor: r2(valor),
      estimativa_qtd: taxa == null ? null : r2(qtd * taxa),
      estimativa_valor: taxa == null ? null : r2(valor * taxa),
    };
  });

  const vencidosEmEstoque = ativos.filter((l) => l.dias_restantes < 0);

  const risco = ativos
    .filter((l) => l.dias_restantes <= 30)
    .map((l) => {
      const hist = ocorrPorProduto.get(l.produto_id) ?? 0;
      const c = custoDe(l.produto_id);
      const urg = l.dias_restantes < 0 ? 2 : 1 + (30 - l.dias_restantes) / 30;
      return {
        produto_id: l.produto_id,
        produto_nome: l.produto_nome,
        setor_nome: l.setor_nome,
        data_validade: l.data_validade,
        dias_restantes: l.dias_restantes,
        quantidade: l.quantidade,
        valor: valorPerda(l.quantidade, c),
        historico_perdas: hist,
        pontuacao: r2(urg * (1 + hist) * (c != null ? l.quantidade * c : l.quantidade)),
      };
    })
    .sort((a, b) => b.pontuacao - a.pontuacao)
    .slice(0, 10);

  // Tendência: últimos 30 dias x 30 anteriores
  const ini30 = addDias(hoje, -30), ini60 = addDias(hoje, -60);
  const q = (de: string, ate: string) => perdas.filter((p) => p.data > de && p.data <= ate).reduce((s, p) => s + p.quantidade, 0);
  const atual = r2(q(ini30, hoje)), anterior = r2(q(ini60, ini30));
  let tendencia: "aumento" | "reducao" | "estavel" | "sem_dados" = "sem_dados";
  if (atual + anterior > 0 && anterior > 0) {
    const v = (atual - anterior) / anterior;
    tendencia = v > 0.1 ? "aumento" : v < -0.1 ? "reducao" : "estavel";
  }

  const mesesComDados = new Set(perdas.map((p) => p.data.slice(0, 7))).size;
  const motivos: string[] = [];
  if (perdas.length < MIN_REGISTROS) motivos.push(`há ${perdas.length} perda(s) registrada(s); são necessárias pelo menos ${MIN_REGISTROS}`);
  if (mesesComDados < MIN_MESES) motivos.push(`há histórico em ${mesesComDados} mês(es); são necessários pelo menos ${MIN_MESES}`);
  if (taxa == null) motivos.push("ainda não há lotes vencidos nos últimos 90 dias para medir a taxa de perda");

  return {
    mensal,
    porSetor,
    porProduto: porProduto.slice(0, 10),
    taxa: taxa == null ? null : r2(taxa),
    previsoes,
    vencidosEmEstoque: { lotes: vencidosEmEstoque.length, quantidade: r2(vencidosEmEstoque.reduce((s, l) => s + l.quantidade, 0)) },
    risco,
    tendencia: { atual, anterior, direcao: tendencia },
    confiavel: motivos.length === 0,
    motivosBaixaConfianca: motivos,
    produtosSemCusto: semCusto.size,
    totais: {
      registros: perdas.length,
      quantidade: r2(perdas.reduce((s, p) => s + p.quantidade, 0)),
      valor: r2(perdas.reduce((s, p) => s + (valorPerda(p.quantidade, custoDe(p.produto_id)) ?? 0), 0)),
    },
  };
}
export type Previsao = ReturnType<typeof calcularPrevisao>;
