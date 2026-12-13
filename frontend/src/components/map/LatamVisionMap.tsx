import "maplibre-gl/dist/maplibre-gl.css";

import { AttributionControl, FullscreenControl, Map as MapLibre, Marker, NavigationControl, setWorkerUrl, type LngLatBoundsLike } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { useEffect, useId, useRef, useState } from "react";

import { intlLocale, tt } from "../../i18n";
import { ArrowRight, IconMapPin } from "../icons";
import cities from "./latam-localities.json";
import { buildStyle, THEMES } from "./mapStyle";

setWorkerUrl(workerUrl);

type City = (typeof cities)[number];
const ALL: LngLatBoundsLike = [[-106, -40], [-36, 29]];
type Region = { id: string; title: string; countries: string[]; bounds: LngLatBoundsLike };
const REGIONS: [Region, ...Region[]] = [
  { id: "all", title: "Toda LATAM", countries: [], bounds: ALL },
  { id: "north", title: "México y Centroamérica", countries: ["México", "Guatemala", "Honduras", "Nicaragua", "Costa Rica", "Panamá"], bounds: [[-108, 5], [-76, 30]] },
  { id: "caribbean", title: "Caribe y Andes", countries: ["República Dominicana", "Venezuela", "Colombia", "Ecuador", "Perú", "Bolivia"], bounds: [[-84, -20], [-62, 23]] },
  { id: "south", title: "Brasil y Cono Sur", countries: ["Brasil", "Chile", "Argentina", "Paraguay", "Uruguay"], bounds: [[-76, -41], [-34, -8]] },
];
const PRIORITY = ["Ciudad de México", "Bogotá", "Caracas", "Lima", "São Paulo", "Santiago", "Buenos Aires", "Santo Domingo"];
const orderedCities = [
  ...PRIORITY.map((name) => cities.find((city) => city.name === name)!),
  ...cities.filter((city) => !PRIORITY.includes(city.name)),
];
const base = buildStyle({ ...THEMES.moto, bg: "#132c23", water: "#102129", place: "#adc8be" }, [[0, 0], [0, 0]]);
const style = {
  ...base,
  layers: base.layers.filter((layer) => !layer.id.startsWith("route-") && layer.id !== "places"),
};
style.layers.push(
  {
    id: "vision-borders", type: "line", source: "omt", "source-layer": "boundary",
    filter: ["==", ["get", "admin_level"], 2],
    paint: { "line-color": "#78a895", "line-opacity": 0.48, "line-width": 0.85 },
  },
  {
    id: "vision-local-labels", type: "symbol", source: "omt", "source-layer": "place", minzoom: 5,
    filter: ["in", ["get", "class"], ["literal", ["city", "town"]]],
    layout: {
      "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 11,
      "text-offset": [0, 0.9], "text-anchor": "top",
    },
    paint: { "text-color": "#adc8be", "text-halo-color": "#102119", "text-halo-width": 1.3 },
  },
);

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function fit(map: MapLibre, bounds: LngLatBoundsLike, animate = true) {
  map.fitBounds(bounds, { padding: { top: 64, right: 36, bottom: 38, left: 36 }, duration: animate && !reducedMotion() ? 650 : 0, maxZoom: 5.5 });
}

