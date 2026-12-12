import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import type { Vehicle } from "../../lib/delivery";

// Fundora's delivery fleet, modelled from primitives and extruded side
// profiles, in meters: x to the right, y up, the nose pointing to -z.
// The map, the showroom and the snapshots all use these.

export type VehicleModel = {
  group: THREE.Group;
  /** Real size in meters, used to keep the model a steady size on screen. */
  length: number;
  width: number;
  height: number;
  wheels: THREE.Object3D[];
  wheelRadius: number;
  /** Ground ring that pulses while the vehicle is on the road. */
  pulse: THREE.Mesh;
  /** Every material, so a scene can fade the model. */
  materials: THREE.Material[];
  dispose: () => void;
};

const INK = "#0e1311";
const NEON = "#1ee38a";

// ---- textures drawn on a canvas (brand marks, labels) ----

export function drawTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const paint = () => {
    g.clearRect(0, 0, w, h);
    draw(g, w, h);
  };
  paint();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  // Redraw once the brand font is in, so the wordmark isn't in a fallback face.
  void document.fonts?.load("800 64px Poppins").then(() => {
    paint();
    tex.needsUpdate = true;
  });
  return tex;
}

/** The Fundora "F": three rounded strokes. */
export function fmark(g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = 2.8 * s;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + 10 * s, y);
  g.moveTo(x, y);
  g.lineTo(x, y + 12 * s);
  g.moveTo(x, y + 5.5 * s);
  g.lineTo(x + 7 * s, y + 5.5 * s);
  g.stroke();
  g.restore();
}

/** "F FUNDORA" lockup, centred on (cx, cy). */
export function wordmark(g: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) {
  g.save();
  g.font = `800 ${size}px Poppins, sans-serif`;
  g.textBaseline = "middle";
  const text = "FUNDORA";
  const tw = g.measureText(text).width;
  const s = size / 13;
  const total = 12 * s + size * 0.35 + tw;
  const x0 = cx - total / 2;
  fmark(g, x0 + s, cy - 6 * s, s, color);
  g.fillStyle = color;
  g.fillText(text, x0 + 12 * s + size * 0.35, cy + size * 0.04);
  g.restore();
}

// ---- shared parts ----

type Mats = {
  paint: THREE.Material;
  glass: THREE.Material;
  chrome: THREE.Material;
  plastic: THREE.Material;
  rubber: THREE.Material;
  white: THREE.Material;
  head: THREE.Material;
  tail: THREE.Material;
  amber: THREE.Material;
};

