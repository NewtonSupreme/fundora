import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { useEffect, useRef, useState } from "react";

import { tt } from "../../i18n";
import { type FaceIssue, type Liveness, livenessProgress, type LiveStep, measureFace, startLiveness, stepLiveness } from "../../lib/vision";
import { Camera, CheckCircle2, Loader2 } from "../icons";
import { buzz, useCamera } from "./camera";
import { faceModel } from "./faceModel";

// The selfie with a liveness check, on the device: the face model follows the
// face in the oval and asks for a blink and a turn of the head each way.
// A photo held up to the camera can't blink or turn.

export type FaceResult = { url: string | null; live: boolean; simulated: boolean };

const STEP_TEXT: Record<LiveStep, string> = {
  center: tt("Pon tu cara dentro del óvalo"),
  blink: tt("Parpadea"),
  turn: tt("Gira la cabeza hacia un lado"),
  back: tt("Ahora hacia el otro lado"),
  done: tt("¡Listo!"),
};
const ISSUE_TEXT: Record<FaceIssue, string> = {
  none: tt("No vemos tu cara"),
  many: tt("Solo una persona, por favor"),
  far: tt("Acércate un poco"),
  near: tt("Aléjate un poco"),
  off: tt("Centra tu cara en el óvalo"),
};

/** The oval, as a share of the view: its centre must match the liveness check's. */
const OVAL = { cy: 0.46, w: 0.68, max: 300, ratio: 1.3 };

