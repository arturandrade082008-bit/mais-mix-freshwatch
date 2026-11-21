import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Bell, Camera, CheckCheck, ChevronRight, Loader2, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, Painel } from "@/components/app/ui";
import { StatusConfBadge } from "@/components/app/conferencia";
import { meQuery, setoresQuery, erroMsg } from "@/lib/dados";
import { avisosQuery, conferenciasQuery, formatarDataHora, STATUS_CONF, STATUS_LISTA } from "@/lib/conferencias";
import { paginaHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/conferencias/")({
  head: () => paginaHead("Comprovação de Conferência", "Conferência de setores com fotos e análise de IA."),
  component: Pagina,
});

function Pagina() {
  const { data: me } = useQuery(meQuery);
  const { data: setores = [] } = useQuery(setoresQuery);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [setor, setSetor] = useState("");
  const [status, setStatus] = useState("todos");
  const { data: minhas = [], isLoading } = useQuery({ ...conferenciasQuery({ somenteMinhas: me?.id ?? "" }), enabled: !!me });
  const { data: avisos = [] } = useQuery(avisosQuery(me?.id));

  const iniciar = useMutation({
    mutationFn: async ({ setorId, pendente }: { setorId: string; pendente?: string }) => {
      const { data, error } = await supabase.rpc("iniciar_conferencia", pendente ? { p_setor: setorId, p_pendente: pendente } : { p_setor: setorId });
      if (error) throw error;
      return data as string;
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ["conferencias"] });
      navigate({ to: "/conferencias/$id", params: { id } });
    },
    onError: (e) => toast.error(erroMsg(e)),
  });

  async function marcarLido(id?: string) {
    const q = supabase.from("notificacoes_internas").update({ lida: true }).eq("user_id", me!.id);
    const { error } = id ? await q.eq("id", id) : await q.eq("lida", false);
    if (error) toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["avisos"] });
  }

  const pendentes = minhas.filter((c) => c.status === "pendente");
  const andamento = minhas.filter((c) => c.status === "em_andamento");
  const lista = minhas.filter((c) => status === "todos" || c.status === status);
  const naoLidos = avisos.filter((a) => !a.lida);

  return (
    <>
      <PageHeader titulo="Comprovação de Conferência" descricao="Escolha o setor, fotografe as prateleiras e finalize a conferência." />
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Painel titulo="Nova conferência">
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Setor que você está conferindo</Label>
              <Select value={setor} onValueChange={setSetor}>
                <SelectTrigger aria-label="Setor"><SelectValue placeholder="Selecione o setor" /></SelectTrigger>
                <SelectContent>{setores.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button className="w-full h-12 text-base" disabled={!setor || iniciar.isPending} onClick={() => iniciar.mutate({ setorId: setor })}>
              {iniciar.isPending ? <Loader2 className="animate-spin" /> : <Camera />} Iniciar conferência
            </Button>
            {andamento.length > 0 && (
              <div className="space-y-2 border-t pt-3">
                <p className="text-sm font-semibold">Em andamento</p>
                {andamento.map((c) => (
                  <Link key={c.id} to="/conferencias/$id" params={{ id: c.id }} className="flex items-center justify-between rounded-lg border p-3 hover:bg-muted">
                    <span><b>{c.setor_nome}</b><span className="block text-xs text-muted-foreground">Iniciada {formatarDataHora(c.iniciada_em)}</span></span>
                    <span className="flex items-center gap-1 text-sm text-primary font-semibold">Continuar <ChevronRight className="size-4" /></span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </Painel>
        <Painel titulo={`Avisos${naoLidos.length ? ` (${naoLidos.length})` : ""}`} acoes={naoLidos.length > 0 && <Button size="sm" variant="ghost" onClick={() => marcarLido()}><CheckCheck /> Marcar todos como lidos</Button>}>
          {pendentes.length > 0 && (
            <div className="mb-3 space-y-2">
              {pendentes.map((c) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-alerta/40 bg-alerta-soft/50 p-3">
                  <div className="text-sm">
                    <p className="font-semibold">Conferência solicitada: {c.setor_nome}</p>
                    {c.observacao_gestor && <p className="text-muted-foreground">{c.observacao_gestor}</p>}
                  </div>
                  <Button size="sm" disabled={iniciar.isPending} onClick={() => iniciar.mutate({ setorId: c.setor_id, pendente: c.id })}><Play /> Iniciar</Button>
                </div>
              ))}
            </div>
          )}
          {avisos.length === 0 && pendentes.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">Nenhum aviso.</p>
          ) : (
            <ul className="space-y-2">
              {avisos.slice(0, 8).map((a) => (
                <li key={a.id} className={`rounded-lg border p-3 text-sm ${a.lida ? "opacity-70" : "bg-primary-soft/40"}`}>
                  <div className="flex items-start gap-2">
                    <Bell className="size-4 mt-0.5 text-primary shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold">{a.titulo}</p>
                      <p className="text-muted-foreground break-words">{a.mensagem}</p>
                      <p className="text-xs text-muted-foreground mt-1">{formatarDataHora(a.created_at)}</p>
                      <div className="mt-1 flex gap-3">
                        {a.conferencia_id && <Link to="/conferencias/$id" params={{ id: a.conferencia_id }} className="text-primary font-semibold text-xs" onClick={() => !a.lida && marcarLido(a.id)}>Abrir conferência</Link>}
                        {!a.lida && <button className="text-xs text-muted-foreground hover:underline" onClick={() => marcarLido(a.id)}>Marcar como lido</button>}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Painel>
      </div>

      <Painel titulo="Minhas conferências" className="mt-4" acoes={
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-52" aria-label="Filtrar situação"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas as situações</SelectItem>
            {STATUS_LISTA.map((s) => <SelectItem key={s} value={s}>{STATUS_CONF[s].label}</SelectItem>)}
          </SelectContent>
        </Select>
      }>
        {isLoading ? <div className="py-8 flex justify-center"><Loader2 className="animate-spin text-primary" /></div> : lista.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">Nenhuma conferência ainda.</p>
        ) : (
          <ul className="divide-y">
            {lista.map((c) => (
              <li key={c.id}>
                <Link to="/conferencias/$id" params={{ id: c.id }} className="flex items-center gap-3 py-3 hover:bg-muted/50 px-1 rounded">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold">{c.setor_nome}</p>
                    <p className="text-xs text-muted-foreground">{formatarDataHora(c.iniciada_em ?? c.created_at)}{c.finalizada_em ? ` → ${formatarDataHora(c.finalizada_em)}` : ""}</p>
                  </div>
                  <StatusConfBadge status={c.status} />
                  <ChevronRight className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Painel>
    </>
  );
}
