import { useEffect, useRef, useState } from "react";

export type CameraState = "starting" | "live" | "denied" | "none" | "error";

/** A live camera feed in a <video>, stopped when the screen goes away. */
export function useCamera(facing: "user" | "environment", attempt = 0) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<CameraState>("starting");
  useEffect(() => {
    let stream: MediaStream | null = null;
    let live = true;
    setState("starting");
    if (!navigator.mediaDevices?.getUserMedia) {
      setState("none");
      return;
    }
    const hd = facing === "environment" ? { width: { ideal: 1920 }, height: { ideal: 1080 } } : { width: { ideal: 1280 }, height: { ideal: 720 } };
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: facing }, ...hd }, audio: false })
      .then(async (s) => {
        if (!live) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const v = video.current;
        if (!v) return;
        v.srcObject = s;
        await v.play().catch(() => undefined);
        if (live) setState("live");
      })
      .catch((e: { name?: string }) => {
        if (!live) return;
        setState(e?.name === "NotAllowedError" || e?.name === "SecurityError" ? "denied" : e?.name === "NotFoundError" || e?.name === "OverconstrainedError" ? "none" : "error");
      });
    return () => {
      live = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing, attempt]);
  return { video, state };
}

/** A short buzz on phones that support it. */
export const buzz = (ms = 30) => void (navigator.vibrate?.(ms));

/** Reads a file into a data URL. */
export function readFile(f: File): Promise<string> {
  return new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(f);
  });
}
