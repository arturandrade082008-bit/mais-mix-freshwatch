import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, ChevronRight, ClipboardList, Clock, Hourglass, RotateCcw, Send, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Kpi, PageHeader, Painel } from "@/components/app/ui";
import { SemPermissao } from "@/components/app/AppShell";
import { FotosGrade, StatusConfBadge } from "@/components/app/conferencia";
import { funcionariosQuery, meQuery, setoresQuery } from "@/lib/dados";
import { conferenciasQuery, formatarDataHora, STATUS_CONF, STATUS_LISTA } from "@/lib/conferencias";
import { hojeSP } from "@/lib/validade";
import { paginaHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/auditoria")({
  head: () => paginaHead("Auditoria de Conferências", "Painel da gerência para aprovar e acompanhar conferências."),
  component: Pagina,
});

function menosDias(iso: string, d: number) {
  const t = new Date(iso + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() - d);
  return t.toISOString().slice(0, 10);
}

function Pagina() {
  const { data: me } = useQuery(meQuery);
  const hoje = hojeSP();
  const [f, setF] = useState({ usuario: "todos", setor: "todos", status: "todos", de: menosDias(hoje, 6), ate: hoje });
  const filtro = { usuario: f.usuario === "todos" ? undefined : f.usuario, setor: f.setor === "todos" ? undefined : f.setor, status: f.status === "todos" ? undefined : f.status, de: f.de || undefined, ate: f.ate || undefined };
  const { data: confs = [], isLoading } = useQuery({ ...conferenciasQuery(filtro), enabled: !!me?.isGestor });
  const { data: setores = [] } = useQuery(setoresQuery);
  const { data: funcionarios = [] } = useQuery({ ...funcionariosQuery, enabled: !!me?.isGestor });
  const [galeriaSetor, setGaleriaSetor] = useState("");
  const [solicitar, setSolicitar] = useState<{ setor: string; func: string; obs: string } | null>(null);
  const qc = useQueryClient();

  const ids = confs.map((c) => c.id);
  const { data: fotos = [] } = useQuery({
    queryKey: ["auditoria-fotos", ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const out = [];
      for (let i = 0; i < ids.length; i += 100) {
        const { data, error } = await supabase.from("conferencia_fotos").select("id,storage_path,created_at,ia_analise,conferencia_id").in("conferencia_id", ids.slice(i, i + 100)).order("created_at", { ascending: false });
        if (error) throw error;
        out.push(...(data ?? []));
      }
      return out;
    },
  });

  const stats = useMemo(() => {
    const cont = (s: string) => confs.filter((c) => c.status === s).length;
    const conferidos = new Set(confs.filter((c) => c.status !== "pendente" && c.status !== "em_andamento").map((c) => c.setor_id));
    const porFunc = new Map<string, { nome: string; total: number; aprovadas: number; correcao: number }>();
    for (const c of confs) {
      const a = porFunc.get(c.user_id) ?? { nome: c.user_nome, total: 0, aprovadas: 0, correcao: 0 };
      a.total++;
      if (c.status === "aprovada") a.aprovadas++;
      if (c.status === "necessita_correcao") a.correcao++;
      porFunc.set(c.user_id, a);
    }
    return {
      realizadas: confs.filter((c) => !["pendente", "em_andamento"].includes(c.status)).length,
      pendentes: cont("pendente") + cont("em_andamento"),
      aguardando: cont("aguardando_aprovacao"),
      aprovadas: cont("aprovada"),
      correcao: cont("necessita_correcao"),
      alertasIA: confs.filter((c) => (c.ia_resumo as { nivel_atencao?: string } | null)?.nivel_atencao === "alto").length,
      naoConferidos: setores.filter((s) => !conferidos.has(s.id)),
      porFunc: [...porFunc.values()].sort((a, b) => b.total - a.total),
    };
  }, [confs, setores]);

  if (!me) return null;
  if (!me.isGestor) return <SemPermissao />;

  const fotosSetor = galeriaSetor ? fotos.filter((p) => confs.find((c) => c.id === p.conferencia_id)?.setor_id === galeriaSetor) : [];

  async function enviarSolicitacao() {
    if (!solicitar) return;
    const { error } = await supabase.rpc("solicitar_conferencia", { p_setor: solicitar.setor, p_funcionario: solicitar.func, p_obs: solicitar.obs });
    if (error) { toast.error(error.message); return; }
    toast.success("Conferência solicitada. O funcionário foi avisado no sistema.");
    setSolicitar(null);
    qc.invalidateQueries({ queryKey: ["conferencias"] });
  }

  return (
    <>
      <PageHeader titulo="Auditoria de Conferências" descricao="Acompanhe, aprove ou peça correção das conferências da equipe."
        acoes={<Button onClick={() => setSolicitar({ setor: setores[0]?.id ?? "", func: "", obs: "" })}><Send /> Solicitar conferência</Button>} />

      <Painel>
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1"><Label>Funcionário</Label>
            <Select value={f.usuario} onValueChange={(v) => setF({ ...f, usuario: v })}><SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="todos">Todos</SelectItem>{funcionarios.map((u) => <SelectItem key={u.id} value={u.id}>{u.nome_completo}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>Setor</Label>
            <Select value={f.setor} onValueChange={(v) => setF({ ...f, setor: v })}><SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="todos">Todos</SelectItem>{setores.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label>Situação</Label>
            <Select value={f.status} onValueChange={(v) => setF({ ...f, status: v })}><SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="todos">Todas</SelectItem>{STATUS_LISTA.map((s) => <SelectItem key={s} value={s}>{STATUS_CONF[s].label}</SelectItem>)}</SelectContent></Select></div>
          <div className="space-y-1"><Label htmlFor="de">De</Label><Input id="de" type="date" value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })} /></div>
          <div className="space-y-1"><Label htmlFor="ate">Até</Label><Input id="ate" type="date" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} /></div>
        </div>
      </Painel>

      <div className="mt-4 grid gap-3 grid-cols-2 lg:grid-cols-6">
        <Kpi titulo="Realizadas" valor={stats.realizadas} icone={<ClipboardList />} />
        <Kpi titulo="Pendentes" valor={stats.pendentes} icone={<Clock />} tom="neutro" detalhe="pendentes ou em andamento" />
        <Kpi titulo="Aguardando aprovação" valor={stats.aguardando} icone={<Hourglass />} tom="amarelo" />
        <Kpi titulo="Aprovadas" valor={stats.aprovadas} icone={<CheckCircle2 />} tom="verde" />
        <Kpi titulo="Precisam de correção" valor={stats.correcao} icone={<RotateCcw />} tom="vencido" />
        <Kpi titulo="Alerta alto da IA" valor={stats.alertasIA} icone={<Sparkles />} tom="laranja" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Painel titulo="Setores não conferidos no período">
          {stats.naoConferidos.length === 0 ? <p className="text-sm text-muted-foreground">Todos os setores foram conferidos. ✔</p> : (
            <ul className="space-y-2">{stats.naoConferidos.map((s) => (
              <li key={s.id} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                <span className="flex items-center gap-2"><AlertTriangle className="size-4 text-alerta" />{s.nome}</span>
                <Button size="sm" variant="outline" onClick={() => setSolicitar({ setor: s.id, func: "", obs: "" })}>Solicitar</Button>
              </li>))}</ul>
          )}
        </Painel>
        <Painel titulo="Conferências por funcionário">
          {stats.porFunc.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma conferência no período.</p> : (
            <table className="w-full text-sm"><thead><tr className="text-left text-muted-foreground"><th className="py-1">Funcionário</th><th>Total</th><th>Aprov.</th><th>Correção</th></tr></thead>
              <tbody>{stats.porFunc.map((p) => <tr key={p.nome} className="border-t"><td className="py-1.5 font-medium">{p.nome}</td><td>{p.total}</td><td>{p.aprovadas}</td><td>{p.correcao}</td></tr>)}</tbody></table>
          )}
        </Painel>
      </div>

      <Painel titulo={`Conferências (${confs.length})`} className="mt-4">
        {isLoading ? <p className="py-6 text-center text-sm text-muted-foreground">Carregando…</p> : confs.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma conferência encontrada com estes filtros.</p> : (
          <ul className="divide-y">{confs.map((c) => {
            const nf = fotos.filter((p) => p.conferencia_id === c.id).length;
            const nivel = (c.ia_resumo as { nivel_atencao?: string } | null)?.nivel_atencao;
            return (
              <li key={c.id}><Link to="/conferencias/$id" params={{ id: c.id }} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 px-1 hover:bg-muted/50 rounded">
                <div className="flex-1 min-w-[180px]"><p className="font-semibold">{c.setor_nome} · {c.user_nome}</p>
                  <p className="text-xs text-muted-foreground">{formatarDataHora(c.iniciada_em ?? c.created_at)}{c.finalizada_em ? ` → ${formatarDataHora(c.finalizada_em)}` : ""} · {nf} foto(s){nivel ? ` · IA: atenção ${nivel === "medio" ? "média" : nivel}` : ""}</p></div>
                <StatusConfBadge status={c.status} /><ChevronRight className="size-4 text-muted-foreground" />
              </Link></li>);
          })}</ul>
        )}
      </Painel>

      <Painel titulo="Fotografias por setor" className="mt-4" acoes={
        <Select value={galeriaSetor} onValueChange={setGaleriaSetor}><SelectTrigger className="w-56" aria-label="Setor da galeria"><SelectValue placeholder="Escolha o setor" /></SelectTrigger>
          <SelectContent>{setores.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}</SelectContent></Select>}>
        {galeriaSetor ? <FotosGrade fotos={fotosSetor.slice(0, 60)} vazio="Nenhuma foto deste setor no período." /> : <p className="text-sm text-muted-foreground">Escolha um setor para ver as fotos do período.</p>}
      </Painel>

      <Dialog open={!!solicitar} onOpenChange={(o) => !o && setSolicitar(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Solicitar conferência</DialogTitle></DialogHeader>
          {solicitar && (
            <div className="grid gap-3">
              <Label>Setor</Label>
              <Select value={solicitar.setor} onValueChange={(v) => setSolicitar({ ...solicitar, setor: v })}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{setores.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}</SelectContent></Select>
              <Label>Funcionário</Label>
              <Select value={solicitar.func} onValueChange={(v) => setSolicitar({ ...solicitar, func: v })}><SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>{funcionarios.filter((u) => u.ativo).map((u) => <SelectItem key={u.id} value={u.id}>{u.nome_completo}</SelectItem>)}</SelectContent></Select>
              <Label htmlFor="sol-obs">Instruções</Label>
              <Textarea id="sol-obs" rows={3} maxLength={500} value={solicitar.obs} onChange={(e) => setSolicitar({ ...solicitar, obs: e.target.value })} />
            </div>
          )}
          <DialogFooter><Button disabled={!solicitar?.setor || !solicitar?.func} onClick={enviarSolicitacao}><Send /> Enviar solicitação</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
