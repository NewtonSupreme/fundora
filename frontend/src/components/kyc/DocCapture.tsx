import { useEffect, useRef, useState } from "react";

import { tt } from "../../i18n";
import type { DocType } from "../../lib/kyc";
import { coverToVideo, type DocIssue, docIssue, grey, motion, type Quality, quality } from "../../lib/vision";
import { AlertTriangle as Warning, Camera, CheckCircle2, ImageSquare, Loader2, RotateCcw } from "../icons";
import { buzz, readFile, useCamera } from "./camera";
import { hasFace } from "./faceModel";

// The document, photographed with the live camera: a frame the size of the
// card, and the picture is taken by itself once it is sharp, evenly lit, free
// of reflections and held still. A shutter button and an upload stay
// available for when that doesn't happen.

export type DocShot = { url: string; quality: Quality | null; face: boolean | null; sample: boolean };

/** Card proportions: ID-1 (cédula) and the passport's data page. */
const RATIO: Record<DocType, number> = { cedula: 85.6 / 54, pasaporte: 125 / 88 };
const AW = 320;
const GOOD_FRAMES = 4;

const ISSUE: Record<DocIssue, string> = {
  dark: tt("Necesitamos más luz"),
  bright: tt("Hay demasiada luz"),
  empty: tt("Coloca el documento dentro del marco"),
  glare: tt("Hay un reflejo: inclínalo un poco"),
  blur: tt("Está borroso: acércalo y enfoca"),
  moving: tt("No te muevas…"),
};

function analyse(src: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, c: HTMLCanvasElement) {
  const ah = Math.round(AW * (sh / sw));
  c.width = AW;
  c.height = ah;
  const g2 = c.getContext("2d", { willReadFrequently: true })!;
  g2.drawImage(src, sx, sy, sw, sh, 0, 0, AW, ah);
  const g = grey(g2.getImageData(0, 0, AW, ah));
  return { g, q: quality(g, AW, ah) };
}

