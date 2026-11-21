import { useQuery } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { setoresQuery } from "@/lib/dados";
import { UNIDADES } from "@/lib/constants";
import { BarcodeScanner } from "./BarcodeScanner";

export interface ProdutoFormDados {
  nome: string;
  marca: string;
  categoria: string;
  ean: string;
  unidade_medida: string;
  setor_id: string;
  observacoes: string;
  custo_unitario?: string;
}

export const produtoVazio: ProdutoFormDados = { nome: "", marca: "", categoria: "", ean: "", unidade_medida: "un", setor_id: "", observacoes: "" };

export function validarProduto(f: ProdutoFormDados): string | null {
  if (f.nome.trim().length < 2) return "Informe o nome do produto.";
  if (!f.marca.trim()) return "Informe a marca.";
  if (!f.categoria.trim()) return "Informe a categoria.";
  if (!/^[0-9]{3,14}$/.test(f.ean.trim())) return "Código de barras inválido (somente números, até 14 dígitos).";
  if (!f.setor_id) return "Selecione o setor.";
  const c = (f.custo_unitario ?? "").replace(",", ".").trim();
  if (c && (!/^\d+(\.\d{1,2})?$/.test(c) || Number(c) > 1_000_000)) return "Custo unitário inválido (ex.: 4,90).";
  return null;
}

export function produtoParaBanco(f: ProdutoFormDados) {
  return {
    nome: f.nome.trim(),
    marca: f.marca.trim(),
    categoria: f.categoria.trim(),
    ean: f.ean.trim(),
    unidade_medida: f.unidade_medida,
    setor_id: f.setor_id,
    observacoes: f.observacoes.trim() || null,
    custo_unitario: (f.custo_unitario ?? "").trim() ? Number((f.custo_unitario ?? "").replace(",", ".")) : null,
  };
}

export function ProdutoCampos({ f, setF, eanBloqueado }: { f: ProdutoFormDados; setF: (f: ProdutoFormDados) => void; eanBloqueado?: boolean }) {
  const { data: setores = [] } = useQuery(setoresQuery);
  const [scan, setScan] = useState(false);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5 sm:col-span-2">
        <Label>Nome do produto *</Label>
        <Input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} maxLength={150} placeholder="Ex.: Maionese Hellmann's 500g" />
      </div>
      <div className="space-y-1.5">
        <Label>Marca *</Label>
        <Input value={f.marca} onChange={(e) => setF({ ...f, marca: e.target.value })} maxLength={100} />
      </div>
      <div className="space-y-1.5">
        <Label>Categoria *</Label>
        <Input value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })} maxLength={100} placeholder="Ex.: Condimentos" />
      </div>
      <div className="space-y-1.5">
        <Label>Código de barras (EAN) *</Label>
        <div className="flex gap-2">
          <Input inputMode="numeric" value={f.ean} disabled={eanBloqueado} onChange={(e) => setF({ ...f, ean: e.target.value.replace(/\D/g, "") })} maxLength={14} />
          {!eanBloqueado && <Button type="button" variant="outline" size="icon" onClick={() => setScan(true)} aria-label="Ler com a câmera"><Camera /></Button>}
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Setor *</Label>
        <Select value={f.setor_id} onValueChange={(v) => setF({ ...f, setor_id: v })}>
          <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
          <SelectContent>{setores.map((s) => <SelectItem key={s.id} value={s.id}>{s.nome}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Unidade de medida *</Label>
        <Select value={f.unidade_medida} onValueChange={(v) => setF({ ...f, unidade_medida: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{UNIDADES.map((u) => <SelectItem key={u.v} value={u.v}>{u.l}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label>Custo unitário (R$)</Label>
        <Input inputMode="decimal" value={f.custo_unitario ?? ""} onChange={(e) => setF({ ...f, custo_unitario: e.target.value.replace(/[^0-9.,]/g, "") })} placeholder="Opcional – usado no valor das perdas" />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label>Observações</Label>
        <Textarea rows={2} value={f.observacoes} onChange={(e) => setF({ ...f, observacoes: e.target.value })} maxLength={1000} />
      </div>
      <BarcodeScanner open={scan} onOpenChange={setScan} onDetect={(c) => setF({ ...f, ean: c.replace(/\D/g, "").slice(0, 14) })} />
    </div>
  );
}
