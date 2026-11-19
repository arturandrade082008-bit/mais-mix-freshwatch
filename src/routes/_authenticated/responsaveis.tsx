import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Pencil, Trash2, Save, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { responsaveisQuery } from "@/lib/gestao";
import { meQuery, setoresQuery, configQuery, erroMsg } from "@/lib/dados";
import { supabase } from "@/integrations/supabase/client";
import { paginaHead } from "@/lib/seo";
import { normalizarTelefone, formatarTelefone, linkWhatsapp } from "@/lib/whatsapp-mensagem";
import { rotuloEtapa } from "@/lib/validade";
import { PageHeader, Vazio } from "@/components/app/ui";
import { SemPermissao } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
export const Route = createFileRoute("/_authenticated/responsaveis")({
  head: () =>
    paginaHead(
      "Responsáveis pelo WhatsApp",
      "Destinatários, setores e etapas dos alertas de validade.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(responsaveisQuery),
  component: Pagina,
});
const vazio = {
  id: "",
  nome: "",
  telefone: "",
  setor_id: "todos",
  etapas: [30, 15, 7, 3, 0, -1],
  ativo: true,
};
function Pagina() {
  const { data: rows } = useSuspenseQuery(responsaveisQuery);
  const { data: me } = useQuery(meQuery);
  const { data: setores = [] } = useQuery(setoresQuery);
  const { data: cfg } = useQuery(configQuery);
  const qc = useQueryClient();
  const [f, setF] = useState(vazio),
    [aberto, setAberto] = useState(false),
    [ocupado, setOcupado] = useState(false),
    [remover, setRemover] = useState("");
  if (!me?.isAdmin) return <SemPermissao />;
  async function salvar() {
    const telefone = normalizarTelefone(f.telefone);
    if (!telefone) {
      toast.error("Informe um WhatsApp válido com DDD.");
      return;
    }
    if (f.nome.trim().length < 3 || !f.etapas.length) {
      toast.error("Informe nome e pelo menos uma etapa.");
      return;
    }
    setOcupado(true);
    try {
      const body = {
        nome: f.nome.trim(),
        telefone,
        setor_id: f.setor_id === "todos" ? null : f.setor_id,
        etapas: f.etapas,
        ativo: f.ativo,
        updated_at: new Date().toISOString(),
      };
      const r = f.id
        ? await supabase.from("whatsapp_responsaveis").update(body).eq("id", f.id)
        : await supabase.from("whatsapp_responsaveis").insert(body);
      if (r.error) throw r.error;
      await qc.invalidateQueries({ queryKey: ["whatsapp-responsaveis"] });
      setAberto(false);
      toast.success("Responsável salvo.");
    } catch (e) {
      toast.error(erroMsg(e));
    } finally {
      setOcupado(false);
    }
  }
  async function excluir() {
    setOcupado(true);
    const { error } = await supabase.from("whatsapp_responsaveis").delete().eq("id", remover);
    setOcupado(false);
    if (error) {
      toast.error(erroMsg(error));
      return;
    }
    setRemover("");
    qc.invalidateQueries({ queryKey: ["whatsapp-responsaveis"] });
  }
  const etapas = Array.from(new Set([...(cfg?.etapas_alerta ?? [30, 15, 7, 3, 0]), -1])).sort(
    (a, b) => b - a,
  );
  return (
    <>
      <PageHeader
        titulo="Responsáveis pelo WhatsApp"
        acoes={
          <Button
            onClick={() => {
              setF({ ...vazio, etapas: [...etapas] });
              setAberto(true);
            }}
          >
            <Plus /> Novo responsável
          </Button>
        }
      />
      {!rows.length ? (
        <Vazio texto="Nenhum responsável cadastrado." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <article key={r.id} className="border rounded-lg bg-card p-4">
              <div className="flex justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold">{r.nome}</h2>
                  <p className="text-primary font-medium">{formatarTelefone(r.telefone)}</p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {r.ativo ? "Ativo" : "Desativado"}
                </span>
              </div>
              <p className="mt-3 text-sm">
                {setores.find((s) => s.id === r.setor_id)?.nome ?? "Todos os setores"}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {r.etapas.map(rotuloEtapa).join(" · ")}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" asChild>
                  <a href={linkWhatsapp(r.telefone, "Teste de abertura do WhatsApp – Supermercado Mais Mix.")} target="_blank" rel="noopener noreferrer"><MessageCircle /> Testar abertura</a>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setF({ ...r, setor_id: r.setor_id ?? "todos" });
                    setAberto(true);
                  }}
                >
                  <Pencil /> Editar
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  title="Excluir responsável"
                  onClick={() => setRemover(r.id)}
                >
                  <Trash2 />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{f.id ? "Editar responsável" : "Novo responsável"}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              salvar();
            }}
            className="space-y-3"
          >
            <Label htmlFor="resp-nome">Nome do responsável</Label>
            <Input
              id="resp-nome"
              required
              minLength={3}
              maxLength={120}
              value={f.nome}
              onChange={(e) => setF({ ...f, nome: e.target.value })}
            />
            <Label htmlFor="resp-tel">WhatsApp com DDD</Label>
            <Input
              id="resp-tel"
              type="tel"
              required
              value={f.telefone}
              onChange={(e) => setF({ ...f, telefone: e.target.value })}
              placeholder="(11) 98765-4321"
            />
            <Button type="button" variant="outline" disabled={!normalizarTelefone(f.telefone)} onClick={() => window.open(linkWhatsapp(f.telefone, "Teste de abertura do WhatsApp – Supermercado Mais Mix."), "_blank", "noopener,noreferrer")}><MessageCircle /> Testar abertura do WhatsApp</Button>
            <Label className="block">Setor responsável</Label>
            <Select value={f.setor_id} onValueChange={(v) => setF({ ...f, setor_id: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os setores</SelectItem>
                {setores.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Label>Notificações</Label>
            <div className="grid grid-cols-2 gap-3">
              {etapas.map((e) => (
                <Label key={e} className="flex items-center gap-2">
                  <Checkbox
                    checked={f.etapas.includes(e)}
                    onCheckedChange={(v) =>
                      setF({ ...f, etapas: v ? [...f.etapas, e] : f.etapas.filter((x) => x !== e) })
                    }
                  />
                  {rotuloEtapa(e)}
                </Label>
              ))}
            </div>
            <Label className="flex items-center gap-3 py-2">
              <Switch checked={f.ativo} onCheckedChange={(v) => setF({ ...f, ativo: v })} />
              Receber notificações
            </Label>
            <Button type="submit" disabled={ocupado}>
              <Save /> Salvar
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={!!remover} onOpenChange={() => setRemover("")}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir responsável?</DialogTitle>
          </DialogHeader>
          <p>Esse número deixará de receber novos alertas.</p>
          <Button variant="destructive" disabled={ocupado} onClick={excluir}>
            Excluir
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
