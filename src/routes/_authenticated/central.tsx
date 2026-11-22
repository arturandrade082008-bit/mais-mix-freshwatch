import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, Loader2, Store } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { erroMsg, meQuery } from "@/lib/dados";
import { nivelConfiabilidade, NIVEL_LABEL } from "@/lib/previsao";
import { paginaHead } from "@/lib/seo";
import { Kpi, PageHeader, Painel } from "@/components/app/ui";
import { SemPermissao } from "@/components/app/AppShell";
import { NIVEL_COR } from "@/components/app/Confiabilidade";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/central")({
  head: () => paginaHead("Central de Controle Mais Mix", "Visão geral das quatro unidades: estoque, validades, perdas, conferências e previsão."),
  component: Central,
});

export interface ResumoLoja {
  id: string; nome: string; ordem: number;
  prev_exp_perdas: number; prev_exp_meses: number; prev_conf_perdas: number; prev_conf_meses: number; prev_conf_lotes_vencidos: number;
  produtos: number; lotes: number; lotes_ativos: number; proximos: number; vencidos: number;
  unidades_risco: number; valor_risco: number; risco_sem_custo: number;
  perdas: number; perdas_unidades: number; perdas_valor: number; meses_perdas: number; lotes_vencidos_90: number;
  conferencias_realizadas: number; conferencias_pendentes: number; funcionarios_atrasados: number; funcionarios: number;
}

const brl = (n: number) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const num = (n: number) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const SOMAVEIS = ["produtos", "lotes", "lotes_ativos", "proximos", "vencidos", "unidades_risco", "valor_risco", "perdas", "perdas_unidades",
  "perdas_valor", "conferencias_realizadas", "conferencias_pendentes", "funcionarios_atrasados", "funcionarios"] as const;

