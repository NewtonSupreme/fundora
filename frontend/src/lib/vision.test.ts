import { describe, expect, it } from "vitest";

import { coverToVideo, docIssue, type FaceSample, grey, livenessProgress, measureFace, motion, quality, startLiveness, stepLiveness } from "./vision";

const W = 64;
const H = 40;

/** An RGBA image from a grey-level function. */
function image(f: (x: number, y: number) => number) {
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = f(x, y);
      data.set([v, v, v, 255], (y * W + x) * 4);
    }
  return { data, width: W, height: H };
}

const card = image((x, y) => ((x >> 2) + (y >> 2)) % 2 ? 40 : 200); // crisp print
const blurred = image((x) => 110 + 20 * Math.sin(x / 9)); // soft, no edges
const dark = image(() => 20);
const glare = image((x, y) => (x < 20 && y < 20 ? 255 : ((x >> 2) + (y >> 2)) % 2 ? 40 : 200));

describe("document quality", () => {
  it("passes a crisp, well lit card", () => {
    const g = grey(card);
    expect(docIssue(quality(g, W, H), motion(g, g))).toBeNull();
  });
  it("names the first problem to fix", () => {
    expect(docIssue(quality(grey(dark), W, H), 0)).toBe("dark");
    expect(docIssue(quality(grey(blurred), W, H), 0)).toBe("empty");
    expect(docIssue(quality(grey(glare), W, H), 0)).toBe("glare");
    expect(docIssue(quality(grey(card), W, H), 30)).toBe("moving");
  });
  it("sharpness drops when edges soften", () => {
    expect(quality(grey(card), W, H).sharp).toBeGreaterThan(quality(grey(blurred), W, H).sharp * 10);
  });
  it("measures motion between frames", () => {
    expect(motion(grey(card), grey(card))).toBe(0);
    expect(motion(grey(card), grey(dark))).toBeGreaterThan(50);
  });
});

describe("liveness", () => {
  const face = (o: Partial<FaceSample> = {}): FaceSample => ({ faces: 1, cx: 0.5, cy: 0.46, size: 0.45, yaw: 0, blink: 0, ...o });
  const run = (samples: FaceSample[], dt = 100) => samples.reduce((st, s) => stepLiveness(st, s, dt), startLiveness());

  it("goes through centre, blink, turn and back", () => {
    const centre = Array.from({ length: 8 }, () => face());
    const st = run([...centre, face({ blink: 0.9 }), face({ blink: 0.05 }), face({ yaw: -0.45 }), face({ yaw: 0 }), face({ yaw: 0.45 })]);
    expect(st.step).toBe("done");
    expect(livenessProgress(st)).toBe(1);
  });
  it("accepts either side first", () => {
    const centre = Array.from({ length: 8 }, () => face());
    expect(run([...centre, face({ blink: 0.9 }), face({ blink: 0 }), face({ yaw: 0.5 }), face({ yaw: -0.5 })]).step).toBe("done");
  });
  it("needs the second turn to be the other way", () => {
    const centre = Array.from({ length: 8 }, () => face());
    expect(run([...centre, face({ blink: 0.9 }), face({ blink: 0 }), face({ yaw: 0.5 }), face({ yaw: 0.6 })]).step).toBe("back");
  });
  it("restarts the hold when the face leaves the oval", () => {
    const st = run([face(), face(), face(), face({ cx: 0.8 }), face()]);
    expect(st.step).toBe("center");
    expect(st.hold).toBe(100);
    expect(run([face({ size: 0.1 })]).issue).toBe("far");
    expect(run([face({ faces: 2 })]).issue).toBe("many");
    expect(run([face({ faces: 0 })]).issue).toBe("none");
  });
  it("a still photo can't blink", () => {
    const st = run(Array.from({ length: 40 }, () => face()));
    expect(st.step).toBe("blink");
  });
});

describe("geometry", () => {
  it("reads the head turn from the nose between the cheeks", () => {
    const pts = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
    pts[234] = { x: 0.3, y: 0.5 };
    pts[454] = { x: 0.7, y: 0.5 };
    pts[1] = { x: 0.5, y: 0.5 };
    expect(measureFace(pts).yaw).toBeCloseTo(0);
    pts[1] = { x: 0.6, y: 0.5 };
    expect(measureFace(pts).yaw).toBeCloseTo(0.5);
    expect(measureFace(pts).size).toBeCloseTo(0.4);
  });
  it("maps a box on a cropped (object-cover) video back to video pixels", () => {
    // 1280×720 video shown in a 390×844 portrait view: cropped at the sides.
    const r = coverToVideo({ x: 0, y: 0, w: 390, h: 844 }, { w: 390, h: 844 }, { w: 1280, h: 720 });
    expect(r.y).toBeCloseTo(0);
    expect(r.h).toBeCloseTo(720);
    expect(r.x + r.w / 2).toBeCloseTo(640);
  });
});
