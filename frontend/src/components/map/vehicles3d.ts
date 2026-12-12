import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import type { Vehicle } from "../../lib/delivery";

// Low-poly delivery vehicles built from primitives, in meters: x to the right,
// y up and the nose pointing to -z. The map layer places, turns and scales them.

export type VehicleModel = {
  group: THREE.Group;
  /** Real length in meters, used to keep the model a steady size on screen. */
  length: number;
  wheels: THREE.Object3D[];
  wheelRadius: number;
  /** Ground ring that pulses while the vehicle is on the road. */
  pulse: THREE.Mesh;
  dispose: () => void;
};

const INK = "#0e1311";
const NEON = "#1ee38a";

export function buildVehicle(kind: Vehicle, accent: string, night: boolean): VehicleModel {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats = new Map<string, THREE.Material>();

  const mat = (color: string, opts: { emissive?: string; rough?: number; metal?: number } = {}) => {
    const key = `${color}|${opts.emissive ?? ""}|${opts.rough ?? ""}|${opts.metal ?? ""}`;
    let m = mats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color,
        roughness: opts.rough ?? 0.55,
        metalness: opts.metal ?? 0.05,
        emissive: opts.emissive ?? "#000000",
        emissiveIntensity: opts.emissive ? 1.4 : 0,
      });
      mats.set(key, m);
    }
    return m;
  };
  const add = (geo: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = group) => {
    geos.push(geo);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, l: number, color: THREE.Material, x: number, y: number, z: number, r = 0.08) =>
    add(r > 0 ? new RoundedBoxGeometry(w, h, l, 3, Math.min(r, w / 2, h / 2, l / 2)) : new THREE.BoxGeometry(w, h, l), color, x, y, z);

  const wheels: THREE.Object3D[] = [];
  const wheel = (r: number, width: number, x: number, z: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, r, z);
    group.add(pivot);
    const tyre = add(new THREE.CylinderGeometry(r, r, width, 22), mat("#141917", { rough: 0.9 }), 0, 0, 0, pivot);
    tyre.rotation.z = Math.PI / 2;
    const hub = add(new THREE.CylinderGeometry(r * 0.5, r * 0.5, width + 0.02, 12), mat("#c9d2ce", { metal: 0.6, rough: 0.35 }), 0, 0, 0, pivot);
    hub.rotation.z = Math.PI / 2;
    // A spoke so the turning shows.
    add(new THREE.BoxGeometry(width + 0.04, r * 0.16, r * 1.5), mat("#5d6863"), 0, 0, 0, pivot);
    wheels.push(pivot);
  };
  const lamp = (w: number, h: number, x: number, y: number, z: number, color: string) => box(w, h, 0.06, mat(color, { emissive: color }), x, y, z, 0);

  let length = 4.3;
  let wheelRadius = 0.34;

  if (kind === "moto") {
    length = 2.1;
    wheelRadius = 0.31;
    wheel(0.31, 0.13, 0, -0.74);
    wheel(0.31, 0.15, 0, 0.7);
    box(0.3, 0.34, 1.2, mat("#26302c", { metal: 0.3 }), 0, 0.6, 0, 0.08);
    box(0.4, 0.24, 0.5, mat(accent, { rough: 0.3 }), 0, 0.86, -0.18, 0.1);
    box(0.32, 0.1, 0.6, mat(INK, { rough: 0.8 }), 0, 0.84, 0.3, 0.04);
    box(0.08, 0.5, 0.08, mat("#9aa6a1", { metal: 0.6 }), 0, 0.8, -0.62, 0);
    box(0.7, 0.05, 0.05, mat("#c9d2ce", { metal: 0.6 }), 0, 1.04, -0.6, 0);
    // The rider.
    const body = box(0.52, 0.6, 0.34, mat("#2f3b36"), 0, 1.24, 0.12, 0.14);
    body.rotation.x = -0.3;
    box(0.54, 0.08, 0.36, mat(NEON, { emissive: night ? NEON : undefined }), 0, 1.16, 0.15, 0.03).rotation.x = -0.3;
    add(new THREE.SphereGeometry(0.17, 20, 14), mat("#f4f7f5", { rough: 0.25 }), 0, 1.68, -0.02);
    add(new THREE.SphereGeometry(0.12, 16, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.3), mat(INK, { rough: 0.1, metal: 0.4 }), 0, 1.66, -0.07);
    for (const x of [-0.22, 0.22]) box(0.09, 0.09, 0.5, mat("#2f3b36"), x, 1.18, -0.34, 0.04).rotation.x = 0.5;
    // The delivery box, in the brand colors.
    box(0.62, 0.52, 0.56, mat(accent, { rough: 0.4 }), 0, 1.22, 0.64, 0.06);
    box(0.64, 0.07, 0.58, mat(INK), 0, 1.5, 0.64, 0.03);
    lamp(0.14, 0.1, 0, 0.98, -0.68, "#fff6d8");
    lamp(0.16, 0.06, 0, 0.98, 0.94, "#ff4b4b");
  } else if (kind === "carro") {
    length = 4.3;
    wheelRadius = 0.34;
    for (const x of [-0.86, 0.86]) for (const z of [-1.35, 1.35]) wheel(0.34, 0.26, x, z);
    box(1.86, 0.62, 4.3, mat(accent, { rough: 0.32, metal: 0.15 }), 0, 0.62, 0, 0.22);
    box(1.62, 0.6, 2.3, mat("#18232c", { rough: 0.12, metal: 0.5 }), 0, 1.18, 0.25, 0.24);
    box(1.5, 0.1, 1.9, mat("#f4f7fa", { rough: 0.4 }), 0, 1.5, 0.3, 0.05);
    box(0.95, 0.28, 0.34, mat(NEON, { emissive: night ? NEON : undefined, rough: 0.3 }), 0, 1.69, 0.3, 0.06);
    box(1.9, 0.12, 4.0, mat("#e9eef2", { rough: 0.5 }), 0, 0.42, 0, 0.05);
    for (const x of [-0.62, 0.62]) {
      lamp(0.4, 0.13, x, 0.72, -2.16, "#fff6d8");
      lamp(0.36, 0.12, x, 0.76, 2.16, "#ff4b4b");
    }
  } else {
    length = 8.6;
    wheelRadius = 0.52;
    for (const x of [-1.04, 1.04]) for (const z of [-2.9, 1.9, 3.1]) wheel(0.52, 0.42, x, z);
    box(2.0, 0.36, 8.3, mat("#2b302e", { metal: 0.3 }), 0, 0.66, 0, 0.05);
    box(2.42, 2.1, 2.0, mat(accent, { rough: 0.35, metal: 0.1 }), 0, 1.66, -3.15, 0.28);
    box(2.16, 0.78, 0.08, mat("#18232c", { rough: 0.1, metal: 0.5 }), 0, 2.14, -4.16, 0.03);
    for (const x of [-1.22, 1.22]) box(0.06, 0.62, 1.0, mat("#18232c", { rough: 0.1, metal: 0.5 }), x, 2.14, -3.35, 0.02);
    box(2.2, 0.36, 0.18, mat("#e2e6e4", { metal: 0.5 }), 0, 0.92, -4.18, 0.06);
    box(2.52, 2.86, 6.1, mat("#f7f6f1", { rough: 0.6 }), 0, 2.3, 0.95, 0.14);
    box(2.55, 0.34, 6.12, mat(NEON, { rough: 0.4 }), 0, 1.36, 0.95, 0.05);
    box(2.55, 0.12, 6.12, mat(INK), 0, 1.6, 0.95, 0.02);
    for (const x of [-0.82, 0.82]) {
      lamp(0.44, 0.2, x, 0.98, -4.28, "#fff6d8");
      lamp(0.3, 0.3, x, 0.98, 4.02, "#ff4b4b");
    }
  }

  // Soft contact shadow.
  const shadowTex = shadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: night ? 0.75 : 0.5 });
  const width = kind === "moto" ? 1.1 : kind === "carro" ? 2.6 : 3.4;
  const shadow = add(new THREE.PlaneGeometry(width, length * 1.18), shadowMat, 0, 0.02, 0);
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -1;

  // Headlight pool on the street at night.
  if (night) {
    const beamMat = new THREE.MeshBasicMaterial({ map: beamTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 });
    const beam = add(new THREE.PlaneGeometry(length * 1.6, length * 2.2), beamMat, 0, 0.03, -length * 1.45);
    beam.rotation.x = -Math.PI / 2;
  }

  // Pulse ring.
  const pulseMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, depthWrite: false, opacity: 0.5, side: THREE.DoubleSide });
  const pulse = add(new THREE.RingGeometry(0.86, 1, 48), pulseMat, 0, 0.04, 0);
  pulse.rotation.x = -Math.PI / 2;

  return {
    group,
    length,
    wheels,
    wheelRadius,
    pulse,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      shadowMat.dispose();
      shadowTex.dispose();
      pulseMat.dispose();
    },
  };
}

function radial(stops: [number, string][]) {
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
const shadowTexture = () =>
  radial([
    [0, "rgba(0,0,0,0.85)"],
    [0.55, "rgba(0,0,0,0.45)"],
    [1, "rgba(0,0,0,0)"],
  ]);
const beamTexture = () =>
  radial([
    [0, "rgba(255,246,214,0.55)"],
    [0.6, "rgba(255,246,214,0.14)"],
    [1, "rgba(255,246,214,0)"],
  ]);
