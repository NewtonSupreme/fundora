import { FaceLandmarker } from "@mediapipe/tasks-vision";
import { asset } from "../../lib/catalog";

// MediaPipe Face Landmarker, run entirely on the device: 478 face points and
// blink scores per frame. Nothing is sent anywhere.

const models = new Map<"VIDEO" | "IMAGE", Promise<FaceLandmarker>>();

async function create(mode: "VIDEO" | "IMAGE", delegate: "GPU" | "CPU") {
  return FaceLandmarker.createFromOptions(
    // Copied from @mediapipe/tasks-vision/wasm into public/ so they are served untouched
    // (the Node polyfill plugin would otherwise rewrite the loader into an ES module).
    { wasmLoaderPath: asset("models/mediapipe/vision_wasm_internal.js"), wasmBinaryPath: asset("models/mediapipe/vision_wasm_internal.wasm") },
    {
      baseOptions: { modelAssetPath: asset("models/face_landmarker.task"), delegate },
      runningMode: mode,
      numFaces: 2,
      outputFaceBlendshapes: mode === "VIDEO",
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    },
  );
}

export function faceModel(mode: "VIDEO" | "IMAGE" = "VIDEO"): Promise<FaceLandmarker> {
  let p = models.get(mode);
  if (!p) {
    p = create(mode, "GPU").catch(() => create(mode, "CPU"));
    models.set(mode, p);
    p.catch(() => models.delete(mode));
  }
  return p;
}

/** Starts downloading the model before the selfie screen needs it. */
export const preloadFaceModel = () => void faceModel("VIDEO").catch(() => undefined);

/** Whether a still picture (the front of the document) shows a face. */
export async function hasFace(src: string): Promise<boolean | null> {
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const m = await faceModel("IMAGE");
    return m.detect(img).faceLandmarks.length > 0;
  } catch {
    return null;
  }
}
