import { useEffect, useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function BarcodeScanner({ open, onOpenChange, onDetect }: { open: boolean; onOpenChange: (v: boolean) => void; onDetect: (codigo: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [iniciando, setIniciando] = useState(true);

  useEffect(() => {
    if (!open) return;
    let parar: (() => void) | undefined;
    let cancelado = false;
    setErro(null);
    setIniciando(true);
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        if (cancelado || !videoRef.current) return;
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: "environment" } } },
          videoRef.current,
          (result) => {
            if (result && !cancelado) {
              cancelado = true;
              controls.stop();
              if (navigator.vibrate) navigator.vibrate(120);
              onDetect(result.getText());
              onOpenChange(false);
            }
          },
        );
        parar = () => controls.stop();
        if (cancelado) controls.stop();
        setIniciando(false);
      } catch (e) {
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
  }, [open, onDetect, onOpenChange]);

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
        {erro && <p className="text-sm text-destructive">{erro}</p>}
        <Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button>
      </DialogContent>
    </Dialog>
  );
}