export function DocCapture({ type, side, onDone }: { type: DocType; side: "front" | "back"; onDone: (s: DocShot) => void }) {
  const [attempt, setAttempt] = useState(0);
  const [shot, setShot] = useState<DocShot | null>(null);
  const [checking, setChecking] = useState(false);
  const [issue, setIssue] = useState<DocIssue | "starting" | null>("starting");
  const [good, setGood] = useState(0);
  const [flash, setFlash] = useState(false);
  const { video, state } = useCamera("environment", attempt);
  const view = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const ratio = RATIO[type];
  const title = side === "back" ? tt("Reverso de tu cédula") : type === "cedula" ? tt("Frente de tu cédula") : tt("Página de datos del pasaporte");

  const finish = async (url: string, q: Quality | null, sample = false) => {
    buzz(40);
    setFlash(true);
    window.setTimeout(() => setFlash(false), 380);
    setShot({ url, quality: q, face: null, sample });
    if (side === "front" && !sample) {
      setChecking(true);
      const face = await hasFace(url);
      setShot((s) => (s && s.url === url ? { ...s, face } : s));
      setChecking(false);
    }
  };

  /** The frame's box in the video's own pixels. */
  const region = () => {
    const v = video.current!;
    const r = view.current!.getBoundingClientRect();
    const b = box.current!.getBoundingClientRect();
    return coverToVideo({ x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height }, { w: r.width, h: r.height }, { w: v.videoWidth, h: v.videoHeight });
  };

  const capture = (q: Quality | null) => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const { x, y, w, h } = region();
    // A little margin around the frame, so the edges of the card are kept.
    const mx = w * 0.04;
    const my = h * 0.04;
    const sx = Math.max(0, x - mx);
    const sy = Math.max(0, y - my);
    const sw = Math.min(v.videoWidth - sx, w + 2 * mx);
    const sh = Math.min(v.videoHeight - sy, h + 2 * my);
    const out = document.createElement("canvas");
    const scale = Math.min(1, 1600 / sw);
    out.width = Math.round(sw * scale);
    out.height = Math.round(sh * scale);
    out.getContext("2d")!.drawImage(v, sx, sy, sw, sh, 0, 0, out.width, out.height);
    void finish(out.toDataURL("image/jpeg", 0.9), q);
  };

  // The live check, a few times a second.
  useEffect(() => {
    if (state !== "live" || shot) return;
    const c = document.createElement("canvas");
    let prev: Float32Array | null = null;
    let streak = 0;
    let last: Quality | null = null;
    const id = window.setInterval(() => {
      const v = video.current;
      if (!v || !v.videoWidth || !box.current || !view.current) return;
      const { x, y, w, h } = region();
      const { g, q } = analyse(v, Math.max(0, x), Math.max(0, y), Math.min(w, v.videoWidth), Math.min(h, v.videoHeight), c);
      const moved = prev ? motion(prev, g) : Infinity;
      prev = g;
      last = q;
      const bad = docIssue(q, moved);
      streak = bad ? 0 : streak + 1;
      setIssue(bad);
      setGood(streak);
      if (streak >= GOOD_FRAMES) {
        window.clearInterval(id);
        capture(last);
      }
    }, 140);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, shot]);

  const upload = async (f?: File) => {
    if (!f) return;
    const url = await readFile(f);
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => undefined);
    const { q } = analyse(img, 0, 0, img.naturalWidth || 1, img.naturalHeight || 1, document.createElement("canvas"));
    void finish(url, q);
  };

  const sample = () => void finish(sampleDocument(type, side, ratio), null, true);

  // ---- review ----
  if (shot) {
    const q = shot.quality;
    const ok = (v: boolean) => (v ? "text-neon" : "text-[#ffb547]");
    const checks = shot.sample
      ? [{ label: tt("Documento de ejemplo"), ok: true }]
      : [
          { label: tt("Nítida"), ok: !q || q.sharp >= 60 },
          { label: tt("Sin reflejos"), ok: !q || q.glare <= 0.02 },
          { label: tt("Bien iluminada"), ok: !q || (q.lum >= 55 && q.lum <= 215) },
          ...(side === "front" ? [{ label: checking ? tt("Buscando la foto del titular…") : shot.face === false ? tt("No vemos la foto del titular") : tt("Foto del titular"), ok: shot.face !== false, busy: checking }] : []),
        ];
    return (
      <div className="flex h-full flex-col bg-ink text-white">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 pt-20">
          <p className="text-center font-display text-[24px] font-bold leading-tight">{tt("¿Se lee todo bien?")}</p>
          <p className="mt-1.5 text-center text-[14px] text-white/60">{tt("Revisa que los datos se vean nítidos y completos.")}</p>
          <div className="relative mt-6 w-full max-w-[380px] overflow-hidden rounded-2xl ring-1 ring-white/15" style={{ aspectRatio: String(ratio) }}>
            <img src={shot.url} alt={title} className="kyc-pop h-full w-full object-cover" />
          </div>
          <ul className="mt-5 flex flex-wrap justify-center gap-2" aria-live="polite">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1.5 text-[12.5px] font-semibold">
                {"busy" in c && c.busy ? <Loader2 size={14} className="animate-spin" /> : c.ok ? <CheckCircle2 size={15} className={ok(true)} weight="fill" /> : <Warning size={15} className={ok(false)} weight="fill" />}
                {c.label}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-2.5 px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-6">
          <button onClick={() => onDone(shot)} disabled={checking} className="btn-neon h-[52px] text-[15px] disabled:opacity-60">
            {tt("Usar esta foto")}
          </button>
          <button onClick={() => (setShot(null), setGood(0), setIssue("starting"))} className="inline-flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-semibold text-white/80 hover:text-white">
            <RotateCcw size={16} /> {tt("Repetir")}
          </button>
        </div>
      </div>
    );
  }

  // ---- no camera ----
  if (state === "denied" || state === "none" || state === "error") {
    return (
      <div className="flex h-full flex-col bg-ink px-6 text-white pb-[max(env(safe-area-inset-bottom),20px)] pt-20">
        <div className="flex flex-1 flex-col justify-center">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white/10 text-neon">
            <Camera size={30} />
          </span>
          <h2 className="mt-5 font-display text-[26px] font-bold leading-tight">{state === "denied" ? tt("Permite el acceso a la cámara") : tt("No encontramos una cámara")}</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-white/65">
            {state === "denied"
              ? tt("Tu navegador bloqueó la cámara. Actívala en los permisos del sitio y vuelve a intentarlo, o sube una foto del documento.")
              : tt("Puedes subir una foto clara del documento, tomada de frente y sin reflejos.")}
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          {state === "denied" && (
            <button onClick={() => setAttempt((n) => n + 1)} className="btn-neon h-[52px] text-[15px]">
              {tt("Intentar de nuevo")}
            </button>
          )}
          <button onClick={() => file.current?.click()} className={`${state === "denied" ? "rounded-full border border-white/25 font-bold text-white hover:bg-white/10" : "btn-neon"} h-[52px] text-[15px]`}>
            {tt("Subir una foto")}
          </button>
          <button onClick={sample} className="h-12 text-[14px] font-semibold text-white/65 hover:text-white">
            {tt("Usar documento de ejemplo")}
          </button>
        </div>
        <input ref={file} type="file" accept="image/*" className="sr-only" onChange={(e) => void upload(e.target.files?.[0])} />
      </div>
    );
  }

  // ---- live camera ----
  const ready = issue === null;
  const hint = state === "starting" || issue === "starting" ? tt("Abriendo la cámara…") : ready ? tt("¡Perfecto! No te muevas…") : ISSUE[issue];
  return (
    <div ref={view} className="relative h-full overflow-hidden bg-black text-white">
      <video ref={video} playsInline muted autoPlay className="absolute inset-0 h-full w-full object-cover" />
      {/* The frame: everything around it is dimmed. */}
      <div className="absolute inset-x-0 top-[44%] flex -translate-y-1/2 justify-center px-[6%]">
        <div ref={box} className="relative w-full max-w-[520px] rounded-[18px] shadow-[0_0_0_9999px_rgba(8,12,10,0.66)]" style={{ aspectRatio: String(ratio) }}>
          {(["tl", "tr", "bl", "br"] as const).map((k) => (
            <span
              key={k}
              aria-hidden
              className={`absolute h-9 w-9 border-[3.5px] transition-colors duration-200 ${ready ? "border-neon" : "border-white"} ${
                { tl: "-left-1 -top-1 rounded-tl-[20px] border-b-0 border-r-0", tr: "-right-1 -top-1 rounded-tr-[20px] border-b-0 border-l-0", bl: "-bottom-1 -left-1 rounded-bl-[20px] border-r-0 border-t-0", br: "-bottom-1 -right-1 rounded-br-[20px] border-l-0 border-t-0" }[k]
              }`}
            />
          ))}
          {state === "live" && !ready && <span aria-hidden className="kyc-scan absolute inset-x-3 top-0 h-[2px] rounded-full bg-neon shadow-[0_0_14px_#1ee38a]" />}
          {ready && <span aria-hidden className="absolute inset-0 rounded-[18px] ring-2 ring-neon" style={{ opacity: Math.min(1, good / GOOD_FRAMES) }} />}
          {side === "front" && (
            <span aria-hidden className="absolute bottom-[14%] left-[6%] top-[22%] aspect-[3/4] rounded-xl border-2 border-dashed border-white/35" />
          )}
        </div>
      </div>
      <div className="absolute inset-x-0 top-0 px-6 pt-20 text-center">
        <p className="font-display text-[22px] font-bold leading-tight drop-shadow">{title}</p>
        <p className="mt-1 text-[13.5px] text-white/70">{tt("Apóyalo sobre una superficie oscura y encuádralo en el marco.")}</p>
      </div>
      <div className="absolute inset-x-0 top-[calc(44%+min(47vw,180px))] flex justify-center px-6 md:top-[calc(44%+150px)]">
        <p role="status" aria-live="polite" className={`flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-bold backdrop-blur ${ready ? "bg-neon text-ink" : "bg-white/15 text-white"}`}>
          {state === "starting" || issue === "starting" ? <Loader2 size={15} className="animate-spin" /> : ready ? <CheckCircle2 size={16} weight="fill" /> : null}
          {hint}
        </p>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-8 pb-[max(env(safe-area-inset-bottom),24px)] pt-6">
        <button onClick={() => file.current?.click()} aria-label={tt("Subir una foto")} className="grid h-12 w-12 place-items-center rounded-full bg-white/15 backdrop-blur transition hover:bg-white/25">
          <ImageSquare size={22} />
        </button>
        <button onClick={() => capture(null)} disabled={state !== "live"} aria-label={tt("Tomar foto")} className="grid h-[76px] w-[76px] place-items-center rounded-full border-4 border-white/90 transition active:scale-95 disabled:opacity-40">
          <span className="h-[58px] w-[58px] rounded-full bg-white" />
        </button>
        <button onClick={sample} className="h-12 w-12 text-[11px] font-bold leading-tight text-white/75 hover:text-white">
          {tt("Ejemplo")}
        </button>
      </div>
      {flash && <span aria-hidden className="kyc-flash absolute inset-0 bg-white" />}
      <input ref={file} type="file" accept="image/*" className="sr-only" onChange={(e) => void upload(e.target.files?.[0])} />
    </div>
  );
}

