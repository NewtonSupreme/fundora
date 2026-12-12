// On-device checks for the identity capture: is the photo of the document
// good enough to read, and is there a live person in front of the camera.
// Pure functions over pixels and face measurements, so they can be tested
// without a camera; the camera and the face model live in components/kyc.

export type Pixels = { data: Uint8ClampedArray | number[]; width: number; height: number };

/** Grey levels (0–255) of an RGBA image. */
export function grey(img: Pixels): Float32Array {
  const n = img.width * img.height;
  const g = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = i * 4;
    g[i] = 0.299 * img.data[k]! + 0.587 * img.data[k + 1]! + 0.114 * img.data[k + 2]!;
  }
  return g;
}

export type Quality = {
  /** Mean brightness, 0–255. */
  lum: number;
  /** Share of blown-out pixels: reflections on the laminate. */
  glare: number;
  /** Variance of the Laplacian: high when edges are crisp, low when blurred. */
  sharp: number;
  /** Share of pixels on an edge: a card with print has many, an empty table few. */
  edges: number;
};

export function quality(g: Float32Array, width: number, height: number): Quality {
  let sum = 0;
  let blown = 0;
  for (let i = 0; i < g.length; i++) {
    sum += g[i]!;
    if (g[i]! >= 248) blown++;
  }
  let lapSum = 0;
  let lapSq = 0;
  let edge = 0;
  let m = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const c = g[i]!;
      const lap = 4 * c - g[i - 1]! - g[i + 1]! - g[i - width]! - g[i + width]!;
      lapSum += lap;
      lapSq += lap * lap;
      if (Math.abs(g[i + 1]! - g[i - 1]!) + Math.abs(g[i + width]! - g[i - width]!) > 48) edge++;
      m++;
    }
  }
  const mean = m ? lapSum / m : 0;
  return {
    lum: g.length ? sum / g.length : 0,
    glare: g.length ? blown / g.length : 0,
    sharp: m ? lapSq / m - mean * mean : 0,
    edges: m ? edge / m : 0,
  };
}

/** Mean absolute change between two frames of the same size: how much the picture moved. */
export function motion(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length || !a.length) return Infinity;
  let d = 0;
  for (let i = 0; i < a.length; i++) d += Math.abs(a[i]! - b[i]!);
  return d / a.length;
}

export type DocIssue = "dark" | "bright" | "empty" | "glare" | "blur" | "moving";

/** Thresholds for a 320 px wide crop of the frame. */
export const DOC_LIMITS = { dark: 55, bright: 215, glare: 0.02, sharp: 60, edges: 0.035, moving: 7 };

/** The first thing wrong with the frame, in the order the buyer should fix it; null when it can be captured. */
export function docIssue(q: Quality, moved: number, l = DOC_LIMITS): DocIssue | null {
  if (q.lum < l.dark) return "dark";
  if (q.lum > l.bright) return "bright";
  if (q.edges < l.edges) return "empty";
  if (q.glare > l.glare) return "glare";
  if (q.sharp < l.sharp) return "blur";
  if (moved > l.moving) return "moving";
  return null;
}

// ---- liveness -------------------------------------------------------------------

/** One reading of the face model, in the visible frame's coordinates (0–1). */
export type FaceSample = {
  faces: number;
  /** Centre of the face. */
  cx: number;
  cy: number;
  /** Face width over the visible frame's width. */
  size: number;
  /** Head turn: about 0 facing the camera, ±0.5 turned well to a side. */
  yaw: number;
  /** Eyes closed, 0–1. */
  blink: number;
};

export type LiveStep = "center" | "blink" | "turn" | "back" | "done";
export type FaceIssue = "none" | "many" | "far" | "near" | "off";
export type Liveness = { step: LiveStep; hold: number; closed: boolean; side: number; issue: FaceIssue | null };

export const LIVE_LIMITS = { offX: 0.13, offY: 0.15, far: 0.26, near: 0.7, hold: 700, closed: 0.5, open: 0.25, turn: 0.3 };
const OVAL = { x: 0.5, y: 0.46 };