function Central() {
  const { data: me } = useQuery(meQuery);
  const qc = useQueryClient();
  const [filtro, setFiltro] = useState("todas");
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["central"],
    enabled: !!me?.isOwner,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("central_resumo");
      if (error) throw error;
      return data as unknown as ResumoLoja[];
    },
  });
  if (!me) return null;
  if (!me.isOwner) return <SemPermissao />;
  if (isLoading) return <div className="py-20 flex justify-center"><Loader2 className="animate-spin text-primary" /></div>;
  if (error) return <Painel><p className="py-8 text-center text-muted-foreground">{erroMsg(error)}</p></Painel>;

  const lojas = filtro === "todas" ? data : data.filter((l) => l.id === filtro);
  // Cada registro pertence a uma única loja, então a soma não duplica
  const total = Object.fromEntries(SOMAVEIS.map((k) => [k, lojas.reduce((s, l) => s + Number(l[k] ?? 0), 0)])) as Record<(typeof SOMAVEIS)[number], number>;

  async function abrir(id: string) {
    const { error } = await supabase.rpc("selecionar_loja", { p_loja: id });
    if (error) { toast.error(erroMsg(error)); return; }
    await qc.invalidateQueries();
    toast.success("Unidade selecionada. As telas agora mostram somente esta loja.");
  }

  return (
    <>
      <PageHeader
        titulo="Central de Controle Mais Mix"
        descricao="Visão exclusiva do proprietário. Números calculados direto dos registros de cada unidade."
        acoes={
          <Select value={filtro} onValueChange={setFiltro}>
            <SelectTrigger className="w-64" aria-label="Filtrar unidade"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as unidades</SelectItem>
              {data.map((l) => <SelectItem key={l.id} value={l.id}>{l.nome}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />
      <p className="mb-3 text-sm text-muted-foreground">{filtro === "todas" ? "Consolidado: soma das quatro unidades." : `Unidade: ${lojas[0]?.nome}`}</p>
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4 xl:grid-cols-7">
        <Kpi titulo="Produtos" valor={num(total.produtos)} detalhe={`${num(total.lotes)} lote(s)`} />
        <Kpi titulo="Próximos (30 dias)" valor={num(total.proximos)} tom="alerta" detalhe="lotes" />
        <Kpi titulo="Vencidos no estoque" valor={num(total.vencidos)} tom="vencido" detalhe="lotes" />
        <Kpi titulo="Unidades em risco" valor={num(total.unidades_risco)} tom="alerta" />
        <Kpi titulo="Valor em risco" valor={brl(total.valor_risco)} tom="alerta" detalhe="produtos com custo" />
        <Kpi titulo="Perdas registradas" valor={num(total.perdas)} tom="vencido" detalhe={brl(total.perdas_valor)} />
        <Kpi titulo="Conferências" valor={num(total.conferencias_realizadas)} detalhe={`${num(total.conferencias_pendentes)} pendente(s)`} />
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {lojas.map((l) => {
          const n = nivelConfiabilidade(Number(l.perdas), Number(l.meses_perdas), Number(l.lotes_vencidos_90), {
            exp_perdas: l.prev_exp_perdas, exp_meses: l.prev_exp_meses, conf_perdas: l.prev_conf_perdas, conf_meses: l.prev_conf_meses, conf_lotes_vencidos: l.prev_conf_lotes_vencidos,
          });
          return (
            <Painel key={l.id} titulo={l.nome} acoes={<Button size="sm" variant="outline" onClick={() => abrir(l.id)}><Store /> Trabalhar nesta loja</Button>}>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-3">
                <Item t="Produtos" v={num(l.produtos)} />
                <Item t="Lotes ativos" v={num(l.lotes_ativos)} />
                <Item t="Próximos (30d)" v={num(l.proximos)} destaque={l.proximos > 0} />
                <Item t="Vencidos" v={num(l.vencidos)} destaque={l.vencidos > 0} />
                <Item t="Unid. em risco" v={num(l.unidades_risco)} />
                <Item t="Valor em risco" v={brl(l.valor_risco)} />
                <Item t="Perdas" v={`${num(l.perdas)} · ${brl(l.perdas_valor)}`} />
                <Item t="Conferências" v={`${num(l.conferencias_realizadas)} feitas`} />
                <Item t="Pendentes" v={num(l.conferencias_pendentes)} destaque={l.conferencias_pendentes > 0} />
                <Item t="Funcionários" v={num(l.funcionarios)} />
                <Item t="Com tarefa atrasada" v={num(l.funcionarios_atrasados)} destaque={l.funcionarios_atrasados > 0} />
              </dl>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3 text-sm">
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${NIVEL_COR[n.nivel]}`}>Previsão: {NIVEL_LABEL[n.nivel]}</span>
                <span className="text-muted-foreground">{n.itens.map((i) => `${Math.min(i.atual, i.meta)}/${i.meta} ${i.chave}`).join(" · ")}</span>
              </div>
            </Painel>
          );
        })}
      </div>

      {filtro === "todas" && data.length > 1 && (
        <Painel titulo="Comparação entre as unidades" className="mt-5">
          <div className="h-72"><ResponsiveContainer><BarChart data={data.map((l) => ({ loja: l.nome.replace("Mais Mix ", "MM ").replace("Nova Mania ", "NM "), proximos: l.proximos, vencidos: l.vencidos, perdas: l.perdas, pendentes: l.conferencias_pendentes }))}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="loja" tick={{ fontSize: 12 }} /><YAxis allowDecimals={false} /><Tooltip /><Legend />
            <Bar dataKey="proximos" name="Próximos (lotes)" fill="var(--st-amarelo)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="vencidos" name="Vencidos (lotes)" fill="var(--st-vencido)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="perdas" name="Perdas registradas" fill="var(--primary)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="pendentes" name="Conferências pendentes" fill="var(--st-laranja)" radius={[4, 4, 0, 0]} />
          </BarChart></ResponsiveContainer></div>
        </Painel>
      )}
      <p className="mt-4 text-sm"><Link to="/previsao" className="inline-flex items-center gap-1 font-semibold text-primary">Abrir a previsão da unidade em uso <ArrowRight className="size-4" /></Link></p>
    </>
  );
}

function Item({ t, v, destaque }: { t: string; v: string; destaque?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{t}</dt>
      <dd className={destaque ? "font-bold text-alerta" : "font-semibold"}>{v}</dd>
    </div>
  );
}