export function FaceCapture({ onDone }: { onDone: (r: FaceResult) => void }) {
  const [attempt, setAttempt] = useState(0);
  const { video, state } = useCamera("user", attempt);
  const [model, setModel] = useState<FaceLandmarker | null | false>(null);
  const [live, setLive] = useState<Liveness>(startLiveness);
  const [slow, setSlow] = useState(false);
  const view = useRef<HTMLDivElement>(null);
  const shot = useRef<string | null>(null);

  useEffect(() => {
    let on = true;
    faceModel("VIDEO").then(
      (m) => on && setModel(m),
      () => on && setModel(false),
    );
    return () => {
      on = false;
    };
  }, []);

  // A hint if nothing has happened for a while.
  useEffect(() => {
    setSlow(false);
    const t = window.setTimeout(() => setSlow(true), 15_000);
    return () => window.clearTimeout(t);
  }, [live.step]);

  useEffect(() => {
    if (state !== "live" || !model) return;
    let raf = 0;
    let st = startLiveness();
    let lastT = performance.now();
    let lastVideo = -1;
    let shown = "";
    const grab = () => {
      const v = video.current!;
      const c = document.createElement("canvas");
      const s = Math.min(1, 720 / v.videoWidth);
      c.width = Math.round(v.videoWidth * s);
      c.height = Math.round(v.videoHeight * s);
      const g = c.getContext("2d")!;
      g.translate(c.width, 0);
      g.scale(-1, 1);
      g.drawImage(v, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.88);
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const v = video.current;
      const box = view.current;
      if (!v || !box || v.readyState < 2 || v.currentTime === lastVideo) return;
      lastVideo = v.currentTime;
      const dt = now - lastT;
      lastT = now;
      let res;
      try {
        res = model.detectForVideo(v, now);
      } catch {
        return;
      }
      // The part of the video the view shows (it's cropped to fill the screen).
      const va = v.videoWidth / v.videoHeight;
      const ca = box.clientWidth / box.clientHeight;
      const visW = Math.min(1, ca / va);
      const visH = Math.min(1, va / ca);
      const faces = res.faceLandmarks.length;
      const m = faces ? measureFace(res.faceLandmarks[0]!, visW, visH) : { cx: 0.5, cy: 0.5, size: 0, yaw: 0 };
      const cats = res.faceBlendshapes?.[0]?.categories ?? [];
      const score = (n: string) => cats.find((c) => c.categoryName === n)?.score ?? 0;
      const blink = (score("eyeBlinkLeft") + score("eyeBlinkRight")) / 2;
      const before = st.step;
      st = stepLiveness(st, { faces, ...m, blink }, dt);
      if (st.step !== before) {
        buzz(st.step === "done" ? 60 : 20);
        // The picture kept is the one where the face sat still in the oval.
        if (before === "center") shot.current = grab();
      }
      const key = `${st.step}|${st.issue}|${Math.round(livenessProgress(st) * 40)}|${st.closed}`;
      if (key !== shown) {
        shown = key;
        setLive(st);
      }
      if (st.step === "done") {
        cancelAnimationFrame(raf);
        window.setTimeout(() => onDone({ url: shot.current, live: true, simulated: false }), 900);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, model]);

  const simulate = () => onDone({ url: null, live: false, simulated: true });

  if (state === "denied" || state === "none" || state === "error" || model === false) {
    const denied = state === "denied";
    return (
      <div className="flex h-full flex-col bg-ink px-6 text-white pb-[max(env(safe-area-inset-bottom),20px)] pt-20">
        <div className="flex flex-1 flex-col justify-center">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white/10 text-neon">
            <Camera size={30} />
          </span>
          <h2 className="mt-5 font-display text-[26px] font-bold leading-tight">
            {denied ? tt("Permite el acceso a la cámara") : model === false ? tt("No pudimos cargar la prueba de vida") : tt("No encontramos una cámara")}
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-white/65">
            {denied
              ? tt("La prueba de vida necesita la cámara frontal unos segundos. Actívala en los permisos del sitio.")
              : tt("Puedes intentarlo desde tu teléfono o, en esta versión de prueba, simular el paso.")}
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <button onClick={() => (setModel(model === false ? null : model), setAttempt((n) => n + 1))} className="btn-neon h-[52px] text-[15px]">
            {tt("Intentar de nuevo")}
          </button>
          <button onClick={simulate} className="h-12 text-[14px] font-semibold text-white/65 hover:text-white">
            {tt("Simular prueba de vida")}
          </button>
        </div>
      </div>
    );
  }

  const loading = state === "starting" || !model;
  const progress = livenessProgress(live);
  const done = live.step === "done";
  const text = loading ? tt("Preparando la cámara…") : live.issue && live.step !== "done" && (live.step === "center" || live.issue === "none" || live.issue === "many") ? ISSUE_TEXT[live.issue] : STEP_TEXT[live.step];
  const steps: LiveStep[] = ["center", "blink", "turn", "back"];
  const at = steps.indexOf(live.step);

  return (
    <div ref={view} className="relative h-full overflow-hidden bg-black text-white">
      <video ref={video} playsInline muted autoPlay className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />
      {/* The oval: the rest of the picture is veiled. */}
      <div className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2" style={{ top: `${OVAL.cy * 100}%`, width: `min(${OVAL.w * 100}%, ${OVAL.max}px)`, aspectRatio: `1 / ${OVAL.ratio}` }}>
        <div className="absolute inset-0 rounded-[50%] shadow-[0_0_0_9999px_rgba(8,12,10,0.78)]" />
        <svg viewBox="0 0 100 130" className="absolute -inset-[5%] h-[110%] w-[110%] overflow-visible" aria-hidden>
          <ellipse cx="50" cy="65" rx="49" ry="64" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.6" />
          <ellipse
            cx="50"
            cy="65"
            rx="49"
            ry="64"
            fill="none"
            stroke="#1ee38a"
            strokeWidth="2.4"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={100 - progress * 100}
            transform="rotate(-90 50 65)"
            style={{ transition: "stroke-dashoffset 0.35s ease-out" }}
          />
        </svg>
        {done && (
          <span className="kyc-pop absolute inset-0 grid place-items-center rounded-[50%] bg-neon/25">
            <CheckCircle2 size={64} weight="fill" className="text-neon drop-shadow" />
          </span>
        )}
      </div>
      <div className="absolute inset-x-0 top-0 px-6 pt-20 text-center">
        <p className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-neon">{tt("Prueba de vida")}</p>
        <p role="status" aria-live="polite" key={text} className="kyc-text mt-1.5 font-display text-[24px] font-bold leading-tight">
          {loading && <Loader2 size={20} className="mr-2 inline animate-spin" />}
          {text}
        </p>
        {live.step === "blink" && <p className="mt-1 text-[13.5px] text-white/65">{tt("Cierra y abre los ojos una vez.")}</p>}
      </div>
      <div className="absolute inset-x-0 bottom-0 px-6 pb-[max(env(safe-area-inset-bottom),24px)]">
        <ol className="mx-auto flex max-w-[320px] justify-between gap-2" aria-label={tt("Pasos")}>
          {[tt("Centrar"), tt("Parpadear"), tt("Girar"), tt("Volver")].map((l, i) => (
            <li key={l} className="flex flex-1 flex-col items-center gap-1.5 text-[11.5px] font-semibold">
              <span className={`h-1.5 w-full rounded-full transition-colors ${i < at || done ? "bg-neon" : i === at ? "bg-white" : "bg-white/20"}`} />
              <span className={i <= at || done ? "text-white" : "text-white/45"}>{l}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-center text-[12.5px] text-white/55">
          {slow ? tt("Busca buena luz de frente y quítate gafas oscuras o gorra.") : tt("Las imágenes se analizan en tu dispositivo.")}
        </p>
        {slow && (
          <button onClick={simulate} className="mx-auto mt-2 block text-[13px] font-semibold text-white/70 underline-offset-2 hover:underline">
            {tt("Simular prueba de vida")}
          </button>
        )}
      </div>
    </div>
  );
}