export const startLiveness = (): Liveness => ({ step: "center", hold: 0, closed: false, side: 0, issue: null });

/** What's wrong with how the face sits in the oval, or null. */
export function faceIssue(s: FaceSample, l = LIVE_LIMITS): FaceIssue | null {
  if (s.faces === 0) return "none";
  if (s.faces > 1) return "many";
  if (s.size < l.far) return "far";
  if (s.size > l.near) return "near";
  if (Math.abs(s.cx - OVAL.x) > l.offX || Math.abs(s.cy - OVAL.y) > l.offY) return "off";
  return null;
}

/**
 * Advances the challenge: hold the face in the oval, blink, turn the head to
 * one side and then to the other. Either side may come first, so the check
 * doesn't depend on whether the preview is mirrored.
 */
export function stepLiveness(st: Liveness, s: FaceSample, dtMs: number, l = LIVE_LIMITS): Liveness {
  if (st.step === "done") return st;
  if (s.faces !== 1) return { ...st, hold: 0, issue: s.faces === 0 ? "none" : "many" };
  switch (st.step) {
    case "center": {
      const issue = faceIssue(s, l);
      if (issue) return { ...st, hold: 0, issue };
      const hold = st.hold + dtMs;
      return hold >= l.hold ? { ...st, step: "blink", hold: 0, issue: null } : { ...st, hold, issue: null };
    }
    case "blink":
      if (!st.closed) return s.blink >= l.closed ? { ...st, closed: true, issue: null } : { ...st, issue: null };
      return s.blink <= l.open ? { ...st, step: "turn", closed: false, issue: null } : st;
    case "turn":
      return Math.abs(s.yaw) >= l.turn ? { ...st, step: "back", side: Math.sign(s.yaw), issue: null } : { ...st, issue: null };
    case "back":
      return s.yaw * st.side <= -l.turn ? { ...st, step: "done", issue: null } : { ...st, issue: null };
  }
}

/** Share of the challenge done, for the ring around the oval. */
export function livenessProgress(st: Liveness, l = LIVE_LIMITS): number {
  const at = { center: 0, blink: 0.25, turn: 0.5, back: 0.75, done: 1 }[st.step];
  return st.step === "center" ? Math.min(0.25, (st.hold / l.hold) * 0.25) : at + (st.step === "blink" && st.closed ? 0.12 : 0);
}

/** Face measurements from 478 face-mesh landmarks (x, y in 0–1 of the video frame). */
export function measureFace(points: { x: number; y: number }[], visibleW = 1, visibleH = 1): Omit<FaceSample, "faces" | "blink"> {
  let x0 = 1;
  let x1 = 0;
  let y0 = 1;
  let y1 = 0;
  for (const p of points) {
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
  }
  // Nose tip between the two sides of the face: 0.5 when facing the camera.
  const nose = points[1] ?? { x: 0.5, y: 0.5 };
  const left = points[234] ?? { x: x0, y: 0.5 };
  const right = points[454] ?? { x: x1, y: 0.5 };
  const span = right.x - left.x || 1;
  return {
    cx: ((x0 + x1) / 2 - 0.5) / visibleW + 0.5,
    cy: ((y0 + y1) / 2 - 0.5) / visibleH + 0.5,
    size: (x1 - x0) / visibleW,
    yaw: ((nose.x - left.x) / span - 0.5) * 2,
  };
}

/** Where a box drawn over an object-cover video sits in the video's own pixels. */
export function coverToVideo(box: { x: number; y: number; w: number; h: number }, view: { w: number; h: number }, video: { w: number; h: number }) {
  const scale = Math.max(view.w / video.w, view.h / video.h);
  const ox = (view.w - video.w * scale) / 2;
  const oy = (view.h - video.h * scale) / 2;
  return { x: (box.x - ox) / scale, y: (box.y - oy) / scale, w: box.w / scale, h: box.h / scale };
}
