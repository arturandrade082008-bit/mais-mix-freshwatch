import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { MOTIVO_LABEL, MOTIVOS, type Motivo } from "@/lib/constants";
import { erroMsg } from "@/lib/dados";
import { formatarData, formatarQtd, hojeSP } from "@/lib/validade";
import type { VLote } from "@/lib/tipos";

export function ProvidenciaDialog({ lote, onOpenChange }: { lote: VLote | null; onOpenChange: (v: boolean) => void }) {
  const qc = useQueryClient();
  const [motivo, setMotivo] = useState<Motivo>("vencido");
  const [qtd, setQtd] = useState("");
  const [data, setData] = useState(hojeSP());
  const [obs, setObs] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!lote) return;
    setMotivo(lote.dias_restantes < 0 ? "vencido" : "proximo_retirado");
    setQtd(String(Number(lote.quantidade)));
    setData(hojeSP());
    setObs("");
  }, [lote]);

  async function salvar() {
    if (!lote) return;
    const q = Number(qtd.replace(",", "."));
    if (Number.isNaN(q) || q < 0) { toast.error("Quantidade inválida."); return; }
    if (q > Number(lote.quantidade)) { toast.error("A quantidade retirada é maior que a disponível no lote."); return; }
    if (!data || data > hojeSP()) { toast.error("A data não pode estar no futuro."); return; }
    if (q === 0 && !obs.trim()) { toast.error("Sem retirada de quantidade, descreva a providência nas observações."); return; }
    setSalvando(true);
    try {
      const { error } = await supabase.from("providencias").insert({
        lote_id: lote.id,
        quantidade: q,
        motivo,
        data,
        observacoes: obs.trim() || null,
      });
      if (error) throw error;
      toast.success(q > 0 ? "Baixa registrada e quantidade atualizada." : "Providência registrada.");
      qc.invalidateQueries();
      onOpenChange(false);
    } catch (e) {
      toast.error(erroMsg(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={!!lote} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar providência / perda</DialogTitle>
          <DialogDescription>
            {lote && `${lote.produto_nome} · validade ${formatarData(lote.data_validade)} · disponível ${formatarQtd(lote.quantidade, lote.unidade_medida)}`}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Motivo</Label>
            <Select value={motivo} onValueChange={(v) => setMotivo(v as Motivo)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{MOTIVOS.map((m) => <SelectItem key={m} value={m}>{MOTIVO_LABEL[m]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Quantidade retirada ({lote?.unidade_medida})</Label>
            <Input inputMode="decimal" value={qtd} onChange={(e) => setQtd(e.target.value)} />
            <p className="text-xs text-muted-foreground">Use 0 se não houve retirada (ex.: produto em promoção).</p>
          </div>
          <div className="space-y-1.5">
            <Label>Data</Label>
            <Input type="date" value={data} max={hojeSP()} onChange={(e) => setData(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Observações</Label>
            <Textarea rows={3} value={obs} onChange={(e) => setObs(e.target.value)} maxLength={500} placeholder="O que foi feito com o produto?" />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">O funcionário responsável é registrado automaticamente com o seu usuário.</p>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button variant="destructive" onClick={salvar} disabled={salvando}>{salvando && <Loader2 className="animate-spin" />} Registrar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
