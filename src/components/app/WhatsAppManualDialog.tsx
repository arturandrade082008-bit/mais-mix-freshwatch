import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { responsaveisQuery } from "@/lib/gestao";
import { erroMsg } from "@/lib/dados";
import { linkWhatsapp, montarMensagem, formatarTelefone } from "@/lib/whatsapp-mensagem";
import type { VLote } from "@/lib/tipos";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export function WhatsAppManualDialog({ lote, onClose }: { lote: VLote | null; onClose: () => void }) {
  const { data: responsaveis = [], isPending, error } = useQuery({ ...responsaveisQuery, enabled: !!lote });
  const [responsavelId, setResponsavelId] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const qc = useQueryClient();
  const ativos = responsaveis.filter((r) => r.ativo);
  const responsavel = ativos.find((r) => r.id === responsavelId);
  const mensagem = lote ? montarMensagem({ produto: lote.produto_nome, marca: lote.marca, quantidade: Number(lote.quantidade), unidade: lote.unidade_medida, validade: lote.data_validade, dias: lote.dias_restantes, setor: lote.setor_nome, responsavelCadastro: lote.criado_por_nome }) : "";

  async function abrir() {
    if (!lote || !responsavel || ocupado) return;
    const url = linkWhatsapp(responsavel.telefone, mensagem);
    // Reserve the tab during the click, before the asynchronous durable write.
    const janela = window.open("about:blank", "_blank");
    if (!janela) { toast.error("Permita a abertura de uma nova janela para abrir o WhatsApp."); return; }
    janela.opener = null;
    setOcupado(true);
    try {
      const { error: erro } = await supabase.from("whatsapp_aberturas").insert({ lote_id: lote.id, responsavel_id: responsavel.id, responsavel_nome: responsavel.nome, telefone: responsavel.telefone, produto_nome: lote.produto_nome, mensagem });
      if (erro) throw erro;
      janela.location.href = url;
      await qc.invalidateQueries({ queryKey: ["whatsapp-aberturas"] });
      toast.success("Abertura solicitada. O envio ainda não está confirmado.");
      onClose();
    } catch (e) {
      janela.close();
      toast.error("Não foi possível registrar o alerta: " + erroMsg(e));
    } finally { setOcupado(false); }
  }
  return <Dialog open={!!lote} onOpenChange={(v) => { if (!v && !ocupado) onClose(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogHeader><DialogTitle>Enviar alerta pelo WhatsApp</DialogTitle><DialogDescription>Envio manual · sem confirmação de entrega</DialogDescription></DialogHeader>
      <Label htmlFor="whatsapp-destinatario">Responsável que receberá o alerta</Label>
      <Select value={responsavelId} onValueChange={setResponsavelId}>
        <SelectTrigger id="whatsapp-destinatario"><SelectValue placeholder="Escolher responsável" /></SelectTrigger>
        <SelectContent>{ativos.map((r) => <SelectItem key={r.id} value={r.id}>{r.nome} · {formatarTelefone(r.telefone)}</SelectItem>)}</SelectContent>
      </Select>
      {isPending && <p className="text-sm text-muted-foreground">Carregando responsáveis…</p>}
      {error && <p className="text-sm text-destructive">Não foi possível carregar os responsáveis.</p>}
      {!isPending && !error && !ativos.length && <p className="text-sm text-muted-foreground">Nenhum responsável ativo cadastrado. Solicite o cadastro ao administrador.</p>}
      <p className="whitespace-pre-wrap break-words text-sm bg-muted p-3 rounded-md">{mensagem}</p>
      <Button className="h-auto min-h-10 whitespace-normal" disabled={!responsavel || ocupado} onClick={abrir}><MessageCircle />{ocupado ? "Registrando…" : "Enviar alerta pelo WhatsApp"}</Button>
    </DialogContent>
  </Dialog>;
}