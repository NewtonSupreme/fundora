import { useEffect, useState } from "react";

import { tt } from "../i18n";
import { MERCHANT_NAMES, type Product } from "./catalog";
import { ROUTES } from "./routes";

// Delivery of physical purchases. Fundora has no logistics partner yet, so the
// trip is simulated in the browser and runs in accelerated time: a moto ride
// takes about a minute and a half, a truck haul about four. The size of the
// package picks the vehicle, and the vehicle picks the road: real streets of
// Caracas for a moto or a car, the highway from Valencia for a truck.

export type Vehicle = "moto" | "carro" | "camion";

export type Shipment = {
  /** Tracking code, e.g. FD-8K2M-41QX. */
  id: string;
  planId: string;
  productId: string;
  name: string;
  image: string;
  merchantId: string;
  vehicle: Vehicle;
  weightKg: number;
  createdAt: number;
  /** Real milliseconds from confirmation to delivery. */
  durationMs: number;
  /** Code the buyer gives the courier on delivery. */
  pin: string;
  /** Stars the buyer gave the delivery, once it arrived. */
  rating?: number;
};

export type VehicleInfo = {
  id: Vehicle;
  name: string;
  env: string;
  size: string;
  capacity: string;
  /** Simulated trip length shown to the buyer, in minutes. */
  simMinutes: number;
  durationMs: number;
  /** Length of the vehicle's route, in km. */
  km: number;
  model: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
};

export const VEHICLES: Record<Vehicle, VehicleInfo> = {
  moto: {
    id: "moto",
    name: tt("Moto"),
    env: tt("Ciudad"),
    size: tt("Paquete pequeño"),
    capacity: tt("Hasta 8 kg"),
    simMinutes: 35,
    durationMs: 95_000,
    km: ROUTES.moto.km,
    model: tt("Moto 150 cc con maletero"),
    accent: "#1ee38a",
    accentSoft: "#dcfbec",
    onAccent: "#0e1311",
  },
  carro: {
    id: "carro",
    name: tt("Carro"),
    env: tt("Avenidas"),
    size: tt("Caja mediana"),
    capacity: tt("Hasta 60 kg"),
    simMinutes: 110,
    durationMs: 150_000,
    km: ROUTES.carro.km,
    model: tt("Hatchback de reparto"),
    accent: "#2f8cff",
    accentSoft: "#e3f1fd",
    onAccent: "#ffffff",
  },
  camion: {
    id: "camion",
    name: tt("Camión"),
    env: tt("Carretera"),
    size: tt("Carga voluminosa"),
    capacity: tt("Hasta 3,5 toneladas"),
    simMinutes: 26 * 60,
    durationMs: 240_000,
    km: ROUTES.camion.km,
    model: tt("Camión 350 de carga"),
    accent: "#ff9f1c",
    accentSoft: "#fff1dc",
    onAccent: "#0e1311",
  },
};

// Products that travel: the vehicle and an approximate weight.
const PACKAGES: Record<string, [Vehicle, number]> = {
  "iphone-15-pro": ["moto", 0.4],
  "iphone-15-pro-max": ["moto", 0.45],
  "galaxy-s24-ultra": ["moto", 0.45],
  "poco-x3-pro": ["moto", 0.4],
  "poco-m4-pro": ["moto", 0.35],
  "airpods-pro": ["moto", 0.2],
  "switch-oled": ["moto", 0.9],
  "ipad-air": ["moto", 1.3],
  "macbook-air": ["moto", 1.8],
  watch: ["moto", 0.2],
  headphones: ["moto", 0.6],
  sneakers: ["moto", 1.1],
  jacket: ["moto", 1.4],
  dress: ["moto", 0.6],
  bag: ["moto", 0.9],
  sunglasses: ["moto", 0.2],
  ball: ["moto", 0.5],
  backpack: ["moto", 0.8],
  pharmacy: ["moto", 0.7],
  bakery: ["moto", 2.5],
  dinner: ["moto", 1.6],
  burger: ["moto", 2.2],
  ps5: ["carro", 6.8],
  tv: ["carro", 18],
  lamp: ["carro", 7],
  guitar: ["carro", 9],
  bike: ["carro", 13],
  groceries: ["carro", 22],
  sofa: ["camion", 64],
  bed: ["camion", 52],
};

/** How a product travels, or null for services, policies and in-store sales. */
export function packageFor(product: Pick<Product, "id" | "policy">): { vehicle: Vehicle; weightKg: number } | null {
  if (product.policy) return null;
  const p = PACKAGES[product.id];
  return p ? { vehicle: p[0], weightKg: p[1] } : null;
}

// ---- time and stages ----

export type StageId = "confirmado" | "preparando" | "recogido" | "camino" | "entregado";
export const STAGES: { id: StageId; at: number; title: string; body: string }[] = [
  { id: "confirmado", at: 0, title: tt("Pedido confirmado"), body: tt("La compra quedó registrada en Cardano.") },
  { id: "preparando", at: 0.1, title: tt("Preparando tu paquete"), body: tt("{0} lo está empacando.") },
  { id: "recogido", at: 0.24, title: tt("Recogido"), body: tt("{0} ya tiene tu paquete.") },
  { id: "camino", at: 0.3, title: tt("En camino"), body: tt("Va hacia tu dirección.") },
  { id: "entregado", at: 1, title: tt("Entregado"), body: tt("Tu paquete llegó.") },
];
/** The vehicle leaves the store at this point of the trip. */
export const DEPART = 0.3;

