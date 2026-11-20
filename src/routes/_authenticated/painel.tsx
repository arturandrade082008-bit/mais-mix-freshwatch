import { paginaHead } from "@/lib/seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AlertTriangle, Boxes, CalendarClock, CheckCircle2, Clock, Layers, Package, ShieldAlert, Timer } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { dashboardQuery, lotesAtivosQuery, meQuery, setoresQuery } from "@/lib/dados";
import { formatarData, formatarQtd } from "@/lib/validade";
import { AutomacaoAlertas } from "@/components/app/AutomacaoAlertas";
import { Kpi, PageHeader, Painel, StatusValidade, Vazio } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/painel")({
  head: () => paginaHead("Painel", "Resumo geral das validades do supermercado."),
  component: Painel_,
});

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const mesCurto = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;

function Painel_() {
  const { data: me } = useQuery(meQuery);
  const { data: setores = [] } = useQuery(setoresQuery);
  const [setor, setSetor] = useState<string>("todos");
  const [iniciado, setIniciado] = useState(false);
  useEffect(() => {
    if (me && !iniciado) {
      if (!me.isGestor && me.setor_id) setSetor(me.setor_id);
      setIniciado(true);
    }
  }, [me, iniciado]);

  const { data: d, isLoading } = useQuery({ ...dashboardQuery(setor === "todos" ? null : setor), refetchInterval: 60_000 });
  const { data: lotes = [] } = useQuery(lotesAtivosQuery);
  const urgentes = lotes
    .filter((l) => l.dias_restantes <= 7 && (setor === "todos" || l.setor_id === setor))
    .slice(0, 10);

  const faixas = d
    ? [
        { nome: "Vencidos", valor: d.faixas.vencido, cor: "var(--st-vencido)" },
        { nome: "Até 7 dias", valor: d.faixas.ate7, cor: "var(--st-vermelho)" },
        { nome: "8–15 dias", valor: d.faixas.ate15, cor: "var(--st-laranja)" },
        { nome: "16–30 dias", valor: d.faixas.ate30, cor: "var(--st-amarelo)" },
        { nome: "+30 dias", valor: d.faixas.mais30, cor: "var(--st-verde)" },
      ]
    : [];

  return (
    <>
      <PageHeader
        titulo={`Olá, ${me?.nome.split(" ")[0] ?? ""}`}
        descricao="Resumo da situação das validades, atualizado automaticamente."
        acoes={
          <Select value={setor} onValueChange={setSetor}>
            <SelectTrigger className="w-56 bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os setores</SelectItem>
              {setores.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />
      {me?.isGestor && <div className="mb-5"><AutomacaoAlertas isAdmin={!!me.isAdmin} /></div>}
      {isLoading || !d ? (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">{Array.from({ length: 10 }).map((_, i) => <div key={i} className="h-28 rounded-xl bg-muted animate-pulse" />)}</div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
            <Kpi titulo="Produtos cadastrados" valor={d.total_produtos} icone={<Package />} />
            <Kpi titulo="Lotes cadastrados" valor={d.total_lotes} icone={<Layers />} detalhe={`${d.lotes_ativos} com estoque`} />
            <Kpi titulo="Próximos do vencimento" valor={d.proximos} icone={<CalendarClock />} tom="laranja" detalhe="Até 30 dias" />
            <Kpi titulo="Vencidos" valor={d.vencidos} icone={<AlertTriangle />} tom="vencido" detalhe="Com estoque" />
            <Kpi titulo="Unidades em risco" valor={formatarQtd(d.unidades_risco)} icone={<Boxes />} tom="alerta" detalhe="Vencidos + até 30 dias" />
            <Kpi titulo="Vencem em 7 dias" valor={d.em_7} icone={<Timer />} tom="alerta" />
            <Kpi titulo="Vencem em 15 dias" valor={d.em_15} icone={<Clock />} tom="laranja" />
            <Kpi titulo="Vencem em 30 dias" valor={d.em_30} icone={<ShieldAlert />} tom="amarelo" />
            <Kpi titulo="Receberam providências" valor={d.com_providencia} icone={<CheckCircle2 />} tom="verde" detalhe="Lotes" />
            <Link to="/vencidos" className="rounded-xl border-2 border-dashed border-destructive/40 bg-alerta-soft p-4 flex flex-col justify-center hover:bg-alerta-soft/70 transition-colors">
              <span className="font-display text-lg font-bold text-destructive">Ver vencidos</span>
              <span className="text-sm text-muted-foreground">Registrar o que foi feito</span>
            </Link>
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
            <Painel titulo="Alertas urgentes (até 7 dias e vencidos)" acoes={<Button asChild size="sm" variant="link"><Link to="/proximos">Ver todos</Link></Button>}>
              {urgentes.length === 0 ? (
                <Vazio texto="Nenhum lote crítico no momento. 👏" />
              ) : (
                <ul className="divide-y">
                  {urgentes.map((l) => (
                    <li key={l.id} className="flex items-center gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <Link to="/produtos/$id" params={{ id: l.produto_id }} className="font-semibold text-foreground hover:text-primary truncate block">{l.produto_nome}</Link>
                        <p className="text-xs text-muted-foreground truncate">{l.setor_nome} · {formatarQtd(l.quantidade, l.unidade_medida)} · validade {formatarData(l.data_validade)}</p>
                      </div>
                      <StatusValidade dias={l.dias_restantes} />
                    </li>
                  ))}
                </ul>
              )}
            </Painel>
            <Painel titulo="Lotes por faixa de vencimento">
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={faixas}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="nome" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v) => [v, "Lotes"]} />
                    <Bar dataKey="valor" radius={[6, 6, 0, 0]}>
                      {faixas.map((f) => <Cell key={f.nome} fill={f.cor} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Painel>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Painel titulo="Produtos por setor">
              <div className="h-72">
                <ResponsiveContainer>
                  <BarChart data={d.por_setor} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                    <YAxis type="category" dataKey="setor" width={110} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="produtos" name="Produtos" fill="var(--chart-1)" radius={[0, 6, 6, 0]} />
                    <Bar dataKey="lotes" name="Lotes com estoque" fill="var(--chart-5)" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Painel>
            <Painel titulo="Histórico de vencimentos (lotes por mês de validade)">
              <div className="h-72">
                <ResponsiveContainer>
                  <LineChart data={d.historico.map((h) => ({ ...h, mes: mesCurto(h.mes) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="lotes" name="Lotes" stroke="var(--chart-1)" strokeWidth={3} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Painel>
            <Painel titulo="Produtos vencidos por mês" className="lg:col-span-2">
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={d.vencidos_mes.map((h) => ({ ...h, mes: mesCurto(h.mes) }))}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="lotes" name="Lotes vencidos" fill="var(--st-vencido)" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="perdas" name="Unidades baixadas por vencimento" fill="var(--st-vermelho)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Painel>
          </div>
        </div>
      )}
    </>
  );
}
