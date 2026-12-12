import "maplibre-gl/dist/maplibre-gl.css";

import { AttributionControl, type CustomLayerInterface, Map as MapLibre, Marker, MercatorCoordinate, NavigationControl, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

import { tt } from "../../i18n";
import { progressOf, roadOf, routeOf, type Shipment, VEHICLES } from "../../lib/delivery";
import { bounds, headingAt, type LngLat, pointAt, track, turn } from "../../lib/geo";
import { ROUTES } from "../../lib/routes";
import { IconHouse, IconStore } from "../icons";
import { buildStyle, doneGradient, THEMES } from "./mapStyle";
import { buildVehicle } from "./vehicles3d";

setWorkerUrl(workerUrl);

export type MapMode = "follow" | "route" | "free";

type Cam = { center: LngLat; zoom: number; pitch: number; bearing: number };

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Camera in between two others; the center moves in step with the zoom so a fly-in doesn't slide sideways. */
function blend(a: Cam, b: Cam, e: number): Cam {
  const dz = b.zoom - a.zoom;
  const fc = Math.abs(dz) > 0.05 ? (1 - 2 ** (-dz * e)) / (1 - 2 ** -dz) : e;
  return {
    center: [a.center[0] + (b.center[0] - a.center[0]) * fc, a.center[1] + (b.center[1] - a.center[1]) * fc],
    zoom: a.zoom + dz * e,
    pitch: a.pitch + (b.pitch - a.pitch) * e,
    bearing: a.bearing + turn(a.bearing, b.bearing) * e,
  };
}

type Props = {
  s: Shipment;
  mode: MapMode;
  onModeChange?: (m: MapMode) => void;
  /** "fly": from high above (after checkout); "swoop": from the whole route down to the vehicle. */
  intro?: "fly" | "swoop";
  compact?: boolean;
  interactive?: boolean;
  onFail?: () => void;
  /** Room kept free of the route when showing all of it, for overlays. */
  padding?: { top: number; bottom: number; left: number; right: number };
};

export default function Map3D({ s, mode, onModeChange, intro = "swoop", compact = false, interactive = true, onFail, padding }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const sRef = useRef(s);
  sRef.current = s;
  const control = useRef<{ setMode: (m: MapMode) => void } | null>(null);
  const modeChange = useRef(onModeChange);
  modeChange.current = onModeChange;
  const fail = useRef(onFail);
  fail.current = onFail;
  const firstMode = useRef(mode);
  const pad = useRef(padding);
  pad.current = padding;
  const [ready, setReady] = useState(false);
  const [small, setSmall] = useState(false);
  const [pins] = useState(() => ({ from: document.createElement("div"), to: document.createElement("div") }));

  const theme = THEMES[s.vehicle];
  const v = VEHICLES[s.vehicle];
  const route = routeOf(s);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const t = THEMES[s.vehicle];
    const path = ROUTES[s.vehicle].path as LngLat[];
    const tr = track(path);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const scale = compact ? 0.86 : 1;
    let disposed = false;

    let map: MapLibre;
    try {
      map = new MapLibre({
        container: el,
        style: buildStyle(t, path),
        center: path[0],
        zoom: t.follow.zoom - 5,
        pitch: 0,
        interactive,
        attributionControl: false,
        maxPitch: 78,
        fadeDuration: 180,
        scrollZoom: false,
        dragPan: !coarse,
        canvasContextAttributes: { antialias: true },
        locale: {
          "NavigationControl.ZoomIn": tt("Acercar"),
          "NavigationControl.ZoomOut": tt("Alejar"),
          "NavigationControl.ResetBearing": tt("Orientar al norte"),
          "Map.Title": tt("Mapa"),
        },
      });
    } catch {
      fail.current?.();
      return;
    }
    map.addControl(new AttributionControl({ compact: true }), "bottom-left");
    if (interactive && !compact && !coarse) map.addControl(new NavigationControl({ visualizePitch: true }), "bottom-right");

    const timeout = window.setTimeout(() => {
      if (!map.loaded()) fail.current?.();
    }, 20_000);
    map.on("webglcontextlost", () => fail.current?.());

    // ---- the vehicle, a three.js model drawn into the map's own WebGL context ----
    const model = buildVehicle(s.vehicle, VEHICLES[s.vehicle].accent, t.night);
    const scene = new THREE.Scene();
    scene.environmentIntensity = t.night ? 0.45 : 1;
    scene.add(model.group);
    scene.add(new THREE.HemisphereLight(t.night ? 0xbfeedd : 0xffffff, t.night ? 0x0b1311 : 0x9aa39f, t.night ? 1.5 : 1.7));
    const sun = new THREE.DirectionalLight(0xffffff, t.night ? 1.4 : 2.4);
    sun.position.set(-40, 80, -30);
    scene.add(sun);
    const camera = new THREE.Camera();
    const upright = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    const pose = { at: path[0]!, k: 1, alt: 0 };
    let renderer: THREE.WebGLRenderer | null = null;

    const layer: CustomLayerInterface = {
      id: "vehicle",
      type: "custom",
      renderingMode: "3d",
      onAdd(m, gl) {
        renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
        renderer.autoClear = false;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
      },
      render(gl, args) {
        if (!renderer) return;
        const mc = MercatorCoordinate.fromLngLat(pose.at, pose.alt);
        const k = mc.meterInMercatorCoordinateUnits() * pose.k;
        const local = new THREE.Matrix4().makeTranslation(mc.x, mc.y, mc.z).scale(new THREE.Vector3(k, -k, k)).multiply(upright);
        camera.projectionMatrix = new THREE.Matrix4().fromArray(args.defaultProjectionData.mainMatrix as unknown as number[]).multiply(local);
        if (!scene.environment) {
          // Reflections for the paint and glass; made here, where MapLibre resets its GL state after us.
          const pm = new THREE.PMREMGenerator(renderer);
          scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
          pm.dispose();
        }
        renderer.resetState();
        renderer.setViewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        renderer.clearDepth();
        renderer.render(scene, camera);
      },
      onRemove() {
        scene.environment?.dispose();
        model.dispose();
        renderer?.dispose();
      },
    };

    // ---- camera ----
    // Small or portrait maps: a smaller model, and the camera aims closer to it.
    let fr = { size: 1, lead: 1 };
    const measure = () => {
      const w = el.clientWidth || 800;
      const h = el.clientHeight || 450;
      fr = { size: Math.min(1, Math.max(0.8, w / 760)), lead: Math.min(1, Math.max(0.4, w / h / 1.78)) };
      setSmall(w < 560);
    };
    measure();
    map.on("resize", measure);
    const followCam = (d: number, bearing: number): Cam => ({
      center: pointAt(tr, Math.min(tr.length, d + t.follow.lead * fr.lead)),
      zoom: t.follow.zoom - (compact ? 0.35 : 0),
      pitch: t.follow.pitch,
      bearing,
    });
    const routeCam = (): Cam => {
      const p = pad.current ?? { top: 90, bottom: 40, left: 40, right: 40 };
      // Fitted flat, then tilted: a pitched fit is far too cautious about the horizon.
      const c = map.cameraForBounds(bounds(path), { padding: p, absolutePadding: true, bearing: t.overview.bearing, pitch: 0 });
      const center = c?.center ? (Array.isArray(c.center) ? (c.center as LngLat) : ([(c.center as { lng: number }).lng, (c.center as { lat: number }).lat] as LngLat)) : path[0]!;
      return { center, zoom: (c?.zoom ?? t.follow.zoom - 4) - 0.2, pitch: t.overview.pitch, bearing: t.overview.bearing };
    };
    const current = (): Cam => {
      const c = map.getCenter();
      return { center: [c.lng, c.lat], zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
    };

    let mode: MapMode = firstMode.current;
    let trans: { from: Cam; t0: number; dur: number } | null = null;
    let routeTarget: Cam | null = null;
    let userBusy = false;

    const setMode = (m: MapMode) => {
      if (m === mode && trans) return;
      mode = m;
      routeTarget = m === "route" ? routeCam() : null;
      trans = m === "free" ? null : { from: current(), t0: performance.now(), dur: reduced ? 0 : 1400 };
    };
    control.current = { setMode };

    map.on("movestart", (e) => {
      if (!(e as { originalEvent?: Event }).originalEvent) return;
      userBusy = true;
      trans = null;
      if (mode !== "free") {
        mode = "free";
        modeChange.current?.("free");
      }
    });
    map.on("moveend", () => {
      userBusy = false;
    });

    // ---- the loop: where the vehicle is now, where the camera looks ----
    let raf = 0;
    let last = performance.now();
    let lastD = -1;
    let lastF = -1;
    let lastGrad = 0;
    let headB = headingAt(tr, 0, t.follow.ahead / 5);
    let camB = headingAt(tr, 0, t.follow.ahead);
    const delivered = () => progressOf(sRef.current) >= 1;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const r = roadOf(progressOf(sRef.current));
      const d = r * tr.length;
      const moved = lastD < 0 ? 0 : Math.max(0, d - lastD);
      lastD = d;

      // Pose and heading, smoothed so corners turn instead of snapping.
      pose.at = pointAt(tr, d);
      const wantHead = headingAt(tr, d, Math.max(6, t.follow.ahead / 5));
      headB = (headB + turn(headB, wantHead) * (1 - Math.exp(-dt * 9)) + 360) % 360;
      const wantCam = headingAt(tr, d, t.follow.ahead);
      camB = (camB + turn(camB, wantCam) * (1 - Math.exp(-dt * 2.2)) + 360) % 360;
      model.group.rotation.y = (-headB * Math.PI) / 180;
      const zoom = map.getZoom();
      const mpp = (40_075_016.686 * Math.cos((pose.at[1] * Math.PI) / 180)) / (512 * 2 ** zoom);
      pose.k = Math.max(1, (t.follow.px * scale * fr.size * mpp) / model.length);
      pose.alt = map.queryTerrainElevation(pose.at) ?? 0;
      const spin = Math.min(0.7, moved / (model.wheelRadius * pose.k));
      for (const w of model.wheels) w.rotation.x -= spin;
      const live = r > 0 && r < 1;
      const phase = ((now / 1600) % 1 + 1) % 1;
      model.pulse.visible = live && !reduced;
      model.pulse.scale.setScalar(model.length * (0.42 + phase * 0.9));
      (model.pulse.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - phase);

      // The driven part of the route, repainted a few times a second.
      const f = d / tr.length;
      if (Math.abs(f - lastF) > 0.0004 && now - lastGrad > 120 && map.getLayer("route-done")) {
        lastF = f;
        lastGrad = now;
        map.setPaintProperty("route-done", "line-gradient", doneGradient(t.route.line, f));
        map.setPaintProperty("route-glow", "line-gradient", doneGradient(t.route.glow, f));
      }

      if (mode !== "free" && !userBusy) {
        const target = mode === "follow" && !delivered() ? followCam(d, camB) : (routeTarget ??= routeCam());
        let cam: Cam | null = mode === "follow" ? target : null;
        if (trans) {
          const e = ease(clamp01(trans.dur ? (now - trans.t0) / trans.dur : 1));
          cam = blend(trans.from, target, e);
          if (e >= 1) trans = null;
        }
        if (cam) map.jumpTo(cam);
      }
      map.triggerRepaint();
    };

    map.on("load", () => {
      if (disposed) return;
      window.clearTimeout(timeout);
      map.addLayer(layer);
      // Attribution starts folded behind its (i) button.
      el.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
      new Marker({ element: pins.from, anchor: "bottom" }).setLngLat(path[0]!).addTo(map);
      new Marker({ element: pins.to, anchor: "bottom" }).setLngLat(path[path.length - 1]!).addTo(map);
      // Opening shot.
      const r = roadOf(progressOf(sRef.current));
      const d = r * tr.length;
      camB = headingAt(tr, d, t.follow.ahead);
      headB = headingAt(tr, d, Math.max(6, t.follow.ahead / 5));
      const wide = routeCam();
      if (intro === "fly") {
        const mid = pointAt(tr, tr.length / 2);
        map.jumpTo({ center: mid, zoom: Math.max(5, wide.zoom - 3.5), pitch: 0, bearing: 0 });
      } else {
        map.jumpTo(wide);
      }
      if (mode === "free") mode = "follow";
      const start = mode;
      mode = start === "follow" ? "route" : start;
      routeTarget = wide;
      setMode(start);
      if (trans && !reduced) trans.dur = intro === "fly" ? 4200 : 2200;
      raf = requestAnimationFrame(tick);
      setReady(true);
    });

    return () => {
      disposed = true;
      window.clearTimeout(timeout);
      cancelAnimationFrame(raf);
      control.current = null;
      map.remove();
    };
    // The map is built once per shipment; later prop changes go through control.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.id, s.vehicle]);

  useEffect(() => {
    control.current?.setMode(mode);
  }, [mode]);

  return (
    <div className={`fmap absolute inset-0 ${theme.night ? "fmap-dark" : ""}`} style={{ background: theme.bg }}>
      {/* Inline position: MapLibre's stylesheet sets .maplibregl-map to relative. */}
      <div ref={box} style={{ position: "absolute", inset: 0 }} />
      <div className={`pointer-events-none absolute inset-0 grid place-items-center transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`} style={{ background: theme.bg }} aria-hidden={ready}>
        <div className="flex flex-col items-center gap-3">
          <span className="map-loader" style={{ ["--c" as string]: v.accent }} />
          <span className={`text-[12.5px] font-semibold ${theme.night ? "text-white/60" : "text-ink/55"}`}>{tt("Cargando mapa 3D…")}</span>
        </div>
      </div>
      {createPortal(<Pin kind="from" title={tt("Recoge en")} label={route.merchant} night={theme.night} accent={v.accent} onAccent={v.onAccent} compact={compact || small} />, pins.from)}
      {createPortal(<Pin kind="to" title={tt("Entrega en")} label={tt("Tu dirección")} night={theme.night} accent={v.accent} onAccent={v.onAccent} compact={compact || small} />, pins.to)}
    </div>
  );
}

function Pin({ kind, title, label, night, accent, onAccent, compact }: { kind: "from" | "to"; title: string; label: string; night: boolean; accent: string; onAccent: string; compact: boolean }) {
  const Icon = kind === "from" ? IconStore : IconHouse;
  const to = kind === "to";
  const bg = to ? accent : night ? "#0e1311" : "#ffffff";
  const fg = to ? onAccent : night ? "#ffffff" : "#0e1311";
  return (
    <div className="pointer-events-none flex flex-col items-center" aria-hidden>
      <div className={`flex items-center gap-2 rounded-2xl shadow-[0_14px_30px_-10px_rgba(0,0,0,.55)] ring-1 ring-black/5 ${compact ? "px-2 py-1.5" : "px-2.5 py-2"}`} style={{ background: bg, color: fg }}>
        <span className={`grid shrink-0 place-items-center rounded-xl ${compact ? "h-6 w-6" : "h-7 w-7"}`} style={{ background: to ? "rgba(255,255,255,.22)" : accent, color: to ? fg : onAccent }}>
          <Icon size={compact ? 14 : 16} weight="fill" />
        </span>
        <span className="pr-1 leading-tight">
          <span className="block text-[9.5px] font-extrabold uppercase tracking-[0.14em] opacity-70">{title}</span>
          <span className={`block whitespace-nowrap font-bold ${compact ? "text-[11.5px]" : "text-[12.5px]"}`}>{label}</span>
        </span>
      </div>
      {/* The pickup pin stands taller with no dot: the vehicle starts right under it. */}
      <span className={`w-[2px] ${to ? (compact ? "h-9" : "h-12") : compact ? "h-16" : "h-20"}`} style={{ background: `linear-gradient(${to ? accent : fg}, transparent)` }} />
      {to && <span className="-mt-1 h-2.5 w-2.5 rounded-full ring-4" style={{ background: accent, ["--tw-ring-color" as string]: `${accent}33` }} />}
    </div>
  );
}
