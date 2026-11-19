import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, RefreshCw } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizarEAN } from "@/lib/produtos";

export function BarcodeScanner({ open, onOpenChange, onDetect }: { open: boolean; onOpenChange: (v: boolean) => void; onDetect: (codigo: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [iniciando, setIniciando] = useState(true);
  const [codigo, setCodigo] = useState("");
  const [tentativa, setTentativa] = useState(0);
  const callbacks = useRef({ onDetect, onOpenChange });
  callbacks.current = { onDetect, onOpenChange };

  useEffect(() => {
    if (!open) return;
    let parar: (() => void) | undefined;
    let cancelado = false;
    let detectado = false;
    setErro(null);
    setIniciando(true);
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Câmera indisponível");
        const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128, BarcodeFormat.ITF]);
        hints.set(DecodeHintType.TRY_HARDER, true);
        const reader = new BrowserMultiFormatReader(hints);
        if (cancelado || !videoRef.current) return;
        const controls = await reader.decodeFromConstraints(
          { audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } },
          videoRef.current,
          (result, _error, controls) => {
            if (result && !cancelado && !detectado) {
              detectado = true;
              controls.stop();
              if (navigator.vibrate) navigator.vibrate(120);
              callbacks.current.onDetect(result.getText());
              callbacks.current.onOpenChange(false);
            }
          },
        );
        parar = () => controls.stop();
        if (cancelado || detectado) controls.stop();
        if (!cancelado) setIniciando(false);
      } catch (e) {
        if (cancelado) return;
        setIniciando(false);
        const nome = e instanceof Error ? e.name : "";
        setErro(
          nome === "NotAllowedError"
            ? "Permissão da câmera negada. Libere o acesso à câmera no navegador."
            : "Não foi possível abrir a câmera neste aparelho. Digite o código manualmente.",
        );
      }
    })();
    return () => {
      cancelado = true;
      parar?.();
    };
  }, [open, tentativa]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Camera className="size-5" /> Ler código de barras</DialogTitle>
          <DialogDescription>Aponte a câmera para o código de barras do produto.</DialogDescription>
        </DialogHeader>
        <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-foreground">
          <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-alerta shadow-[0_0_12px] shadow-alerta" />
          {iniciando && !erro && <div className="absolute inset-0 grid place-items-center text-primary-foreground"><Loader2 className="animate-spin" /></div>}
        </div>
        {erro && <><p className="text-sm text-destructive">{erro}</p><Button variant="outline" onClick={() => setTentativa((v) => v + 1)}><RefreshCw /> Tentar câmera novamente</Button></>}
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!/^[0-9]{3,14}$/.test(codigo)) return; callbacks.current.onOpenChange(false); callbacks.current.onDetect(codigo); setCodigo(""); }}>
          <Input aria-label="Código de barras manual" placeholder="Digitar código de barras" inputMode="numeric" maxLength={14} value={codigo} onChange={(e) => setCodigo(normalizarEAN(e.target.value))} />
          <Button type="submit" disabled={!/^[0-9]{3,14}$/.test(codigo)}>Verificar</Button>
        </form>
        <Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button>
      </DialogContent>
    </Dialog>
  );
}
