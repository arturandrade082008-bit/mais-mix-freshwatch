import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Info, Loader2, Sparkles, Store, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { NIVEL_LABEL } from "@/lib/previsao";
import { IndicadorConfiabilidade, NIVEL_COR } from "@/components/app/Confiabilidade";
import { Button } from "@/components/ui/button";
import { Kpi, PageHeader, Painel } from "@/components/app/ui";
import { SemPermissao } from "@/components/app/AppShell";
import { erroMsg, meQuery } from "@/lib/dados";
import { dadosPrevisao, recomendacoesPerdas, type RecomendacoesIA } from "@/lib/ia.functions";
import { formatarData } from "@/lib/validade";
import { paginaHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/previsao")({
  head: () => paginaHead("Previsão de Perdas IA", "Perdas confirmadas, estimativas e recomendações para evitar prejuízos."),
  component: Pagina,
});

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const num = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const mesLabel = (m: string) => { const [a, mm] = m.split("-"); return `${mm}/${a?.slice(2)}`; };
const PRIO: Record<string, string> = { alta: "bg-st-vermelho text-st-on-dark", media: "bg-st-amarelo text-st-on-light", baixa: "bg-st-verde text-st-on-dark" };

function Pagina() {
  const { data: me } = useQuery(meQuery);
  const buscar = useServerFn(dadosPrevisao);
  const recomendar = useServerFn(recomendacoesPerdas);
  const { data, isLoading, error } = useQuery({ queryKey: ["previsao"], enabled: !!me?.isGestor, queryFn: () => buscar() });
  const [rec, setRec] = useState<(RecomendacoesIA & { geradoEm: string }) | null>(null);
  const [gerando, setGerando] = useState(false);

  if (!me) return null;
  if (!me.isGestor) return <SemPermissao />;
  if (isLoading) return <div className="py-20 flex justify-center"><Loader2 className="animate-spin text-primary" /></div>;
  if (error || !data) return <Painel><p className="text-center py-8 text-muted-foreground">{erroMsg(error)}</p></Painel>;
  const p = data.previsao;

  async function gerar() {
    setGerando(true);
    try { setRec(await recomendar()); } catch (e) { toast.error(erroMsg(e)); } finally { setGerando(false); }
  }

  const tend = p.tendencia.direcao;
  const TendIcon = tend === "aumento" ? TrendingUp : tend === "reducao" ? TrendingDown : Minus;

  return (
    <>
      <PageHeader titulo="Previsão de Perdas IA" descricao="Baseada somente nos registros reais de perdas e lotes do sistema." />

      <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary-soft px-3 py-1 text-sm font-semibold text-primary">
        <Store className="size-4" /> {data.loja.nome}
        {data.loja.consolidado && <span className="font-normal text-muted-foreground">— soma das quatro unidades, sem completar o histórico de uma loja com outra</span>}
      </p>

      <IndicadorConfiabilidade c={p.confiabilidade} />

      <h2 className="font-display text-xl font-bold text-primary mt-6 mb-1">Exposição real</h2>
      <p className="text-sm text-muted-foreground mb-3">O que está no estoque agora. Produtos perto de vencer <b>não são perdas</b> — ainda dá tempo de agir.</p>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-6">
        <Kpi titulo="Produtos em estoque" valor={p.exposicao.produtos_em_estoque} detalhe={`${p.exposicao.lotes_em_estoque} lote(s)`} />
        <Kpi titulo="Próximos do vencimento" valor={p.exposicao.lotes_proximos} tom="alerta" detalhe="lotes em até 30 dias" />
        <Kpi titulo="Unidades em risco" valor={num(p.exposicao.unidades_risco)} tom="alerta" detalhe="até 30 dias + vencidos" />
        <Kpi titulo="Valor em risco" valor={brl(p.exposicao.valor_risco)} tom="alerta" detalhe={p.produtosSemCusto ? `${p.produtosSemCusto} produto(s) sem custo` : "produtos com custo"} />
        <Kpi titulo="Atenção imediata" valor={p.exposicao.atencao_imediata} tom="vencido" detalhe="vencem em até 7 dias" />
        <Kpi titulo="Vencidos ainda no estoque" valor={p.vencidosEmEstoque.lotes} tom="vencido" detalhe={`${num(p.vencidosEmEstoque.quantidade)} un. — registre a baixa`} />
      </div>
      {p.produtosSemCusto > 0 && (
        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><Info className="size-4" /> Cadastre o custo unitário desses produtos para ver o valor em R$.</p>
      )}

      <h2 className="font-display text-xl font-bold text-primary mt-6 mb-2">Previsão de perdas — histórico confirmado</h2>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Kpi titulo="Registros de perda" valor={p.totais.registros} />
        <Kpi titulo="Quantidade perdida" valor={num(p.totais.quantidade)} tom="vencido" />
        <Kpi titulo="Prejuízo registrado" valor={brl(p.totais.valor)} tom="vencido" detalhe="produtos com custo" />
        <Kpi titulo="Tendência (30 dias)" valor={<span className="flex items-center gap-1"><TendIcon className="size-6" />{tend === "sem_dados" ? "Sem dados" : tend === "aumento" ? "Aumento" : tend === "reducao" ? "Redução" : "Estável"}</span>} tom={tend === "aumento" ? "alerta" : tend === "reducao" ? "verde" : "neutro"} detalhe={`${num(p.tendencia.atual)} un. agora × ${num(p.tendencia.anterior)} antes`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Painel titulo="Prejuízo por mês">
          <div className="h-64"><ResponsiveContainer><BarChart data={p.mensal.map((m) => ({ ...m, mes: mesLabel(m.mes) }))}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="mes" /><YAxis yAxisId="v" /><YAxis yAxisId="q" orientation="right" />
            <Tooltip formatter={(v: number, n: string) => (n === "Valor (R$)" ? brl(v) : num(v))} /><Legend />
            <Bar yAxisId="v" dataKey="valor" name="Valor (R$)" fill="var(--st-vencido)" radius={[4, 4, 0, 0]} />
            <Bar yAxisId="q" dataKey="quantidade" name="Quantidade" fill="var(--primary)" radius={[4, 4, 0, 0]} />
          </BarChart></ResponsiveContainer></div>
        </Painel>
        <Painel titulo="Comparação entre períodos">
          <div className="h-64"><ResponsiveContainer><BarChart data={[{ periodo: "30 dias anteriores", quantidade: p.tendencia.anterior }, { periodo: "Últimos 30 dias", quantidade: p.tendencia.atual }]}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="periodo" /><YAxis /><Tooltip formatter={(v: number) => num(v)} />
            <Bar dataKey="quantidade" name="Quantidade perdida" fill="var(--alerta)" radius={[4, 4, 0, 0]} />
          </BarChart></ResponsiveContainer></div>
        </Painel>
        <Painel titulo="Perdas por setor">
          {p.porSetor.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center">Nenhuma perda registrada.</p> : (
            <div className="h-64"><ResponsiveContainer><BarChart data={p.porSetor} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} /><XAxis type="number" /><YAxis type="category" dataKey="nome" width={110} /><Tooltip formatter={(v: number) => num(v)} />
              <Bar dataKey="quantidade" name="Quantidade" fill="var(--primary)" radius={[0, 4, 4, 0]} />
            </BarChart></ResponsiveContainer></div>)}
        </Painel>
        <Painel titulo="Produtos que mais geram prejuízo">
          {p.porProduto.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center">Nenhuma perda registrada.</p> : (
            <table className="w-full text-sm"><thead><tr className="text-left text-muted-foreground"><th className="py-1">Produto</th><th>Ocorr.</th><th>Qtd.</th><th className="text-right">Valor</th></tr></thead>
              <tbody>{p.porProduto.map((r) => <tr key={r.nome} className="border-t"><td className="py-1.5 font-medium">{r.nome}</td><td>{r.ocorrencias}</td><td>{num(r.quantidade)}</td><td className="text-right">{r.valor ? brl(r.valor) : "—"}</td></tr>)}</tbody></table>)}
        </Painel>
      </div>

      <h2 className="font-display text-xl font-bold text-primary mt-6 mb-1 flex items-center gap-2"><Sparkles className="size-5" /> Estimativa de perdas futuras <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${NIVEL_COR[p.confiabilidade.nivel]}`}>{NIVEL_LABEL[p.confiabilidade.nivel]}</span></h2>
      <p className="text-sm text-muted-foreground mb-3">
        <b>Exposição</b> = o que está em estoque e vence no período (dado real). <b>Estimativa</b> = exposição × taxa histórica de perda
        {p.taxa != null ? ` (${num(p.taxa * 100)}% do que venceu nos últimos 90 dias virou perda)` : " – disponível a partir do nível experimental"}.
        {p.confiabilidade.nivel === 2 && <span className="font-semibold"> Resultado experimental: use como indicação, não como certeza.</span>}
        {" "}Período analisado: perdas de todo o histórico, taxa dos últimos 90 dias.
        {p.vencidosEmEstoque.lotes > 0 && <span className="text-alerta font-semibold"> Atenção: {p.vencidosEmEstoque.lotes} lote(s) já vencido(s) ainda em estoque ({num(p.vencidosEmEstoque.quantidade)} un.).</span>}
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {p.previsoes.map((x) => (
          <div key={x.dias} className="rounded-xl border-2 border-dashed border-primary/40 bg-card p-4">
            <p className="font-display text-lg font-bold">Próximos {x.dias} dias</p>
            <p className="text-sm text-muted-foreground">{x.lotes} lote(s) vencendo</p>
            <p className="mt-2 text-sm">Exposição: <b>{num(x.exposicao_qtd)} un.</b>{x.exposicao_valor ? ` · ${brl(x.exposicao_valor)}` : ""}</p>
            <p className="text-sm">Estimativa de perda: <b>{x.estimativa_qtd == null ? "não confiável" : `${num(x.estimativa_qtd)} un.${x.estimativa_valor ? ` · ${brl(x.estimativa_valor)}` : ""}`}</b></p>
          </div>
        ))}
      </div>
      <Painel titulo="Previsão de perdas futuras" className="mt-4">
        <div className="h-64"><ResponsiveContainer><BarChart data={p.previsoes.map((x) => ({ periodo: `${x.dias} dias`, exposicao: x.exposicao_qtd, estimativa: x.estimativa_qtd ?? 0 }))}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="periodo" /><YAxis /><Tooltip formatter={(v: number) => num(v)} /><Legend />
          <Bar dataKey="exposicao" name="Exposição (real)" fill="var(--st-amarelo)" radius={[4, 4, 0, 0]} />
          <Bar dataKey="estimativa" name="Estimativa (IA/histórico)" fill="var(--st-laranja)" radius={[4, 4, 0, 0]} />
        </BarChart></ResponsiveContainer></div>
      </Painel>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Painel titulo="Maior probabilidade de prejuízo">
          {p.risco.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center">Nenhum lote vence nos próximos 30 dias.</p> : (
            <table className="w-full text-sm"><thead><tr className="text-left text-muted-foreground"><th className="py-1">Produto</th><th>Validade</th><th>Qtd.</th><th>Perdas antes</th></tr></thead>
              <tbody>{p.risco.map((r, i) => <tr key={i} className="border-t"><td className="py-1.5"><b>{r.produto_nome}</b><span className="block text-xs text-muted-foreground">{r.setor_nome}</span></td><td>{formatarData(r.data_validade)}<span className="block text-xs text-muted-foreground">{r.dias_restantes < 0 ? "vencido" : `${r.dias_restantes} dia(s)`}</span></td><td>{num(r.quantidade)}</td><td>{r.historico_perdas}</td></tr>)}</tbody></table>)}
        </Painel>
        <Painel titulo="Setores que precisam de atenção">
          {data.conferencias.length === 0 && p.porSetor.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center">Sem dados de perdas ou conferências ainda.</p> : (
            <ul className="space-y-2 text-sm">
              {p.porSetor.slice(0, 5).map((s) => <li key={s.nome} className="rounded-lg border p-2.5"><b>{s.nome}</b>: {s.ocorrencias} perda(s), {num(s.quantidade)} un.{s.valor ? ` · ${brl(s.valor)}` : ""}</li>)}
              {data.conferencias.filter((c) => c.atencao_alta || c.correcoes).map((c) => <li key={c.setor} className="rounded-lg border border-alerta/40 p-2.5"><b>{c.setor}</b>: {c.atencao_alta} alerta(s) alto(s) da IA e {c.correcoes} correção(ões) nas conferências (60 dias)</li>)}
            </ul>)}
        </Painel>
      </div>

      <Painel titulo="Recomendações da IA" className="mt-4" acoes={<Button onClick={gerar} disabled={gerando}>{gerando ? <Loader2 className="animate-spin" /> : <Sparkles />} {rec ? "Gerar novamente" : "Gerar recomendações"}</Button>}>
        {!rec ? <p className="text-sm text-muted-foreground">A IA analisa os dados acima (perdas, lotes e conferências) e sugere ações. Ela não inventa dados.</p> : (
          <div className="space-y-3">
            <p className="text-sm">{rec.analise}</p>
            <ul className="space-y-2">{rec.recomendacoes.map((r, i) => (
              <li key={i} className="rounded-lg border p-3 text-sm"><span className={`mr-2 rounded-full px-2 py-0.5 text-xs font-bold ${PRIO[r.prioridade]}`}>{r.prioridade}</span><b>{r.acao}</b><p className="text-muted-foreground mt-1">{r.motivo}</p></li>
            ))}</ul>
            <p className="text-xs text-muted-foreground">Estimativa gerada por IA em {new Date(rec.geradoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}. Confira antes de agir.</p>
          </div>
        )}
      </Painel>
    </>
  );
}
