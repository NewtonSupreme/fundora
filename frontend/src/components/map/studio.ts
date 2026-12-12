import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

import { type Vehicle, VEHICLES } from "../../lib/delivery";
import { buildVehicle, drawTexture, fmark, type VehicleModel, wordmark } from "./vehicles3d";

// Studio renders of the delivery fleet and the two scenes of the post-checkout
// sequence: the order being packed, and the vehicle being picked.

const INK = "#0e1311";
const NEON = "#1ee38a";

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const out = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 3);
const back = (t: number) => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const c = 1.7;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
};
const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

function renderer(canvas: HTMLCanvasElement, opts: { preserve?: boolean } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: opts.preserve ?? false });
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  return r;
}

function stage(r: THREE.WebGLRenderer, opts: { size: number; shadow: number }) {
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  scene.environment = env;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1b2420, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-opts.size * 0.6, opts.size * 1.4, -opts.size * 0.9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  const sc = key.shadow.camera;
  sc.left = sc.bottom = -opts.size;
  sc.right = sc.top = opts.size;
  sc.near = 0.1;
  sc.far = opts.size * 5;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfffe2, 0.9);
  rim.position.set(opts.size, opts.size * 0.6, opts.size);
  scene.add(rim);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(opts.size * 8, opts.size * 8), new THREE.ShadowMaterial({ opacity: opts.shadow }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  return {
    scene,
    dispose: () => {
      env.dispose();
      ground.geometry.dispose();
      (ground.material as THREE.Material).dispose();
    },
  };
}

/** Keep a renderer and camera matched to the canvas's size on the page. */
function fit(canvas: HTMLCanvasElement, r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, onResize?: () => void) {
  const apply = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    r.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    onResize?.();
  };
  apply();
  const ro = new ResizeObserver(apply);
  ro.observe(canvas);
  return () => ro.disconnect();
}

// ---------------------------------------------------------------------------
// Snapshots: a 3/4 studio render of each vehicle, as an image, made once.
// ---------------------------------------------------------------------------

const shots = new Map<Vehicle, Promise<string>>();

export function vehicleShot(kind: Vehicle): Promise<string> {
  let p = shots.get(kind);
  if (!p) {
    p = (async () => {
      await document.fonts?.load("800 64px Poppins").catch(() => undefined);
      const canvas = document.createElement("canvas");
      const W = 720;
      const H = 440;
      canvas.width = W;
      canvas.height = H;
      const r = renderer(canvas, { preserve: true });
      r.setPixelRatio(1);
      r.setSize(W, H, false);
      const model = buildVehicle(kind, VEHICLES[kind].accent, false);
      model.pulse.visible = false;
      const st = stage(r, { size: Math.max(4, model.length), shadow: 0.28 });
      st.scene.add(model.group);
      const cam = new THREE.PerspectiveCamera(22, W / H, 0.1, 500);
      frame(cam, model, new THREE.Vector3(1.05, 0.5, -1.2), 1.0);
      r.render(st.scene, cam);
      const url = canvas.toDataURL("image/png");
      model.dispose();
      st.dispose();
      r.dispose();
      r.forceContextLoss();
      return url;
    })();
    shots.set(kind, p);
    p.catch(() => shots.delete(kind));
  }
  return p;
}

function frame(cam: THREE.PerspectiveCamera, model: VehicleModel, dir: THREE.Vector3, margin: number) {
  // The body only: the pulse ring, the contact shadow and light pools would widen the frame.
  model.group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  model.group.traverse((o) => {
    if (o instanceof THREE.Mesh && o !== model.pulse && !(o.geometry instanceof THREE.PlaneGeometry)) box.expandByObject(o);
  });
  const center = box.getCenter(new THREE.Vector3());
  const radius = box.getBoundingSphere(new THREE.Sphere()).radius;
  const fov = (cam.fov * Math.PI) / 180;
  const fovX = 2 * Math.atan(Math.tan(fov / 2) * cam.aspect);
  const dist = (radius * margin) / Math.sin(Math.min(fov, fovX) / 2);
  cam.position.copy(center).addScaledVector(dir.clone().normalize(), dist);
  cam.lookAt(center);
  cam.updateProjectionMatrix();
}

// ---------------------------------------------------------------------------
// The order being packed: the product drops into a Fundora box, the flaps
// fold, the tape runs and the shipping label is stuck on.
// ---------------------------------------------------------------------------