function materials(accent: string, night: boolean): Mats {
  return {
    paint: new THREE.MeshPhysicalMaterial({ color: accent, metalness: 0.35, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#0f1d25", metalness: 0.4, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02 }),
    chrome: new THREE.MeshStandardMaterial({ color: "#e4e9e7", metalness: 1, roughness: 0.16 }),
    plastic: new THREE.MeshStandardMaterial({ color: "#1c2321", metalness: 0.1, roughness: 0.62 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#121514", metalness: 0, roughness: 0.92 }),
    white: new THREE.MeshPhysicalMaterial({ color: "#f5f6f2", metalness: 0.05, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    head: new THREE.MeshStandardMaterial({ color: "#fffbe8", emissive: "#fff4d0", emissiveIntensity: night ? 2.2 : 0.9, roughness: 0.2 }),
    tail: new THREE.MeshStandardMaterial({ color: "#ff3b3b", emissive: "#ff2020", emissiveIntensity: night ? 1.8 : 0.7, roughness: 0.3 }),
    amber: new THREE.MeshStandardMaterial({ color: "#ffb21c", emissive: "#ff9800", emissiveIntensity: night ? 1.6 : 0.5, roughness: 0.3 }),
  };
}

/** A side profile (x forward, y up) extruded across the vehicle, centred on x = 0. */
function extrude(shape: THREE.Shape, width: number, bevel = 0.05) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, width - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 4,
    curveSegments: 18,
  });
  geo.translate(0, 0, -(width - 2 * bevel) / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

const poly = (pts: [number, number][]) => {
  const s = new THREE.Shape();
  s.moveTo(pts[0]![0], pts[0]![1]);
  for (const [x, y] of pts.slice(1)) s.lineTo(x, y);
  s.closePath();
  return s;
};

export function buildVehicle(kind: Vehicle, accent: string, night: boolean): VehicleModel {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const texes: THREE.Texture[] = [];
  const m = materials(accent, night);
  const extra: THREE.Material[] = [];

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0, parent: THREE.Object3D = group) => {
    geos.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const rbox = (w: number, h: number, l: number, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, r = 0.04) =>
    add(new RoundedBoxGeometry(w, h, l, 3, Math.min(r, w / 2.01, h / 2.01, l / 2.01)), mat, x, y, z);
  const box = (w: number, h: number, l: number, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number) => add(new THREE.BoxGeometry(w, h, l), mat, x, y, z);
  /** A capsule from a to b, for limbs, forks and rails. */
  const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) => {
    const d = new THREE.Vector3().subVectors(b, a);
    const mesh = add(new THREE.CapsuleGeometry(r, Math.max(0.001, d.length() - 2 * r), 4, 12), mat);
    mesh.position.copy(a).addScaledVector(d, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return mesh;
  };
  const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const t = drawTexture(w, h, draw);
    texes.push(t);
    return t;
  };
  const decal = (t: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry: number) => {
    const mat = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.45, metalness: 0.05, polygonOffset: true, polygonOffsetFactor: -2 });
    extra.push(mat);
    const mesh = add(new THREE.PlaneGeometry(w, h), mat, x, y, z);
    mesh.rotation.y = ry;
    mesh.castShadow = false;
    return mesh;
  };

  const wheels: THREE.Object3D[] = [];
  const wheel = (r: number, w: number, x: number, z: number, side: 1 | -1) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, r, z);
    group.add(pivot);
    // Tyre: a rounded profile turned around the axle.
    const ri = r * 0.64;
    const k = Math.min(0.05, w * 0.3);
    const tyre = new THREE.LatheGeometry(
      [new THREE.Vector2(ri, -w / 2), new THREE.Vector2(r - k, -w / 2), new THREE.Vector2(r, -w / 2 + k), new THREE.Vector2(r, w / 2 - k), new THREE.Vector2(r - k, w / 2), new THREE.Vector2(ri, w / 2)],
      32,
    );
    tyre.rotateZ(Math.PI / 2);
    add(tyre, m.rubber, 0, 0, 0, pivot);
    const rim = new THREE.CylinderGeometry(ri, ri, w * 0.82, 28);
    rim.rotateZ(Math.PI / 2);
    add(rim, m.chrome, 0, 0, 0, pivot);
    const hub = new THREE.CylinderGeometry(ri * 0.3, ri * 0.3, w * 0.9, 16);
    hub.rotateZ(Math.PI / 2);
    add(hub, m.plastic, 0, 0, 0, pivot);
    // Five spokes on the outer face, so the turning shows.
    for (let i = 0; i < 5; i++) {
      const spoke = add(new THREE.BoxGeometry(0.02, ri * 1.6, ri * 0.22), m.plastic, side * (w * 0.42), 0, 0, pivot);
      spoke.rotation.x = (i / 5) * Math.PI;
    }
    wheels.push(pivot);
  };

  let length = 4.1;
  let width = 1.76;
  let height = 1.5;
  let wheelRadius = 0.33;

  if (kind === "carro") {
    // A compact delivery hatchback.
    wheelRadius = 0.33;
    const body = new THREE.Shape();
    body.moveTo(-1.98, 0.3);
    body.lineTo(-2.06, 0.55);
    body.lineTo(-2.02, 0.98);
    body.lineTo(-1.8, 1.02);
    body.lineTo(0.7, 1.0);
    body.lineTo(1.72, 0.87);
    body.quadraticCurveTo(2.06, 0.82, 2.08, 0.62);
    body.lineTo(2.03, 0.32);
    body.lineTo(1.66, 0.3);
    body.absarc(1.25, 0.33, 0.41, 0, Math.PI, false);
    body.lineTo(-0.84, 0.3);
    body.absarc(-1.25, 0.33, 0.41, 0, Math.PI, false);
    body.closePath();
    add(extrude(body, 1.76, 0.07), m.paint);
    // Glasshouse, a little narrower than the body, with a painted roof and pillars.
    add(extrude(poly([[-1.84, 0.98], [-1.6, 1.4], [-0.16, 1.47], [0.72, 0.98]]), 1.52, 0.05), m.glass);
    rbox(1.44, 0.07, 1.5, m.paint, 0, 1.49, 0.88, 0.03);
    rbox(1.56, 0.44, 0.1, m.paint, 0, 1.2, 0.52, 0.03);
    rbox(1.56, 0.36, 0.08, m.paint, 0, 1.16, 1.55, 0.03);
    // Bumpers, grille, lights, mirrors.
    rbox(1.74, 0.18, 0.16, m.plastic, 0, 0.4, -2.03, 0.05);
    rbox(1.74, 0.18, 0.16, m.plastic, 0, 0.42, 2.0, 0.05);
    rbox(0.86, 0.14, 0.05, m.plastic, 0, 0.56, -2.09, 0.02);
    for (const x of [-0.6, 0.6]) {
      rbox(0.38, 0.12, 0.06, m.head, x, 0.72, -2.07, 0.03);
      rbox(0.3, 0.14, 0.06, m.tail, x, 0.8, 2.04, 0.03);
      rbox(0.12, 0.1, 0.2, m.paint, Math.sign(x) * 0.9, 1.05, -0.62, 0.03);
    }
    for (const x of [-0.78, 0.78]) for (const z of [-1.25, 1.25]) wheel(0.33, 0.22, x, z, x > 0 ? 1 : -1);
    // Roof sign and door decals.
    const sign = tex(512, 160, (g, w, h) => {
      g.fillStyle = NEON;
      g.fillRect(0, 0, w, h);
      wordmark(g, w / 2, h / 2, 64, INK);
    });
    const signSide = new THREE.MeshStandardMaterial({ color: NEON, roughness: 0.35, emissive: NEON, emissiveIntensity: night ? 0.6 : 0.08 });
    const signFace = new THREE.MeshStandardMaterial({ map: sign, roughness: 0.35, emissive: "#ffffff", emissiveMap: sign, emissiveIntensity: night ? 0.6 : 0.08 });
    extra.push(signSide, signFace);
    rbox(0.9, 0.24, 0.28, [signSide, signSide, signSide, signSide, signFace, signFace], 0, 1.66, 0.9, 0.04);
    const door = tex(512, 160, (g, w, h) => wordmark(g, w / 2, h / 2, 62, "#ffffff"));
    decal(door, 1.15, 0.36, 0.9, 0.7, 0.05, Math.PI / 2);
    decal(door, 1.15, 0.36, -0.9, 0.7, 0.05, -Math.PI / 2);
  } else if (kind === "moto") {
    // A 150 cc street bike with a delivery box, and its rider.
    length = 2.05;
    width = 0.78;
    height = 1.8;
    wheelRadius = 0.31;
    wheel(0.31, 0.11, 0, -0.68, 1);
    wheel(0.31, 0.13, 0, 0.66, 1);
    add(extrude(poly([[-0.14, 0.72], [0.12, 0.96], [0.42, 0.93], [0.47, 0.82], [0.32, 0.7]]), 0.36, 0.06), m.paint);
    add(extrude(poly([[-0.78, 0.86], [-0.14, 0.88], [-0.08, 0.8], [-0.74, 0.77]]), 0.3, 0.04), m.plastic);
    add(extrude(poly([[-1.0, 0.84], [-0.74, 0.88], [-0.56, 0.7], [-0.94, 0.66]]), 0.26, 0.04), m.paint);
    rbox(0.26, 0.3, 0.46, m.plastic, 0, 0.5, 0.0, 0.06);
    rbox(0.2, 0.12, 0.2, m.chrome, 0, 0.6, -0.12, 0.04);
    rod(new THREE.Vector3(0.14, 0.4, 0.18), new THREE.Vector3(0.15, 0.46, 0.85), 0.045, m.chrome);
    for (const x of [-0.08, 0.08]) rod(new THREE.Vector3(x, 0.31, -0.68), new THREE.Vector3(x, 1.0, -0.47), 0.026, m.chrome);
    rod(new THREE.Vector3(-0.36, 1.03, -0.46), new THREE.Vector3(0.36, 1.03, -0.46), 0.018, m.plastic);
    const lamp = new THREE.CylinderGeometry(0.085, 0.07, 0.09, 20);
    lamp.rotateX(Math.PI / 2);
    add(lamp, m.head, 0, 0.92, -0.58);
    rbox(0.14, 0.06, 0.05, m.tail, 0, 0.84, 1.01, 0.02);
    rbox(0.18, 0.05, 0.42, m.plastic, 0, 0.62, -0.68, 0.02).rotation.x = -0.2;
    // Delivery box with the brand on every face.
    const boxSide = tex(256, 256, (g, w, h) => {
      g.fillStyle = accent;
      g.fillRect(0, 0, w, h);
      fmark(g, w / 2 - 34, h / 2 - 42, 7, INK);
    });
    const boxMat = new THREE.MeshPhysicalMaterial({ map: boxSide, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.1 });
    const lid = new THREE.MeshPhysicalMaterial({ color: INK, roughness: 0.4, clearcoat: 0.6 });
    extra.push(boxMat, lid);
    rbox(0.5, 0.44, 0.48, [boxMat, boxMat, lid, lid, boxMat, boxMat], 0, 1.17, 0.72, 0.05);
    rbox(0.52, 0.06, 0.5, m.plastic, 0, 0.93, 0.72, 0.02);
    // Rider: jacket with reflective band, helmet with visor.
    const jacket = new THREE.MeshStandardMaterial({ color: "#26302c", roughness: 0.75 });
    const band = new THREE.MeshStandardMaterial({ color: "#d7f9e8", emissive: NEON, emissiveIntensity: night ? 1.1 : 0.15, roughness: 0.3 });
    const jeans = new THREE.MeshStandardMaterial({ color: "#2b3a52", roughness: 0.85 });
    const helmet = new THREE.MeshPhysicalMaterial({ color: accent, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05 });
    extra.push(jacket, band, jeans, helmet);
    const torso = add(new THREE.CapsuleGeometry(0.17, 0.32, 6, 16), jacket, 0, 1.27, 0.2);
    torso.rotation.x = -0.42;
    const ring = add(new THREE.TorusGeometry(0.175, 0.02, 8, 24), band, 0, 1.3, 0.19);
    ring.rotation.x = Math.PI / 2 - 0.42;
    add(new THREE.SphereGeometry(0.16, 24, 18), helmet, 0, 1.64, 0.04);
    add(new THREE.SphereGeometry(0.163, 24, 12, -Math.PI * 0.82, Math.PI * 0.64, Math.PI * 0.36, Math.PI * 0.28), m.glass, 0, 1.64, 0.04);
    for (const x of [-1, 1]) {
      rod(new THREE.Vector3(x * 0.19, 1.42, 0.1), new THREE.Vector3(x * 0.31, 1.06, -0.43), 0.055, jacket);
      rod(new THREE.Vector3(x * 0.13, 0.98, 0.3), new THREE.Vector3(x * 0.19, 0.84, -0.12), 0.07, jeans);
      rod(new THREE.Vector3(x * 0.19, 0.84, -0.12), new THREE.Vector3(x * 0.2, 0.45, 0.02), 0.06, jeans);
      rbox(0.1, 0.08, 0.22, m.plastic, x * 0.2, 0.42, -0.04, 0.03);
    }
  } else {
    // A box truck: orange cab, white cargo box in the Fundora livery.
    length = 6.9;
    width = 2.4;
    height = 3.35;
    wheelRadius = 0.45;
    rbox(1.7, 0.26, 6.6, m.plastic, 0, 0.6, 0, 0.04);
    add(extrude(poly([[1.85, 0.62], [1.85, 1.62], [3.24, 1.62], [3.44, 1.46], [3.48, 0.74], [3.38, 0.62]]), 2.24, 0.08), m.paint);
    add(extrude(poly([[1.85, 1.6], [1.85, 2.5], [2.72, 2.56], [3.22, 1.6]]), 2.12, 0.06), m.glass);
    rbox(2.18, 0.14, 0.98, m.paint, 0, 2.56, -2.3, 0.05);
    rbox(2.16, 0.92, 0.1, m.paint, 0, 2.05, -2.42, 0.03);
    rbox(1.5, 0.46, 0.05, m.plastic, 0, 1.0, -3.5, 0.02);
    for (const y of [0.88, 1.0, 1.12]) box(1.4, 0.03, 0.02, m.chrome, 0, y, -3.53);
    rbox(2.3, 0.24, 0.22, m.chrome, 0, 0.62, -3.48, 0.06);
    for (const x of [-0.84, 0.84]) {
      rbox(0.36, 0.2, 0.06, m.head, x, 1.02, -3.5, 0.03);
      rbox(0.06, 0.5, 0.2, m.plastic, Math.sign(x) * 1.3, 1.95, -3.0, 0.02);
    }
    const tank = new THREE.CylinderGeometry(0.24, 0.24, 0.9, 20);
    tank.rotateX(Math.PI / 2);
    add(tank, m.chrome, 0.95, 0.62, -1.2);
    const cargoTop = 0.78 + 2.55;
    rbox(2.4, 2.55, 5.2, m.white, 0, 0.78 + 2.55 / 2, 0.85, 0.08);
    for (const x of [-1.1, 1.1]) for (const z of [-1.65, 3.35]) rbox(0.1, 0.06, 0.1, m.amber, x, cargoTop - 0.05, z, 0.02);
    const livery = tex(1024, 480, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      // The neon sweep along the bottom.
      g.fillStyle = NEON;
      g.beginPath();
      g.moveTo(0, h * 0.78);
      g.bezierCurveTo(w * 0.35, h * 0.66, w * 0.62, h * 0.92, w, h * 0.7);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.closePath();
      g.fill();
      g.fillStyle = INK;
      g.beginPath();
      g.moveTo(0, h * 0.9);
      g.bezierCurveTo(w * 0.35, h * 0.8, w * 0.62, h * 1.02, w, h * 0.84);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.closePath();
      g.fill();
      wordmark(g, w * 0.5, h * 0.34, 118, INK);
      g.font = "600 38px Poppins, sans-serif";
      g.fillStyle = "#5c6b64";
      g.textAlign = "center";
      g.fillText("Buy now. Pay smart.", w * 0.5, h * 0.55);
    });
    decal(livery, 5.0, 2.35, 1.205, 0.78 + 2.55 / 2, 0.85, Math.PI / 2);
    decal(livery, 5.0, 2.35, -1.205, 0.78 + 2.55 / 2, 0.85, -Math.PI / 2);
    const doors = tex(512, 520, (g, w, h) => {
      g.strokeStyle = "#c9ccc6";
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(w / 2, 10);
      g.lineTo(w / 2, h - 10);
      g.stroke();
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? "#ffffff" : "#e2262a";
        g.fillRect(i * (w / 8), h - 44, w / 8, 26);
      }
      g.fillStyle = "#8d938f";
      for (const x of [w / 2 - 40, w / 2 + 24]) g.fillRect(x, h * 0.45, 16, 90);
      wordmark(g, w / 2, h * 0.2, 46, INK);
    });
    decal(doors, 2.3, 2.4, 0, 0.78 + 2.55 / 2, 0.85 + 2.6 + 0.012, 0);
    for (const x of [-0.8, 0.8]) rbox(0.26, 0.16, 0.06, m.tail, x, 0.86, 3.47, 0.02);
    for (const x of [-1.0, 1.0]) {
      wheel(0.45, 0.32, x, -2.72, x > 0 ? 1 : -1);
      wheel(0.45, 0.48, x * 0.98, 2.2, x > 0 ? 1 : -1);
    }
  }

  // Soft contact shadow.
  const shadowTex = radial([
    [0, "rgba(0,0,0,0.8)"],
    [0.55, "rgba(0,0,0,0.4)"],
    [1, "rgba(0,0,0,0)"],
  ]);
  texes.push(shadowTex);
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: night ? 0.75 : 0.5 });
  extra.push(shadowMat);
  const shadow = add(new THREE.PlaneGeometry(width * 1.5, length * 1.2), shadowMat, 0, 0.02, 0);
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -1;
  shadow.castShadow = false;
  shadow.name = "blob";

  // Headlight pool on the street at night.
  if (night) {
    const beamTex = radial([
      [0, "rgba(255,246,214,0.55)"],
      [0.6, "rgba(255,246,214,0.14)"],
      [1, "rgba(255,246,214,0)"],
    ]);
    texes.push(beamTex);
    const beamMat = new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 });
    extra.push(beamMat);
    const beam = add(new THREE.PlaneGeometry(Math.max(2.2, width * 2.2), length * 2), beamMat, 0, 0.03, -length * 1.35);
    beam.rotation.x = -Math.PI / 2;
    beam.castShadow = false;
  }

  // Pulse ring.
  const pulseMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, depthWrite: false, opacity: 0.5, side: THREE.DoubleSide });
  extra.push(pulseMat);
  const pulse = add(new THREE.RingGeometry(0.86, 1, 64), pulseMat, 0, 0.04, 0);
  pulse.rotation.x = -Math.PI / 2;
  pulse.castShadow = false;

  const all = [...Object.values(m), ...extra];
  return {
    group,
    length,
    width,
    height,
    wheels,
    wheelRadius,
    pulse,
    materials: all,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      all.forEach((x) => x.dispose());
      texes.forEach((t) => t.dispose());
    },
  };
}

export function radial(stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
