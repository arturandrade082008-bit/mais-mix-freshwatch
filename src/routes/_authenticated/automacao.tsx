import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, RefreshCw, Save } from "lucide-react";
import { toast } from "sonner";
import { carregarAutomacao, salvarAutomacao } from "@/lib/automacao.functions";
import { meQuery, erroMsg, setoresQuery } from "@/lib/dados";
import { paginaHead } from "@/lib/seo";
import { formatarData, formatarDataHora } from "@/lib/validade";
import { etiquetaAlerta } from "@/lib/automacao";
import { STATUS_ENVIO_LABEL } from "@/lib/constants";
import { agoraTexto, exportarExcel, exportarPDF, type Coluna } from "@/lib/exportar";
import { PageHeader, Painel, Kpi, Vazio } from "@/components/app/ui";
import { SemPermissao } from "@/components/app/AppShell";
import { PendenciasLista, type Pendencia } from "@/components/app/PendenciasLista";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Filtros = { tab?: string; busca?: string | undefined; setor?: string; funcionario?: string | undefined; status?: string | undefined; etapa?: number; inicio?: string; fim?: string };
export const Route = createFileRoute("/_authenticated/automacao")({
  head: () => paginaHead("Automação WhatsApp", "Grupo de reposição, pendências, cobranças e histórico real de notificações."),
  validateSearch: (s: Record<string, unknown>): Filtros => ({
    ...(typeof s["tab"] === "string" ? { tab: s["tab"] } : {}),
    ...(typeof s["busca"] === "string" ? { busca: s["busca"] } : {}),
    ...(typeof s["setor"] === "string" ? { setor: s["setor"] } : {}),
    ...(typeof s["funcionario"] === "string" ? { funcionario: s["funcionario"] } : {}),
    ...(typeof s["status"] === "string" ? { status: s["status"] } : {}),
    ...(typeof s["etapa"] === "number" ? { etapa: s["etapa"] } : {}),
    ...(typeof s["inicio"] === "string" ? { inicio: s["inicio"] } : {}),
    ...(typeof s["fim"] === "string" ? { fim: s["fim"] } : {}),
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery),
  errorComponent: () => <p role="alert">Não foi possível abrir a automação.</p>,
  notFoundComponent: () => <p>Página não encontrada.</p>,
  component: Pagina,
});

function isoLocal(data: string | undefined, fim = false) {
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return undefined;
  return new Date(`${data}T${fim ? "23:59:59.999" : "00:00:00.000"}-03:00`).toISOString();
}
type Envio = Awaited<ReturnType<typeof carregarAutomacao>>["envios"][number];

function Pagina() {
  const { data: me } = useQuery(meQuery);
  if (!me?.isOwner) return <SemPermissao />;
  return <><PageHeader titulo="Automação WhatsApp — Mais Mix" descricao="Grupo de reposição, cobranças e resoluções · dados reais" /><Automacao /></>;
}

function Automacao() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const fn = useServerFn(carregarAutomacao);
  const salvarFn = useServerFn(salvarAutomacao);
  const qc = useQueryClient();
  const { data: setores = [] } = useQuery(setoresQuery);
  const tab = search.tab === "conexao" || search.tab === "envios" || search.tab === "relatorios" ? search.tab : "pendencias";
  const { data, error, isPending, refetch, isRefetching } = useQuery({
    queryKey: ["automacao", search],
    queryFn: () => fn({ data: {
      ...(search.busca ? { busca: search.busca } : {}),
      ...(search.setor ? { setor: search.setor } : {}),
      ...(search.funcionario ? { funcionario: search.funcionario } : {}),
      ...(search.status ? { status: search.status } : {}),
      ...(search.etapa !== undefined ? { etapa: search.etapa } : {}),
      ...(isoLocal(search.inicio) ? { inicio: isoLocal(search.inicio)! } : {}),
      ...(isoLocal(search.fim, true) ? { fim: isoLocal(search.fim, true)! } : {}),
    } }),
    retry: false,
  });
  const cfg = data?.configuracao;
  const [busca, setBusca] = useState(search.busca ?? "");
  const [funcionario, setFuncionario] = useState(search.funcionario ?? "");
  const [ativo, setAtivo] = useState(false);
  const [individual, setIndividual] = useState(true);
  const [intervalo, setIntervalo] = useState("24");
  const [escalacao, setEscalacao] = useState("48");
  const [iniciado, setIniciado] = useState(false);
  useEffect(() => {
    if (!cfg || iniciado) return;
    setIniciado(true);
    setAtivo(cfg.whatsapp_grupo_ativo);
    setIndividual(cfg.whatsapp_individual_complementar);
    setIntervalo(String(cfg.cobranca_intervalo_horas));
    setEscalacao(String(cfg.escalacao_horas));
  }, [cfg, iniciado]);
  const salvar = useMutation({
    mutationFn: salvarFn,
    onSuccess: async () => { toast.success("Configurações da automação salvas."); await qc.invalidateQueries({ queryKey: ["automacao"] }); },
    onError: (e) => toast.error(erroMsg(e)),
  });
  function mudar(chave: keyof Filtros, valor: string | number | undefined) {
    navigate({ search: (prev) => ({ ...prev, [chave]: valor || undefined }) });
  }
  function filtrar(e: React.FormEvent) {
    e.preventDefault();
    navigate({ search: (prev) => ({ ...prev, busca: busca || undefined, funcionario: funcionario || undefined }) });
  }
  const colunasPendencias: Coluna<Pendencia>[] = [
    { titulo: "Abertura", valor: (p) => formatarDataHora(p.created_at) },
    { titulo: "Unidade", valor: (p) => p.loja_nome ?? "" },
    { titulo: "Produto", valor: (p) => p.produto_nome ?? "" },
    { titulo: "Setor", valor: (p) => p.setor_nome ?? "" },
    { titulo: "Validade", valor: (p) => formatarData(p.data_validade) },
    { titulo: "Lote", valor: (p) => p.codigo_lote || "Não informado" },
    { titulo: "Responsável", valor: (p) => p.responsavel_nome ?? "" },
    { titulo: "Status", valor: (p) => p.status ?? "" },
    { titulo: "Cobranças", valor: (p) => p.cobrancas ?? 0 },
    { titulo: "Resolução", valor: (p) => p.observacoes ?? "" },
  ];
  const colunasEnvios: Coluna<Envio>[] = [
    { titulo: "Data", valor: (e) => formatarDataHora(e.created_at) },
    { titulo: "Unidade", valor: (e) => e.loja_nome ?? "" },
    { titulo: "Produto", valor: (e) => e.produto_nome ?? "Teste" },
    { titulo: "Destino", valor: (e) => e.destino_tipo === "grupo" ? (e.grupo_nome ?? "Grupo") : (e.responsavel_nome ?? "") },
    { titulo: "Tipo", valor: (e) => e.tipo ?? "" },
    { titulo: "Status", valor: (e) => STATUS_ENVIO_LABEL[e.status ?? ""] ?? e.status ?? "" },
    { titulo: "Entrega", valor: (e) => formatarDataHora(e.delivered_at) },
    { titulo: "Erro", valor: (e) => e.erro ?? "" },
  ];
  async function baixar(tipo: "pdf" | "excel", origem: "pendencias" | "envios") {
    if (!data) return;
    try {
      const linhas = origem === "pendencias" ? data.pendencias : data.envios;
      const colunas = origem === "pendencias" ? colunasPendencias : colunasEnvios;
      const titulo = origem === "pendencias" ? "Pendências de validade" : "Notificações WhatsApp";
      if (tipo === "pdf") await exportarPDF(`mais-mix-${origem}`, titulo, agoraTexto(), colunas as never, linhas as never);
      else await exportarExcel(`mais-mix-${origem}`, titulo, colunas as never, linhas as never);
    } catch { toast.error("Não foi possível exportar o relatório."); }
  }
  return <div className="space-y-5">
    <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
      <Kpi titulo="Mensagens aceitas ou posteriores" valor={data?.kpis.enviados ?? "–"} tom="verde" />
      <Kpi titulo="Mensagens com falha" valor={data?.kpis.falhas ?? "–"} tom="alerta" />
      <Kpi titulo="Pendências abertas" valor={data?.kpis.abertas ?? "–"} tom="laranja" />
      <Kpi titulo="Pendências resolvidas" valor={data?.kpis.resolvidas ?? "–"} tom="primario" />
    </div>
    <Tabs value={tab} onValueChange={(v) => navigate({ search: (prev) => ({ ...prev, tab: v, status: undefined }) })}>
      <TabsList className="flex h-auto flex-wrap justify-start"><TabsTrigger value="conexao">Conexão</TabsTrigger><TabsTrigger value="pendencias">Pendências</TabsTrigger><TabsTrigger value="envios">Mensagens</TabsTrigger><TabsTrigger value="relatorios">Relatórios</TabsTrigger></TabsList>
      <TabsContent value="conexao" className="mt-4 space-y-4">
        <Painel titulo="Conexão e grupo de destino">
          <div className="grid gap-3 sm:grid-cols-3 text-sm">
            <div><p className="text-muted-foreground">WhatsApp</p><p className="font-semibold">{cfg?.whatsapp_conexao_status === "conectado" ? "Conectado" : "Desconectado"}</p></div>
            <div><p className="text-muted-foreground">Grupo de reposição</p><p className="font-semibold">{cfg?.whatsapp_grupo_nome || "Nenhum grupo selecionado"}</p></div>
            <div><p className="text-muted-foreground">Teste aceito pelo provedor</p><p className="font-semibold">{formatarDataHora(cfg?.whatsapp_teste_aceito_em)}</p></div>
          </div>
          <div className="mt-4 rounded-lg border border-st-amarelo bg-st-amarelo-soft/60 p-3 text-sm">
            A integração com o provedor que você já possui ainda precisa ser identificada e configurada. Nenhum envio automático será ativado sem conexão, grupo selecionado e teste real aceito.
          </div>
          {cfg?.whatsapp_ultimo_erro && <p className="mt-3 text-sm text-st-vermelho">{cfg.whatsapp_ultimo_erro}</p>}
        </Painel>
        <Painel titulo="Cobranças e escalonamento">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="intervalo-cobranca">Repetir cobrança a cada (horas)</Label><Input id="intervalo-cobranca" type="number" min={1} max={720} value={intervalo} onChange={(e) => setIntervalo(e.target.value)} /></div>
            <div><Label htmlFor="escalacao-cobranca">Escalar para a gerência após (horas)</Label><Input id="escalacao-cobranca" type="number" min={1} max={720} value={escalacao} onChange={(e) => setEscalacao(e.target.value)} /></div>
          </div>
          <div className="my-4 flex items-center justify-between gap-4"><Label htmlFor="individual-complementar">Enviar também aos responsáveis individuais</Label><Switch id="individual-complementar" checked={individual} onCheckedChange={setIndividual} /></div>
          <div className="flex items-center justify-between gap-4"><div><Label htmlFor="automacao-ativa">Automação no grupo</Label><p className="text-xs text-muted-foreground">Só pode ser ligada após teste real aceito.</p></div><Switch id="automacao-ativa" checked={ativo} onCheckedChange={setAtivo} /></div>
          <Button className="mt-4" disabled={salvar.isPending} onClick={() => salvar.mutate({ data: { ativo, individual, intervalo: Number(intervalo), escalacao: Number(escalacao) } })}><Save /> Salvar configurações</Button>
        </Painel>
      </TabsContent>
      <TabsContent value="pendencias" className="mt-4 space-y-4">
        <Filtros busca={busca} setBusca={setBusca} funcionario={funcionario} setFuncionario={setFuncionario} setores={setores} search={search} mudar={mudar} filtrar={filtrar} tipo="pendencias" />
        <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => refetch()} disabled={isRefetching}><RefreshCw /> Atualizar</Button><Button variant="outline" size="sm" onClick={() => baixar("pdf", "pendencias")}><Download /> PDF</Button><Button variant="outline" size="sm" onClick={() => baixar("excel", "pendencias")}><FileSpreadsheet /> Excel</Button></div>
        {error ? <Vazio texto={erroMsg(error)} /> : isPending ? <Vazio texto="Carregando pendências…" /> : <PendenciasLista pendencias={data?.pendencias ?? []} />}
      </TabsContent>
      <TabsContent value="envios" className="mt-4 space-y-4">
        <Filtros busca={busca} setBusca={setBusca} funcionario={funcionario} setFuncionario={setFuncionario} setores={setores} search={search} mudar={mudar} filtrar={filtrar} tipo="envios" />
        <Mensagens envios={data?.envios ?? []} carregando={isPending} erro={error ? erroMsg(error) : null} />
      </TabsContent>
      <TabsContent value="relatorios" className="mt-4 grid gap-4 md:grid-cols-2">
        <Painel titulo="Relatório de pendências"><p className="mb-4 text-sm text-muted-foreground">{data?.pendencias.length ?? 0} registros nos filtros atuais, incluindo responsável, lote, cobranças e resolução.</p><div className="flex gap-2"><Button onClick={() => baixar("pdf", "pendencias")}><Download /> Baixar PDF</Button><Button variant="outline" onClick={() => baixar("excel", "pendencias")}><FileSpreadsheet /> Baixar Excel</Button></div></Painel>
        <Painel titulo="Relatório de notificações"><p className="mb-4 text-sm text-muted-foreground">{data?.envios.length ?? 0} registros nos filtros atuais, com aceitação, entrega e falhas do provedor.</p><div className="flex gap-2"><Button onClick={() => baixar("pdf", "envios")}><Download /> Baixar PDF</Button><Button variant="outline" onClick={() => baixar("excel", "envios")}><FileSpreadsheet /> Baixar Excel</Button></div></Painel>
      </TabsContent>
    </Tabs>
  </div>;
}