export function mountPack(canvas: HTMLCanvasElement, opts: { image: string; code: string; reduced: boolean }) {
  const r = renderer(canvas);
  const st = stage(r, { size: 3, shadow: 0.42 });
  const { scene } = st;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  function place() {
    const portrait = cam.aspect < 1;
    cam.position.set(portrait ? 3.1 : 2.5, portrait ? 3.2 : 2.1, portrait ? 6.0 : 3.4);
    cam.lookAt(0, portrait ? 0.5 : 0.45, 0);
  }
  const stop = fit(canvas, r, cam, place);
  place();
  const disposers: (() => void)[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => (disposers.push(() => x.dispose()), x);

  // A round plinth that doubles as the scale.
  const plinthMat = keep(new THREE.MeshPhysicalMaterial({ color: "#17211c", roughness: 0.35, metalness: 0.2, clearcoat: 0.8 }));
  const plinth = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.25, 1.32, 0.12, 64)), plinthMat);
  plinth.position.y = 0.06;
  plinth.receiveShadow = true;
  scene.add(plinth);
  const rimMat = keep(new THREE.MeshBasicMaterial({ color: NEON }));
  const rim = new THREE.Mesh(keep(new THREE.TorusGeometry(1.29, 0.012, 8, 96)), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.11;
  scene.add(rim);

  const W = 1.2;
  const D = 0.86;
  const H = 0.72;
  const t = 0.025;
  const root = new THREE.Group();
  root.position.y = 0.12;
  scene.add(root);

  const cardboard = (print: boolean) =>
    keep(
      drawTexture(512, 320, (g, w, h) => {
        g.fillStyle = "#c99a61";
        g.fillRect(0, 0, w, h);
        // Fibres and a faint corrugation.
        for (let i = 0; i < 900; i++) {
          g.fillStyle = `rgba(${Math.random() < 0.5 ? "90,60,25" : "255,235,200"},${Math.random() * 0.08})`;
          g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1);
        }
        for (let x = 0; x < w; x += 9) {
          g.fillStyle = "rgba(80,50,20,0.035)";
          g.fillRect(x, 0, 3, h);
        }
        if (print) {
          g.globalAlpha = 0.82;
          wordmark(g, w / 2, h * 0.42, 54, INK);
          g.font = "600 20px Poppins, sans-serif";
          g.textAlign = "center";
          g.fillStyle = INK;
          g.fillText("Buy now. Pay smart.", w / 2, h * 0.62);
          g.globalAlpha = 1;
        }
      }),
    );
  const plain = keep(new THREE.MeshStandardMaterial({ map: cardboard(false), roughness: 0.88 }));
  const printed = keep(new THREE.MeshStandardMaterial({ map: cardboard(true), roughness: 0.88 }));
  const inside = keep(new THREE.MeshStandardMaterial({ color: "#a87a45", roughness: 0.95 }));
  const wall = (w: number, h: number, d: number, x: number, y: number, z: number, face: THREE.Material) => {
    const mesh = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), [face, face, plain, plain, face, face]);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  wall(W, t, D, 0, t / 2, 0, inside);
  wall(W, H, t, 0, H / 2, D / 2, printed);
  wall(W, H, t, 0, H / 2, -D / 2, printed);
  wall(t, H, D, W / 2, H / 2, 0, plain);
  wall(t, H, D, -W / 2, H / 2, 0, plain);

  // Flaps hinge on the top edges: the short ones fold first, the long ones over them.
  const flap = (w: number, d: number, pivot: THREE.Vector3, axis: "x" | "z", dir: 1 | -1, lift: number) => {
    const p = new THREE.Group();
    p.position.copy(pivot);
    root.add(p);
    const mesh = new THREE.Mesh(keep(new THREE.BoxGeometry(axis === "x" ? w : d, t, axis === "x" ? d : w)), plain);
    if (axis === "x") mesh.position.set(0, lift, (-dir * d) / 2);
    else mesh.position.set((-dir * d) / 2, lift, 0);
    mesh.castShadow = mesh.receiveShadow = true;
    p.add(mesh);
    return { p, axis, dir };
  };
  const flaps = [
    flap(D - 0.02, W / 2 - 0.02, new THREE.Vector3(W / 2, H, 0), "z", 1, 0),
    flap(D - 0.02, W / 2 - 0.02, new THREE.Vector3(-W / 2, H, 0), "z", -1, 0),
    flap(W, D / 2, new THREE.Vector3(0, H, D / 2), "x", 1, t),
    flap(W, D / 2, new THREE.Vector3(0, H, -D / 2), "x", -1, t),
  ];
  const setFlap = (f: (typeof flaps)[number], open: number) => {
    const a = open * 2.05;
    if (f.axis === "x") f.p.rotation.x = f.dir * a;
    else f.p.rotation.z = -f.dir * a;
  };

  const tapeMat = keep(new THREE.MeshPhysicalMaterial({ color: NEON, roughness: 0.25, clearcoat: 1 }));
  const tapePivot = new THREE.Group();
  tapePivot.position.set(0, H + t * 2.2, -D / 2 - 0.02);
  root.add(tapePivot);
  const tape = new THREE.Mesh(keep(new THREE.BoxGeometry(0.2, 0.006, D + 0.04)), tapeMat);
  tape.position.z = (D + 0.04) / 2;
  tapePivot.add(tape);
  const tapeFront = new THREE.Mesh(keep(new THREE.BoxGeometry(0.2, 0.22, 0.006)), tapeMat);
  tapeFront.position.set(0, H - 0.1, D / 2 + 0.016);
  root.add(tapeFront);

  const labelTex = keep(
    drawTexture(512, 340, (g, w, h) => {
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, w, h);
      g.fillStyle = INK;
      g.fillRect(0, 0, w, 70);
      fmark(g, 26, 18, 2.8, NEON);
      g.font = "800 30px Poppins, sans-serif";
      g.fillStyle = "#ffffff";
      g.fillText("FUNDORA", 70, 46);
      g.font = "700 44px ui-monospace, Menlo, Consolas, monospace";
      g.fillStyle = INK;
      g.fillText(opts.code, 26, 140);
      // Barcode from the code's characters.
      let x = 26;
      for (const ch of (opts.code + opts.code).replace(/-/g, "")) {
        const n = ch.charCodeAt(0);
        for (let k = 0; k < 3; k++) {
          const bw = 2 + ((n >> k) & 3);
          if ((n >> (k + 2)) & 1) g.fillRect(x, 168, bw, 120);
          x += bw + 2;
          if (x > w - 26) break;
        }
        if (x > w - 26) break;
      }
    }),
  );
  const labelMat = keep(new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
  const label = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.46, 0.3)), labelMat);
  label.position.set(0.3, 0.28, D / 2 + 0.016);
  label.rotation.z = -0.05;
  root.add(label);

  // The product, as its cut-out photo.
  const productMat = keep(new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, depthWrite: true }));
  const product = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), productMat);
  root.add(product);
  new THREE.TextureLoader().load(opts.image, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    disposers.push(() => tex.dispose());
    productMat.map = tex;
    productMat.needsUpdate = true;
    const img = tex.image as { width: number; height: number };
    const a = img.width / img.height;
    product.scale.set(a >= 1 ? 0.9 : 0.9 * a, a >= 1 ? 0.9 / a : 0.9, 1);
  });

  const t0 = performance.now();
  let raf = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const s = opts.reduced ? 10 : (now - t0) / 1000;
    // 0.0–1.0 drop · 1.0–1.5 short flaps · 1.4–2.0 long flaps · 2.0–2.5 tape · 2.6 label
    const drop = out(span(s, 0.1, 1.0));
    product.position.set(0, 2.3 - drop * 1.95, 0);
    product.quaternion.copy(cam.quaternion);
    product.visible = s < 2.0;
    setFlap(flaps[0]!, 1 - ease(span(s, 1.0, 1.45)));
    setFlap(flaps[1]!, 1 - ease(span(s, 1.1, 1.55)));
    setFlap(flaps[2]!, 1 - ease(span(s, 1.45, 1.95)));
    setFlap(flaps[3]!, 1 - ease(span(s, 1.55, 2.05)));
    const run = ease(span(s, 2.05, 2.5));
    tapePivot.scale.z = Math.max(0.001, run);
    tape.visible = run > 0.01;
    tapeFront.scale.y = Math.max(0.001, ease(span(s, 2.4, 2.6)));
    tapeFront.visible = s > 2.4;
    const stick = back(span(s, 2.6, 2.95));
    label.scale.setScalar(Math.max(0.001, stick));
    label.visible = s > 2.6;
    // A slow turn once it's closed, and a little settle when the product lands.
    root.rotation.y = s > 2.0 ? Math.sin((s - 2.0) * 0.7) * 0.32 : 0;
    root.position.y = 0.12 - Math.max(0, Math.sin(span(s, 0.85, 1.15) * Math.PI)) * 0.02;
    r.render(scene, cam);
  };
  raf = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(raf);
    stop();
    disposers.forEach((d) => d());
    st.dispose();
    r.dispose();
    r.forceContextLoss();
  };
}