export default function LatamVisionMap() {
  const canvas = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre | null>(null);
  const selectedRef = useRef<City | null>(null);
  const regionRef = useRef(REGIONS[0]!);
  const directoryId = useId();
  const [region, setRegion] = useState(REGIONS[0]!);
  const [selected, setSelected] = useState<City | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");

  function focus(city: City) {
    selectedRef.current = city;
    setSelected(city);
    mapRef.current?.easeTo({ center: [city.lng, city.lat], zoom: 5.6, duration: reducedMotion() ? 0 : 650 });
  }

  function chooseRegion(id: string) {
    const next = REGIONS.find((item) => item.id === id) ?? REGIONS[0]!;
    regionRef.current = next;
    selectedRef.current = null;
    setRegion(next);
    setSelected(null);
    if (mapRef.current) fit(mapRef.current, next.bounds);
  }

  useEffect(() => {
    if (!canvas.current || !frame.current) return;
    const container = canvas.current;
    let map: MapLibre;
    try {
      map = new MapLibre({
        container, style, center: [-72, -7], zoom: 2.2, minZoom: 1, maxZoom: 11,
        renderWorldCopies: false, attributionControl: false, cooperativeGestures: true,
        dragRotate: false, touchPitch: false,
      });
    } catch {
      setStatus("unavailable");
      return;
    }

    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    map.addControl(new FullscreenControl({ container: frame.current }), "top-right");
    map.addControl(new AttributionControl({ compact: false }), "bottom-right");

    let loaded = false;
    const timeout = window.setTimeout(() => { if (!loaded) setStatus("unavailable"); }, 14_000);
    const pins = orderedCities.map((city) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "latam-pin";
      button.dataset.city = city.name;
      button.setAttribute("aria-label", `${city.name}, ${city.country}`);
      button.title = city.name;
      button.innerHTML = '<span class="latam-pin-face" aria-hidden="true"><span class="latam-pin-mark"></span></span>';
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        focus(city);
      });
      const marker = new Marker({ element: button, anchor: "bottom" }).setLngLat([city.lng, city.lat]).addTo(map);
      return { city, button, marker };
    });

    function placePins() {
      const selection = selectedRef.current;
      const { clientWidth, clientHeight } = container;
      const positioned: { x: number; y: number }[] = [];
      const sequence = selection
        ? [...pins.filter(({ city }) => city === selection), ...pins.filter(({ city }) => city !== selection)]
        : pins;
      for (const { city, button } of sequence) {
        const point = map.project([city.lng, city.lat]);
        const active = city === selection;
        const fits = point.x >= 13 && point.x <= clientWidth - 13 && point.y >= 31 && point.y <= clientHeight - 16;
        const overlaps = positioned.some(({ x, y }) => Math.abs(point.x - x) < 27 && Math.abs(point.y - y) < 28);
        const matchesRegion = regionRef.current.id === "all" || regionRef.current.countries.includes(city.country);
        const visible = fits && !overlaps && matchesRegion;
        button.hidden = !visible;
        button.dataset.selected = String(active);
        button.setAttribute("aria-pressed", String(active));
        if (visible) positioned.push(point);
      }
    }

    map.on("move", placePins);
    map.on("resize", placePins);
    map.on("load", () => {
      loaded = true;
      window.clearTimeout(timeout);
      if (selectedRef.current) {
        const { lng, lat } = selectedRef.current;
        map.jumpTo({ center: [lng, lat], zoom: 5.6 });
      } else {
        fit(map, regionRef.current.bounds, false);
      }
      placePins();
      setStatus("ready");
    });
    return () => {
      window.clearTimeout(timeout);
      mapRef.current = null;
      map.remove();
    };
  }, []);

  const locations = region.id === "all" ? orderedCities : orderedCities.filter(({ country }) => region.countries.includes(country));

  return (
    <div className="vision-atlas">
      <div ref={frame} className="vision-map-frame">
        <div ref={canvas} className="fmap fmap-dark vision-map-canvas" style={{ position: "absolute", inset: 0 }} aria-label={tt("Mapa interactivo de Latinoamérica")} />
        <div className="vision-map-key">
          <span className="latam-pin-key" aria-hidden="true"><span className="latam-pin-mark" /></span>
          {tt("Localidades de referencia")}
        </div>
        {status !== "ready" && (
          <p className="vision-map-message" role="status">
            {status === "loading" ? tt("Cargando mapa…") : tt("El mapa no está disponible. Puedes recorrer las localidades en la lista.")}
          </p>
        )}
        <button type="button" className="vision-reset" onClick={() => chooseRegion("all")} disabled={status !== "ready"}>
          {tt("Vista regional")}
        </button>
      </div>
      <div className="vision-directory">
        <div className="vision-directory-heading">
          <h3>{tt("Explora la región")}</h3>
          <p>{tt("Selecciona una localidad para verla en el mapa.")}</p>
          <label htmlFor={directoryId} className="sr-only">{tt("Filtrar por región")}</label>
          <select id={directoryId} value={region.id} onChange={(event) => chooseRegion(event.target.value)}>
            {REGIONS.map(({ id, title }) => <option key={id} value={id}>{tt(title)}</option>)}
          </select>
        </div>
        <ul className="vision-directory-list" aria-label={tt("Localidades de referencia")}>
          {locations.map((city) => (
            <li key={city.name}>
              <button type="button" aria-pressed={selected === city} onClick={() => {
                focus(city);
                if (status === "ready" && window.matchMedia("(max-width: 849px)").matches) {
                  frame.current?.scrollIntoView({ block: "start", behavior: reducedMotion() ? "instant" : "smooth" });
                }
              }}>
                <IconMapPin size={17} aria-hidden />
                <span><strong>{city.name}</strong><small>{city.country}</small></span>
                <ArrowRight size={15} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <div className="vision-directory-count">{new Intl.NumberFormat(intlLocale).format(locations.length)} {tt("localidades")}</div>
      </div>
    </div>
  );
}