function Filtros({ busca, setBusca, funcionario, setFuncionario, setores, search, mudar, filtrar, tipo }: {
  busca: string; setBusca: (v: string) => void; funcionario: string; setFuncionario: (v: string) => void;
  setores: { id: string; nome: string }[]; search: Filtros; mudar: (k: keyof Filtros, v: string | number | undefined) => void;
  filtrar: (e: React.FormEvent) => void; tipo: "pendencias" | "envios";
}) {
  return <Painel><form onSubmit={filtrar} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <div><Label htmlFor={`busca-${tipo}`}>Produto</Label><Input id={`busca-${tipo}`} value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
    <div><Label htmlFor={`func-${tipo}`}>Funcionário</Label><Input id={`func-${tipo}`} value={funcionario} onChange={(e) => setFuncionario(e.target.value)} /></div>
    <div><Label>Setor</Label><Select value={search.setor ?? "todos"} onValueChange={(v) => mudar("setor", v === "todos" ? undefined : v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="todos">Todos</SelectItem>{setores.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}</SelectContent></Select></div>
    <div><Label>Tipo de alerta</Label><Select value={search.etapa === undefined ? "todos" : String(search.etapa)} onValueChange={(v) => mudar("etapa", v === "todos" ? undefined : Number(v))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="todos">Todos</SelectItem>{[30, 15, 7, 3, 1, 0, -1].map((n) => <SelectItem key={n} value={String(n)}>{etiquetaAlerta(n)}</SelectItem>)}</SelectContent></Select></div>
    <div><Label>Status</Label><Select value={search.status ?? "todos"} onValueChange={(v) => mudar("status", v === "todos" ? undefined : v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="todos">Todos</SelectItem>{(tipo === "pendencias" ? ["aberta", "resolvida"] : ["pendente", "accepted", "sent", "delivered", "read", "failed", "incerto"]).map((s) => <SelectItem key={s} value={s}>{tipo === "pendencias" ? (s === "aberta" ? "Aberta" : "Resolvida") : (STATUS_ENVIO_LABEL[s] ?? s)}</SelectItem>)}</SelectContent></Select></div>
    <div><Label htmlFor={`inicio-${tipo}`}>Data inicial</Label><Input id={`inicio-${tipo}`} type="date" value={search.inicio ?? ""} onChange={(e) => mudar("inicio", e.target.value || undefined)} /></div>
    <div><Label htmlFor={`fim-${tipo}`}>Data final</Label><Input id={`fim-${tipo}`} type="date" value={search.fim ?? ""} onChange={(e) => mudar("fim", e.target.value || undefined)} /></div>
    <div className="flex items-end"><Button type="submit">Aplicar filtros</Button></div>
  </form></Painel>;
}

function Mensagens({ envios, carregando, erro }: { envios: Envio[]; carregando: boolean; erro: string | null }) {
  if (erro) return <Vazio texto={erro} />;
  if (carregando) return <Vazio texto="Carregando mensagens…" />;
  if (!envios.length) return <Vazio texto="Nenhuma mensagem encontrada. O histórico real aparecerá após os primeiros envios." />;
  return <div className="overflow-x-auto rounded-lg border bg-card"><table className="w-full text-sm"><thead><tr className="border-b text-left">{["Data", "Produto / unidade", "Destino", "Tipo", "Status", "Entrega / leitura", "Erro"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{envios.map((e) => <tr key={e.id} className="border-b align-top"><td className="p-3 whitespace-nowrap">{formatarDataHora(e.created_at)}</td><td className="p-3"><p className="font-semibold">{e.produto_nome || "Teste de conexão"}</p><p className="text-xs text-muted-foreground">{e.loja_nome} · {e.setor_nome}</p></td><td className="p-3">{e.destino_tipo === "grupo" ? <><p className="font-semibold">{e.grupo_nome || "Grupo"}</p><p className="text-xs">Grupo de reposição</p></> : <><p>{e.responsavel_nome}</p><p className="text-xs">{e.telefone}</p></>}</td><td className="p-3">{e.tipo}</td><td className="p-3">{STATUS_ENVIO_LABEL[e.status ?? ""] ?? e.status}</td><td className="p-3 text-xs">Entrega: {formatarDataHora(e.delivered_at)}<br />Leitura: {formatarDataHora(e.read_at)}</td><td className="p-3 max-w-72 text-st-vermelho">{e.erro || "—"}</td></tr>)}</tbody></table></div>;
}