// ---------------------------------------------------------------------------
// The showroom: the three vehicles at their real sizes; the camera moves in
// on the one the package needs while the others fade.
// ---------------------------------------------------------------------------

export function mountShowroom(canvas: HTMLCanvasElement, opts: { chosen: Vehicle; labels: (HTMLElement | null)[]; reduced: boolean }) {
  const r = renderer(canvas);
  const st = stage(r, { size: 9, shadow: 0.38 });
  const { scene } = st;
  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 400);
  const stop = fit(canvas, r, cam);
  const disposers: (() => void)[] = [];
  const kinds: Vehicle[] = ["moto", "carro", "camion"];
  const xs = [-4.6, -1.2, 4.2];
  const models = kinds.map((k, i) => {
    const m = buildVehicle(k, VEHICLES[k].accent, false);
    m.pulse.visible = false;
    m.group.position.x = xs[i]!;
    m.group.rotation.y = -0.62;
    scene.add(m.group);
    disposers.push(m.dispose);
    return m;
  });
  const pick = kinds.indexOf(opts.chosen);
  const chosen = models[pick]!;

  // Floor discs: a lit one under the chosen vehicle.
  const discs = models.map((m, i) => {
    const rad = Math.max(m.length, m.width) * 0.66;
    const mat = new THREE.MeshPhysicalMaterial({ color: "#18221d", roughness: 0.32, metalness: 0.25, clearcoat: 0.8, transparent: true });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.03, 0.06, 64), mat);
    disc.position.set(xs[i]!, 0.03, 0);
    disc.receiveShadow = true;
    scene.add(disc);
    disposers.push(() => (disc.geometry.dispose(), mat.dispose()));
    return { disc, rad, mat };
  });
  const ringMat = new THREE.MeshBasicMaterial({ color: VEHICLES[opts.chosen].accent, transparent: true });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(discs[pick]!.rad * 1.02, 0.03, 8, 128), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(xs[pick]!, 0.07, 0);
  scene.add(ring);
  disposers.push(() => (ring.geometry.dispose(), ringMat.dispose()));
  for (const m of models) m.group.position.y = 0.06;

  // Fading needs transparent materials on the others.
  models.forEach((m, i) => {
    if (i === pick) return;
    for (const mat of m.materials) mat.transparent = true;
  });

  const wide = { target: new THREE.Vector3(0, 1.1, 0), dist: 0 };
  const close = { target: new THREE.Vector3(xs[pick]!, chosen.height * 0.42, 0), dist: 0 };
  const dir = new THREE.Vector3(0.18, 0.36, -1).normalize();
  const measure = () => {
    const fov = (cam.fov * Math.PI) / 180;
    const fovX = 2 * Math.atan(Math.tan(fov / 2) * cam.aspect);
    const f = Math.min(fov, fovX);
    wide.dist = 7.8 / Math.tan(f / 2);
    close.dist = (Math.max(chosen.length, chosen.height * 1.6) * 0.92) / Math.tan(f / 2) + chosen.length * 0.2;
  };
  const tmp = new THREE.Vector3();
  const t0 = performance.now();
  let raf = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    measure();
    const s = opts.reduced ? 10 : (now - t0) / 1000;
    const k = ease(span(s, 0.9, 2.4));
    const target = tmp.lerpVectors(wide.target, close.target, k);
    const dist = wide.dist + (close.dist - wide.dist) * k;
    const orbit = s > 2.4 && !opts.reduced ? Math.sin((s - 2.4) * 0.45) * 0.22 : 0;
    const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), orbit);
    cam.position.copy(target).addScaledVector(d, dist);
    cam.lookAt(target);
    const fade = 1 - 0.85 * ease(span(s, 0.9, 1.8));
    models.forEach((m, i) => {
      if (i !== pick) for (const mat of m.materials) mat.opacity = fade;
    });
    discs.forEach((d2, i) => {
      if (i !== pick) d2.mat.opacity = fade;
    });
    ringMat.opacity = ease(span(s, 0.9, 1.6)) * (0.75 + Math.sin(s * 3) * 0.25);
    chosen.group.rotation.y = -0.62 + (s > 2.4 && !opts.reduced ? (s - 2.4) * 0.35 : 0);
    // Labels follow their vehicles on screen.
    models.forEach((m, i) => {
      const el = opts.labels[i];
      if (!el) return;
      const p = new THREE.Vector3(xs[i]!, m.height + 0.45, 0).project(cam);
      const x = (p.x * 0.5 + 0.5) * canvas.clientWidth;
      const y = (-p.y * 0.5 + 0.5) * canvas.clientHeight;
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      el.style.opacity = String(i === pick ? 1 : Math.max(0, fade * 1.6 - 0.6));
    });
    r.render(scene, cam);
  };
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    stop();
    disposers.forEach((d) => d());
    st.dispose();
    r.dispose();
    r.forceContextLoss();
  };
}

