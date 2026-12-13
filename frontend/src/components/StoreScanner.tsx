import { useEffect, useRef, useState } from "react";
import { ArrowLeft, IconScan } from "./icons";
import { tt } from "../i18n";

export function StoreScanner({ onScan, onCancel }: { onScan: (text: string) => boolean; onCancel: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const callback = useRef(onScan);
  const [status, setStatus] = useState<"starting" | "active" | "unavailable">("starting");
  const [invalid, setInvalid] = useState(false);
  useEffect(() => { callback.current = onScan; }, [onScan]);

  useEffect(() => {
    let active = true;
    let stream: MediaStream | undefined;
    let timer = 0;
    const stop = () => {
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };

    async function start() {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const element = video.current;
      if (!context || !element || !navigator.mediaDevices?.getUserMedia) throw new Error("Camera unavailable");
      const { default: jsQR } = await import("jsqr");
      if (!active) return;
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" } } });
      if (!active) { stop(); return; }
      element.srcObject = stream;
      await element.play();
      if (!active) return;
      setStatus("active");
      function scan() {
        if (!active || !element || !context) return;
        if (element.videoWidth && element.videoHeight) {
          const ratio = Math.min(1, 720 / Math.max(element.videoWidth, element.videoHeight));
          const width = Math.round(element.videoWidth * ratio);
          const height = Math.round(element.videoHeight * ratio);
          if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
          }
          context.drawImage(element, 0, 0, width, height);
          const code = jsQR(context.getImageData(0, 0, width, height).data, width, height, { inversionAttempts: "dontInvert" });
          if (code) {
            if (callback.current(code.data)) { stop(); return; }
            setInvalid(true);
          }
        }
        timer = window.setTimeout(scan, 170);
      }
      scan();
    }

    void start().catch(() => {
      stop();
      if (active) setStatus("unavailable");
    });
    return () => { active = false; stop(); };
  }, []);

  return (
    <div className="mb-4 rounded-2xl border border-mist bg-white p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="inline-flex items-center gap-2 text-sm font-bold"><IconScan size={17} aria-hidden />{tt("Escáner de tienda")}</p>
        <button className="btn-ghost inline-flex min-h-10 items-center gap-1 px-3 text-xs" onClick={onCancel}><ArrowLeft size={14} aria-hidden />{tt("Volver")}</button>
      </div>
      <video ref={video} autoPlay muted playsInline className={`aspect-video w-full rounded-xl bg-ink object-contain ${status !== "active" ? "hidden" : ""}`} />
      <p className="mt-2 text-xs text-slate" role="status">
        {status === "unavailable" ? tt("No se pudo abrir la cámara. Pega el enlace de cobro.")
          : status === "starting" ? tt("Permite el acceso a la cámara para escanear.")
            : invalid ? tt("Usa un QR de tienda generado en este sitio.") : tt("Coloca el QR dentro de la cámara.")}
      </p>
    </div>
  );
}
