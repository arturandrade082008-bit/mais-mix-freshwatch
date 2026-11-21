import { useEffect, useRef, useState } from "react";
import { Camera, Check, Loader2, RotateCcw, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Estado = "iniciando" | "aovivo" | "previa" | "erro";

export function mensagemErroCamera(e: unknown): string {
  const nome = (e as { name?: string })?.name ?? "";
  if (nome === "NotAllowedError" || nome === "SecurityError")
    return "A permissão da câmera foi negada ou está bloqueada. Libere o acesso à câmera nas configurações do navegador (ícone de cadeado na barra de endereço) e tente novamente.";
  if (nome === "NotFoundError" || nome === "OverconstrainedError")
    return "Nenhuma câmera foi encontrada neste dispositivo.";
  if (nome === "NotReadableError" || nome === "AbortError")
    return "A câmera está sendo usada por outro aplicativo ou não pôde ser iniciada. Feche outros apps que usam a câmera e tente novamente.";
  if (nome === "SemSuporte")
    return "Este navegador não permite abrir a câmera aqui. Use o botão “Câmera do aparelho” abaixo.";
  return "Não foi possível abrir a câmera. Use o botão “Câmera do aparelho” abaixo.";
}

export function CameraCaptura({ aberto, onFechar, onConfirmar }: {
  aberto: boolean;
  onFechar: () => void;
  onConfirmar: (arquivo: File) => Promise<void> | void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativoRef = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState<Estado>("iniciando");
  const [erro, setErro] = useState("");
  const [foto, setFoto] = useState<File | null>(null);
  const [previa, setPrevia] = useState("");
  const [salvando, setSalvando] = useState(false);

  function parar() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  async function iniciar() {
    parar();
    setEstado("iniciando");
    setErro("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw { name: "SemSuporte" };
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
      } catch (e) {
        if ((e as { name?: string })?.name === "OverconstrainedError") {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } else throw e;
      }
      streamRef.current = stream;
      const v = videoRef.current;
      if (v) {
        v.srcObject = stream;
        v.setAttribute("playsinline", "true");
        await v.play().catch(() => {});
      }
      setEstado("aovivo");
    } catch (e) {
      setErro(mensagemErroCamera(e));
      setEstado("erro");
    }
  }

  function definirFoto(f: File) {
    parar();
    if (previa) URL.revokeObjectURL(previa);
    setFoto(f);
    setPrevia(URL.createObjectURL(f));
    setEstado("previa");
  }

  function capturar() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const cv = document.createElement("canvas");
    cv.width = v.videoWidth;
    cv.height = v.videoHeight;
    cv.getContext("2d")?.drawImage(v, 0, 0);
    cv.toBlob((b) => {
      if (b) definirFoto(new File([b], `conferencia-${Date.now()}.jpg`, { type: "image/jpeg" }));
    }, "image/jpeg", 0.92);
  }

  function limparPrevia() {
    if (previa) URL.revokeObjectURL(previa);
    setPrevia("");
    setFoto(null);
  }

  useEffect(() => {
    if (aberto) void iniciar();
    else { parar(); limparPrevia(); }
    return parar;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  async function confirmar() {
    if (!foto) return;
    setSalvando(true);
    try {
      await onConfirmar(foto);
      limparPrevia();
      onFechar();
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(o) => { if (!o && !salvando) onFechar(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Tirar foto da conferência</DialogTitle>
          <DialogDescription>Confira a imagem antes de confirmar o envio.</DialogDescription>
        </DialogHeader>
        <input ref={nativoRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1}
          aria-label="Câmera do aparelho"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) definirFoto(f); e.target.value = ""; }} />
        <div className="relative aspect-[3/4] sm:aspect-video w-full overflow-hidden rounded-lg bg-muted">
          <video ref={videoRef} muted playsInline autoPlay aria-label="Visualização da câmera"
            className={`h-full w-full object-cover ${estado === "aovivo" || estado === "iniciando" ? "" : "hidden"}`} />
          {estado === "previa" && previa && <img src={previa} alt="Foto capturada" className="h-full w-full object-contain" />}
          {estado === "iniciando" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="animate-spin text-primary" /> Abrindo câmera… permita o acesso se o navegador pedir.
            </div>
          )}
          {estado === "erro" && <p role="alert" className="absolute inset-0 flex items-center p-4 text-center text-sm text-destructive">{erro}</p>}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {estado === "aovivo" && <Button className="h-12 sm:col-span-2" onClick={capturar}><Camera /> Capturar</Button>}
          {estado === "previa" && (
            <>
              <Button variant="outline" className="h-12" disabled={salvando} onClick={() => { limparPrevia(); void iniciar(); }}><RotateCcw /> Tirar novamente</Button>
              <Button className="h-12" disabled={salvando} onClick={confirmar}>{salvando ? <Loader2 className="animate-spin" /> : <Check />} Confirmar foto</Button>
            </>
          )}
          {estado === "erro" && <Button variant="outline" className="h-12" onClick={() => void iniciar()}><RotateCcw /> Tentar novamente</Button>}
          {estado !== "previa" && (
            <Button variant="outline" className={`h-12 ${estado === "erro" ? "" : "sm:col-span-2"}`} onClick={() => nativoRef.current?.click()}><Smartphone /> Câmera do aparelho</Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
