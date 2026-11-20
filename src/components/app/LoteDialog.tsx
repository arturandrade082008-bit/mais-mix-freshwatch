import { useServerFn } from "@tanstack/react-start";
import { verificarImediato } from "@/lib/whatsapp.functions";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { erroMsg } from "@/lib/dados";
import { hojeSP } from "@/lib/validade";
import type { VLote } from "@/lib/tipos";
import { dataValida } from "@/lib/produtos";

export interface LoteForm {
  codigo_lote: string;
  data_fabricacao: string;
  data_validade: string;
  quantidade: string;
  observacoes: string;
}

export const loteVazio: LoteForm = { codigo_lote: "", data_fabricacao: "", data_validade: "", quantidade: "", observacoes: "" };

export function validarLote(f: LoteForm, criando: boolean): string | null {
  if (!f.data_validade) return "Informe a data de validade.";
  const hoje = hojeSP();
  if (!dataValida(f.data_validade) || f.data_validade < "2000-01-01" || f.data_validade > "2100-12-31") return "Data de validade inválida.";
  if (f.data_fabricacao) {
    if (!dataValida(f.data_fabricacao)) return "Data de fabricação inválida.";
    if (f.data_fabricacao > f.data_validade) return "A fabricação não pode ser depois da validade.";
    if (f.data_fabricacao > hoje) return "A data de fabricação não pode estar no futuro.";
  }
  const q = Number(f.quantidade.replace(",", "."));
  if (!f.quantidade.trim() || !Number.isFinite(q)) return "Informe a quantidade.";
  if (q < 0 || (criando && q === 0)) return "A quantidade deve ser maior que zero.";
  if (q > 1_000_000) return "Quantidade muito alta.";
  return null;
}

export function CamposLote({ f, setF, unidade }: { f: LoteForm; setF: (f: LoteForm) => void; unidade: string }) {
  const vencido = f.data_validade && f.data_validade < hojeSP();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label>Data de validade *</Label>
        <Input type="date" value={f.data_validade} onChange={(e) => setF({ ...f, data_validade: e.target.value })} />
        {vencido && <p className="text-xs font-medium text-destructive">Atenção: esta data já passou (lote vencido).</p>}
      </div>
      <div className="space-y-1.5">
        <Label>Quantidade * ({unidade})</Label>
        <Input inputMode="decimal" value={f.quantidade} onChange={(e) => setF({ ...f, quantidade: e.target.value })} placeholder="0" />
      </div>
      <div className="space-y-1.5">
        <Label>Data de fabricação (opcional)</Label>
        <Input type="date" value={f.data_fabricacao} max={hojeSP()} onChange={(e) => setF({ ...f, data_fabricacao: e.target.value })} />
      </div>
      <div className="space-y-1.5">
        <Label>Código do lote (opcional)</Label>
        <Input value={f.codigo_lote} onChange={(e) => setF({ ...f, codigo_lote: e.target.value })} maxLength={40} />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label>Observações do lote</Label>
        <Textarea rows={2} value={f.observacoes} onChange={(e) => setF({ ...f, observacoes: e.target.value })} maxLength={500} />
      </div>
    </div>
  );
}

export function loteParaBanco(f: LoteForm) {
  return {
    codigo_lote: f.codigo_lote.trim() || null,
    data_fabricacao: f.data_fabricacao || null,
    data_validade: f.data_validade,
    quantidade: Number(f.quantidade.replace(",", ".")),
    observacoes: f.observacoes.trim() || null,
  };
}

export function LoteDialog({
  open, onOpenChange, produto, lote,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  produto: { id: string; nome: string; unidade_medida: string };
  lote?: VLote | null;
}) {
  const qc = useQueryClient();
  const [f, setF] = useState<LoteForm>(loteVazio);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!open) return;
    setF(
      lote
        ? {
            codigo_lote: lote.codigo_lote ?? "",
            data_fabricacao: lote.data_fabricacao ?? "",
            data_validade: lote.data_validade,
            quantidade: String(Number(lote.quantidade)),
            observacoes: lote.observacoes ?? "",
          }
        : loteVazio,
    );
  }, [open, lote]);

  const verificarFn = useServerFn(verificarImediato);
  async function salvar() {
    const erro = validarLote(f, !lote);
    if (erro) { toast.error(erro); return; }
    setSalvando(true);
    try {
      const dados = loteParaBanco(f);
      const r = lote
        ? await supabase.from("lotes").update(dados).eq("id", lote.id).select("id")
        : await supabase.from("lotes").insert({ ...dados, produto_id: produto.id }).select("id");
      if (r.error) throw r.error;
      if (!r.data?.length) throw new Error("Você não tem permissão para alterar este lote.");
      verificarFn().catch(() => {});
      toast.success(lote ? "Lote atualizado." : "Novo lote cadastrado.");
      qc.invalidateQueries();
      onOpenChange(false);
    } catch (e) {
      toast.error(erroMsg(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{lote ? "Editar lote" : "Adicionar novo lote"}</DialogTitle>
          <DialogDescription>{produto.nome}</DialogDescription>
        </DialogHeader>
        <CamposLote f={f} setF={setF} unidade={produto.unidade_medida} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando}>{salvando && <Loader2 className="animate-spin" />} Salvar lote</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
