import { RegistroIndisponivel } from "@/components/app/AcessoRegistro";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Camera, Check, ClipboardCheck, ImagePlus, Loader2, MessageSquarePlus, RotateCcw, Sparkles, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, Painel } from "@/components/app/ui";
import { AnaliseResumoView, FotosGrade, StatusConfBadge } from "@/components/app/conferencia";
import { erroMsg, funcionariosQuery, meQuery } from "@/lib/dados";
import { ACAO_CONF, conferenciaQuery, conferenciasQuery, enviarFoto, formatarDataHora } from "@/lib/conferencias";
import { CameraCaptura } from "@/components/app/CameraCaptura";
import { analisarConferencia, type AnaliseConferencia } from "@/lib/ia.functions";
import { paginaHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/conferencias/$id")({
  head: () => paginaHead("Conferência", "Fotos, análise de IA e auditoria da conferência."),
  component: Pagina,
});

function Pagina() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: me } = useQuery(meQuery);
  const { data, isLoading } = useQuery(conferenciaQuery(id));
  const analisar = useServerFn(analisarConferencia);
  const [enviando, setEnviando] = useState<{ feito: number; total: number } | null>(null);
  const [obs, setObs] = useState("");
  const [obsGestor, setObsGestor] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [comparar, setComparar] = useState("");
  const [camAberta, setCamAberta] = useState(false);
  const galRef = useRef<HTMLInputElement>(null);

  const c = data?.conferencia;
  const { data: anteriores = [] } = useQuery({ ...conferenciasQuery({ setor: c?.setor_id ?? "" }), enabled: !!c });
  const { data: funcionarios = [] } = useQuery({ ...funcionariosQuery, enabled: !!me?.isGestor });
  const [solicitarPara, setSolicitarPara] = useState("");
  const { data: comp } = useQuery({ ...conferenciaQuery(comparar), enabled: !!comparar });

  if (isLoading || !me) return <div className="py-20 flex justify-center"><Loader2 className="animate-spin text-primary" /></div>;
  if (!c) return <RegistroIndisponivel tipo="conferencia" id={id} padrao="Conferência não encontrada ou sem permissão de acesso." />;

  const dono = c.user_id === me.id;
  const aberta = c.status === "em_andamento" && dono;
  const finalizada = ["aguardando_aprovacao", "aprovada", "necessita_correcao"].includes(c.status);
  const fotos = data.fotos;
  const recarregar = () => {
    qc.invalidateQueries({ queryKey: ["conferencia", id] });
    qc.invalidateQueries({ queryKey: ["conferencias"] });
  };

  async function aoEscolher(files: FileList | null) {
    if (!files?.length || !c) return;
    const lista = Array.from(files);
    setEnviando({ feito: 0, total: lista.length });
    let ok = 0, economia = 0;
    for (const [i, f] of lista.entries()) {
      try {
        const r = await enviarFoto(c.id, me!.id, f);
        ok++;
        economia += Math.max(0, r.original - r.tamanho);
      } catch (e) {
        toast.error(`Foto ${i + 1}: ${erroMsg(e)}`);
      }
      setEnviando({ feito: i + 1, total: lista.length });
    }
    setEnviando(null);
    if (galRef.current) galRef.current.value = "";
    if (ok) toast.success(`${ok} foto(s) armazenada(s). Economia de ${(economia / 1024 / 1024).toFixed(1)} MB com compressão.`);
    recarregar();
  }

  async function rodarIA() {
    setOcupado("ia");
    try {
      await analisar({ data: { id } });
      toast.success("Análise de IA concluída.");
    } catch (e) {
      toast.error(erroMsg(e));
    } finally {
      setOcupado(null);
      recarregar();
    }
  }

  async function finalizar() {
    setOcupado("finalizar");
    const { error } = await supabase.rpc("finalizar_conferencia", { p_id: id, p_obs: obs });
    setOcupado(null);
    if (error) { toast.error(error.message); return; }
    toast.success("Conferência finalizada e enviada para aprovação.");
    recarregar();
    void rodarIA();
  }

  async function rpc(nome: string, fn: () => PromiseLike<{ error: { message: string } | null }>, msg: string, depois?: () => void) {
    setOcupado(nome);
    const { error } = await fn();
    setOcupado(null);
    if (error) { toast.error(error.message); return; }
    toast.success(msg);
    setObsGestor("");
    recarregar();
    depois?.();
  }

  const anterioresFinal = anteriores.filter((a) => a.id !== c.id && ["aguardando_aprovacao", "aprovada", "necessita_correcao"].includes(a.status));

  return (
    <>
      <Link to={me.isGestor && !dono ? "/auditoria" : "/conferencias"} className="mb-3 inline-flex items-center gap-1 text-sm text-primary font-semibold"><ArrowLeft className="size-4" /> Voltar</Link>
      <PageHeader titulo={`Conferência – ${c.setor_nome}`} acoes={<StatusConfBadge status={c.status} />} />

      <Painel>
        <dl className="grid gap-3 text-sm grid-cols-2 lg:grid-cols-5">
          <div><dt className="text-muted-foreground">Funcionário</dt><dd className="font-semibold">{c.user_nome}</dd></div>
          <div><dt className="text-muted-foreground">Setor</dt><dd className="font-semibold">{c.setor_nome}</dd></div>
          <div><dt className="text-muted-foreground">Início</dt><dd className="font-semibold">{formatarDataHora(c.iniciada_em)}</dd></div>
          <div><dt className="text-muted-foreground">Finalização</dt><dd className="font-semibold">{formatarDataHora(c.finalizada_em)}</dd></div>
          <div><dt className="text-muted-foreground">Fotos</dt><dd className="font-semibold">{fotos.length}</dd></div>
        </dl>
        {c.observacoes && <p className="mt-3 rounded-lg bg-muted p-3 text-sm"><b>Observações do funcionário:</b> {c.observacoes}</p>}
        {c.observacao_gestor && <p className="mt-2 rounded-lg border border-alerta/40 bg-alerta-soft/50 p-3 text-sm"><b>Gerência{c.revisado_por_nome ? ` (${c.revisado_por_nome})` : ""}:</b> {c.observacao_gestor}</p>}
        {c.status === "pendente" && dono && <p className="mt-3 text-sm">Esta conferência foi solicitada pela gerência. Inicie-a na página <Link to="/conferencias" className="text-primary font-semibold">Comprovação de Conferência</Link>.</p>}
        {c.status === "necessita_correcao" && dono && (
          <Button className="mt-3" disabled={!!ocupado} onClick={async () => {
            const { data: nid, error } = await supabase.rpc("iniciar_conferencia", { p_setor: c.setor_id });
            if (error) { toast.error(error.message); return; }
            navigate({ to: "/conferencias/$id", params: { id: nid as string } });
          }}><RotateCcw /> Refazer conferência deste setor</Button>
        )}
      </Painel>

      {aberta && (
        <Painel titulo="Fotografar setor" className="mt-4">
          <CameraCaptura aberto={camAberta} onFechar={() => setCamAberta(false)} onConfirmar={async (f) => { const dt = new DataTransfer(); dt.items.add(f); await aoEscolher(dt.files); }} />
          <input ref={galRef} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} onChange={(e) => aoEscolher(e.target.files)} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Button className="h-14 text-base" disabled={!!enviando} onClick={() => setCamAberta(true)}><Camera /> Tirar foto</Button>
            <Button variant="outline" className="h-14 text-base" disabled={!!enviando} onClick={() => galRef.current?.click()}><ImagePlus /> Escolher várias fotos</Button>
          </div>
          {enviando && (
            <div className="mt-3 space-y-1">
              <Progress value={(enviando.feito / enviando.total) * 100} />
              <p className="text-xs text-muted-foreground">Comprimindo e enviando {enviando.feito}/{enviando.total}…</p>
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">As fotos são comprimidas antes do envio e guardadas de forma privada. A conferência só é comprovada com fotos armazenadas.</p>
        </Painel>
      )}

      <Painel titulo={`Fotografias (${fotos.length})`} className="mt-4">
        <FotosGrade fotos={fotos} />
        {aberta && (
          <div className="mt-4 space-y-2 border-t pt-4">
            <Label htmlFor="obs">Observações</Label>
            <Textarea id="obs" rows={3} maxLength={1000} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: reorganizei a gôndola 3, retirei 2 itens avariados…" />
            <Button className="w-full h-12 text-base" variant="destructive" disabled={!fotos.length || !!ocupado || !!enviando} onClick={finalizar}>
              {ocupado === "finalizar" ? <Loader2 className="animate-spin" /> : <ClipboardCheck />} Finalizar conferência
            </Button>
            {!fotos.length && <p className="text-xs text-center text-muted-foreground">Envie pelo menos uma foto para finalizar.</p>}
          </div>
        )}
      </Painel>

      {finalizada && (
        <Painel titulo="Análise por inteligência artificial" className="mt-4" acoes={
          <Button size="sm" variant="outline" disabled={!!ocupado} onClick={rodarIA}>
            {ocupado === "ia" ? <Loader2 className="animate-spin" /> : <Sparkles />} {c.ia_resumo ? "Analisar novamente" : "Analisar com IA"}
          </Button>
        }>
          {ocupado === "ia" ? <p className="py-6 text-center text-sm text-muted-foreground"><Loader2 className="inline animate-spin mr-2" />Analisando as fotos…</p>
            : c.ia_resumo ? <AnaliseResumoView a={c.ia_resumo as unknown as AnaliseConferencia} em={c.ia_analisada_em} />
            : <p className="text-sm text-muted-foreground">Ainda não analisada. Toque em uma foto para ver a análise individual depois de analisar.</p>}
        </Painel>
      )}

      {me.isGestor && finalizada && (
        <Painel titulo="Decisão da gerência" className="mt-4">
          <div className="space-y-3">
            <Textarea rows={3} maxLength={1000} value={obsGestor} onChange={(e) => setObsGestor(e.target.value)} placeholder="Observação para o funcionário (obrigatória ao pedir correção)" aria-label="Observação da gerência" />
            <div className="grid gap-2 sm:grid-cols-3">
              <Button className="bg-st-verde text-st-on-dark hover:bg-st-verde/90" disabled={!!ocupado} onClick={() => rpc("aprovar", () => supabase.rpc("revisar_conferencia", { p_id: id, p_decisao: "aprovada", p_obs: obsGestor }), "Conferência aprovada.")}><Check /> Aprovar</Button>
              <Button variant="destructive" disabled={!!ocupado} onClick={() => rpc("reprovar", () => supabase.rpc("revisar_conferencia", { p_id: id, p_decisao: "necessita_correcao", p_obs: obsGestor }), "Correção solicitada. O funcionário foi avisado.")}><X /> Necessita correção</Button>
              <Button variant="outline" disabled={!!ocupado} onClick={() => rpc("obs", () => supabase.rpc("comentar_conferencia", { p_id: id, p_obs: obsGestor }), "Observação registrada.")}><MessageSquarePlus /> Adicionar observação</Button>
            </div>
            <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label>Solicitar nova conferência para</Label>
                <Select value={solicitarPara || c.user_id} onValueChange={setSolicitarPara}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{funcionarios.filter((f) => f.ativo).map((f) => <SelectItem key={f.id} value={f.id}>{f.nome_completo}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Button variant="secondary" disabled={!!ocupado} onClick={() => rpc("solicitar", () => supabase.rpc("solicitar_conferencia", { p_setor: c.setor_id, p_funcionario: solicitarPara || c.user_id, p_obs: obsGestor, p_origem: id }), "Nova conferência solicitada.")}><RotateCcw /> Solicitar nova conferência</Button>
            </div>
          </div>
        </Painel>
      )}

      {anterioresFinal.length > 0 && fotos.length > 0 && (
        <Painel titulo="Comparar com conferência anterior" className="mt-4" acoes={
          <Select value={comparar} onValueChange={setComparar}>
            <SelectTrigger className="w-60" aria-label="Conferência anterior"><SelectValue placeholder="Escolha uma conferência" /></SelectTrigger>
            <SelectContent>{anterioresFinal.slice(0, 20).map((a) => <SelectItem key={a.id} value={a.id}>{formatarDataHora(a.finalizada_em)} · {a.user_nome}</SelectItem>)}</SelectContent>
          </Select>
        }>
          {comparar ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div><p className="mb-2 text-sm font-semibold">Anterior · {formatarDataHora(comp?.conferencia?.finalizada_em)}</p><FotosGrade fotos={comp?.fotos ?? []} /></div>
              <div><p className="mb-2 text-sm font-semibold">Esta conferência · {formatarDataHora(c.finalizada_em ?? c.iniciada_em)}</p><FotosGrade fotos={fotos} /></div>
            </div>
          ) : <p className="text-sm text-muted-foreground">Escolha uma conferência anterior do mesmo setor para ver as fotos lado a lado.</p>}
        </Painel>
      )}

      <Painel titulo="Histórico de alterações" className="mt-4">
        <ol className="space-y-3 border-l-2 border-primary/30 pl-4">
          {data.eventos.map((e) => (
            <li key={e.id} className="text-sm">
              <p className="font-semibold">{ACAO_CONF[e.acao] ?? e.acao}</p>
              <p className="text-xs text-muted-foreground">{formatarDataHora(e.created_at)} · {e.user_nome || "Sistema"}</p>
              {e.detalhes && <p className="text-muted-foreground break-words">{e.detalhes}</p>}
            </li>
          ))}
        </ol>
      </Painel>
    </>
  );
}