export const progressOf = (s: Shipment, now = Date.now()) => Math.min(1, Math.max(0, (now - s.createdAt) / s.durationMs));
/** Index in STAGES of the current stage. */
export const stageOf = (p: number) => STAGES.reduce((n, st, i) => (p >= st.at ? i : n), 0);
/** Share of the road travelled, 0 before pickup and 1 on arrival. */
export const roadOf = (p: number) => Math.min(1, Math.max(0, (p - DEPART) / (1 - DEPART)));
/** When a stage was reached, or will be. */
export const stageTime = (s: Shipment, at: number) => s.createdAt + at * s.durationMs;

/** "12 min", "1 h 40 min" or "18 h": the simulated time left. */
export function etaText(s: Shipment, now = Date.now()) {
  const left = Math.ceil((1 - progressOf(s, now)) * VEHICLES[s.vehicle].simMinutes);
  if (left < 60) return tt("{0} min", Math.max(1, left));
  const h = Math.floor(left / 60);
  const m = left % 60;
  return h >= 6 || m === 0 ? tt("{0} h", h) : tt("{0} h {1} min", h, m);
}

// ---- the people and places, derived from the tracking code ----

const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16_777_619) >>> 0), 2_166_136_261);
const COURIERS = ["Luis Pérez", "María Gómez", "José Rodríguez", "Andreína Díaz", "Carlos Rivas", "Yuleisy Mora", "Daniel Castillo", "Gabriela Rojas"];

export function courierOf(s: Shipment) {
  const h = hash(s.id);
  const name = COURIERS[h % COURIERS.length]!;
  const letters = "ABCDEFGHJKLMNPRSTUVWXYZ";
  const at = (shift: number, n: number) => (h >>> shift) % n;
  const plate = `${letters[at(0, 23)]}${letters[at(5, 23)]}${at(9, 10)}${at(13, 10)}${letters[at(17, 23)]}${at(21, 10)}${letters[at(25, 23)]}`;
  return {
    name,
    initials: name.split(" ").map((w) => w[0]).join(""),
    rating: (4.7 + ((h >>> 3) % 4) / 10).toFixed(1),
    trips: 180 + (h % 900),
    plate,
  };
}

export function routeOf(s: Shipment) {
  const merchant = MERCHANT_NAMES[s.merchantId] ?? s.merchantId;
  const place = {
    moto: [tt("{0}, Chacao", merchant), tt("Tu dirección, Altamira")],
    carro: [tt("{0}, Las Mercedes", merchant), tt("Tu dirección, Santa Eduvigis")],
    camion: [tt("Almacén {0}, Valencia", merchant), tt("Tu dirección, Caracas")],
  }[s.vehicle];
  return { km: VEHICLES[s.vehicle].km, from: place[0]!, to: place[1]!, merchant };
}

// ---- storage ----

const KEY = (owner: string) => `fundora.shipments.${owner}`;
const EVENT = "fundora:shipments";
const CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const code = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => CODE[b % CODE.length]).join("");

export function loadShipments(owner: string | null): Shipment[] {
  if (!owner) return [];
  try {
    return JSON.parse(localStorage.getItem(KEY(owner)) ?? "[]") as Shipment[];
  } catch {
    return [];
  }
}

function store(owner: string, list: Shipment[]) {
  localStorage.setItem(KEY(owner), JSON.stringify(list));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

/** Start the delivery of a purchase; null if the product doesn't travel. */
export function createShipment(owner: string, product: Product, planId: string, at = Date.now()): Shipment | null {
  const pkg = packageFor(product);
  if (!pkg) return null;
  const s: Shipment = {
    id: `FD-${code(4)}-${code(4)}`,
    planId,
    productId: product.id,
    name: product.name,
    image: product.image,
    merchantId: product.merchantId,
    vehicle: pkg.vehicle,
    weightKg: pkg.weightKg,
    createdAt: at,
    durationMs: VEHICLES[pkg.vehicle].durationMs,
    pin: String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0]! % 9000)),
  };
  store(owner, [s, ...loadShipments(owner).filter((x) => x.planId !== planId)]);
  return s;
}

export function updateShipment(owner: string, id: string, patch: Partial<Shipment>) {
  store(owner, loadShipments(owner).map((s) => (s.id === id ? { ...s, ...patch } : s)));
}

/** Move every delivery forward in time (the demo's time controls). */
export function advanceShipments(owner: string, ms: number) {
  const list = loadShipments(owner);
  if (list.length) store(owner, list.map((s) => ({ ...s, createdAt: s.createdAt - ms })));
}

export function clearShipments(owner: string) {
  localStorage.removeItem(KEY(owner));
}

/** The shipments of a wallet, re-read when any changes, with a clock that ticks while one is on the road. */
export function useShipments(owner: string | null) {
  const [list, setList] = useState(() => loadShipments(owner));
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const reload = () => setList(loadShipments(owner));
    reload();
    window.addEventListener(EVENT, reload);
    window.addEventListener("storage", reload);
    return () => {
      window.removeEventListener(EVENT, reload);
      window.removeEventListener("storage", reload);
    };
  }, [owner]);
  const live = list.some((s) => progressOf(s, now) < 1);
  useEffect(() => {
    if (!live) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [live]);
  return { list, now, live };
}