/** A clearly labelled sample document for trying the flow without a real one. */
function sampleDocument(type: DocType, side: "front" | "back", ratio: number): string {
  const w = 1000;
  const h = Math.round(w / ratio);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#e6f6ee");
  grad.addColorStop(1, "#dbe9f7");
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(14,19,17,0.07)";
  for (let i = -h; i < w; i += 18) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + h, h);
    g.stroke();
  }
  g.fillStyle = "#0e1311";
  g.font = "800 34px Poppins, sans-serif";
  g.fillText(tt("DOCUMENTO DE EJEMPLO"), 48, 70);
  g.font = "600 20px Poppins, sans-serif";
  g.fillStyle = "rgba(14,19,17,0.55)";
  g.fillText(type === "cedula" ? tt("Cédula · sin validez") : tt("Pasaporte · sin validez"), 48, 104);
  if (side === "front") {
    g.fillStyle = "rgba(14,19,17,0.14)";
    g.beginPath();
    g.roundRect(48, 140, 230, 300, 18);
    g.fill();
    g.fillStyle = "rgba(14,19,17,0.28)";
    g.beginPath();
    g.arc(163, 250, 58, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(163, 410, 95, 70, 0, Math.PI, 0);
    g.fill();
    const rows = [tt("Apellidos"), tt("Nombres"), tt("Fecha de nacimiento"), tt("Número")];
    rows.forEach((r, i) => {
      g.fillStyle = "rgba(14,19,17,0.45)";
      g.font = "600 18px Poppins, sans-serif";
      g.fillText(r.toUpperCase(), 320, 170 + i * 78);
      g.fillStyle = "rgba(14,19,17,0.22)";
      g.fillRect(320, 184 + i * 78, 420 - i * 40, 22);
    });
    g.fillStyle = "#0e1311";
    g.font = "700 30px ui-monospace, Consolas, monospace";
    g.fillText("V-00.000.000", 320, h - 50);
  } else {
    g.fillStyle = "rgba(14,19,17,0.8)";
    g.font = "600 26px ui-monospace, Consolas, monospace";
    const mrz = ["IDVEN00000000<<<<<<<<<<<<<<<<", "0001011M3001019VEN<<<<<<<<<<<0", "EJEMPLO<<DOCUMENTO<<<<<<<<<<<<"];
    mrz.forEach((l, i) => g.fillText(l, 48, h - 150 + i * 44));
    g.fillStyle = "rgba(14,19,17,0.2)";
    for (let i = 0; i < 46; i++) g.fillRect(48 + i * 14, 160, 6 + ((i * 7) % 5), 120);
  }
  return c.toDataURL("image/jpeg", 0.9);
}
