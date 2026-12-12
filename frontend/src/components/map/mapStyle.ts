import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";

import type { Vehicle } from "../../lib/delivery";
import type { LngLat } from "../../lib/geo";

// One hand-made map style per vehicle, drawn over OpenStreetMap vector tiles
// (OpenMapTiles schema, served by OpenFreeMap) and Terrain Tiles elevation.
//   moto   → the city at night: dark streets, deep green towers, a neon route
//   carro  → daylight architectural model: white blocks on a mint plan
//   camion → golden-hour topography: hillshade and relief along the highway

export type MapTheme = {
  night: boolean;
  bg: string;
  residential: string;
  park: string;
  grass: string;
  wood: string;
  water: string;
  road: { service: string; minor: string; street: string; primary: string; motorway: string; casing: string };
  building: [string, string, string];
  label: string;
  halo: string;
  place: string;
  hill: { shadow: string; highlight: string; accent: string; strength: number };
  sky: { sky: string; horizon: string; fog: string };
  light: { color: string; intensity: number };
  terrain: number;
  route: { line: string; rest: string; casing: string; glow: string };
  /** Camera while following: zoom, pitch, meters looked ahead, the model's length on screen in px. */
  follow: { zoom: number; pitch: number; ahead: number; lead: number; px: number };
  overview: { bearing: number; pitch: number };
};

export const THEMES: Record<Vehicle, MapTheme> = {
  moto: {
    night: true,
    bg: "#0b1311",
    residential: "#0e1814",
    park: "#0f2219",
    grass: "#0f1f18",
    wood: "#11261c",
    water: "#0a2431",
    road: { service: "#141e1a", minor: "#19251f", street: "#1f2f28", primary: "#27392f", motorway: "#2e4639", casing: "#070c0a" },
    building: ["#15231d", "#1b3129", "#24493b"],
    label: "#6f9282",
    halo: "#0b1311",
    place: "#a8c8b9",
    hill: { shadow: "#020504", highlight: "#1c3329", accent: "#0b1311", strength: 0.55 },
    sky: { sky: "#02100a", horizon: "#15402e", fog: "#0b1311" },
    light: { color: "#c4ffe4", intensity: 0.32 },
    terrain: 1.3,
    route: { line: "#1ee38a", rest: "rgba(30,227,138,0.38)", casing: "#03140c", glow: "#1ee38a" },
    follow: { zoom: 17.4, pitch: 62, ahead: 70, lead: 30, px: 66 },
    overview: { bearing: -18, pitch: 52 },
  },
  carro: {
    night: false,
    bg: "#eef2ef",
    residential: "#e8eeea",
    park: "#d2eedd",
    grass: "#dcefe3",
    wood: "#c6e7d1",
    water: "#a6d4f4",
    road: { service: "#ffffff", minor: "#ffffff", street: "#ffffff", primary: "#ffffff", motorway: "#ffffff", casing: "#cfdad4" },
    building: ["#ffffff", "#f5f8f7", "#e8f0f7"],
    label: "#5a6b63",
    halo: "#ffffff",
    place: "#22302a",
    hill: { shadow: "#b3c3bb", highlight: "#ffffff", accent: "#d6e0db", strength: 0.35 },
    sky: { sky: "#b9dcff", horizon: "#f3f8ff", fog: "#eef2ef" },
    light: { color: "#ffffff", intensity: 0.48 },
    terrain: 1.3,
    route: { line: "#2f8cff", rest: "rgba(47,140,255,0.42)", casing: "#ffffff", glow: "#2f8cff" },
    follow: { zoom: 16.9, pitch: 60, ahead: 110, lead: 45, px: 74 },
    overview: { bearing: 24, pitch: 50 },
  },
  camion: {
    night: false,
    bg: "#f1e3c3",
    residential: "#ebd8b1",
    park: "#dedb9f",
    grass: "#e5dba8",
    wood: "#cfcf90",
    water: "#8cc9da",
    road: { service: "#fbf1dc", minor: "#fff8ea", street: "#ffffff", primary: "#ffe2a6", motorway: "#ffc363", casing: "#d3ad72" },
    building: ["#f8ecd4", "#f0dfbe", "#e6cd9f"],
    label: "#6c5634",
    halo: "#fff6e4",
    place: "#3d3020",
    hill: { shadow: "#5e3f18", highlight: "#fff4d8", accent: "#a5773c", strength: 0.7 },
    sky: { sky: "#93c6e6", horizon: "#ffe2b4", fog: "#f1e3c3" },
    light: { color: "#fff0d4", intensity: 0.42 },
    terrain: 1.7,
    route: { line: "#ff8a00", rest: "rgba(255,138,0,0.45)", casing: "#5a3000", glow: "#ffb347" },
    follow: { zoom: 13.4, pitch: 64, ahead: 2600, lead: 1100, px: 100 },
    overview: { bearing: 0, pitch: 45 },
  },
};

const NAME: ExpressionSpecification = ["coalesce", ["get", "name:es"], ["get", "name:latin"], ["get", "name"]];
const CLASS: ExpressionSpecification = ["get", "class"];
const ROADS = ["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service"];

const byClass = (t: MapTheme["road"]): ExpressionSpecification => [
  "match",
  CLASS,
  ["motorway", "trunk"],
  t.motorway,
  "primary",
  t.primary,
  ["secondary", "tertiary"],
  t.street,
  "minor",
  t.minor,
  t.service,
];
const width = (scale: number): ExpressionSpecification => [
  "interpolate",
  ["exponential", 1.6],
  ["zoom"],
  8,
  ["match", CLASS, ["motorway", "trunk"], 1.2 * scale, "primary", 0.7 * scale, 0],
  13,
  ["match", CLASS, ["motorway", "trunk"], 4 * scale, "primary", 3 * scale, ["secondary", "tertiary"], 2 * scale, "minor", 0.8 * scale, 0.4 * scale],
  18,
  ["match", CLASS, ["motorway", "trunk"], 34 * scale, "primary", 30 * scale, ["secondary", "tertiary"], 26 * scale, "minor", 18 * scale, 10 * scale],
];

export const DEM_TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

export function buildStyle(t: MapTheme, path: LngLat[]): StyleSpecification {
  const dem = {
    type: "raster-dem" as const,
    tiles: [DEM_TILES],
    encoding: "terrarium" as const,
    tileSize: 256,
    maxzoom: 14,
    attribution: '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Terrain Tiles · Mapzen</a>',
  };
  return {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      omt: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      dem,
      hills: { ...dem, attribution: "" },
      route: { type: "geojson", lineMetrics: true, data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: path } } },
    },
    terrain: { source: "dem", exaggeration: t.terrain },
    sky: {
      "sky-color": t.sky.sky,
      "horizon-color": t.sky.horizon,
      "fog-color": t.sky.fog,
      "sky-horizon-blend": 0.6,
      "horizon-fog-blend": 0.7,
      "fog-ground-blend": 0.75,
      "atmosphere-blend": 0,
    },
    light: { anchor: "viewport", color: t.light.color, intensity: t.light.intensity, position: [1.3, 210, 38] },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": t.bg } },
      { id: "residential", type: "fill", source: "omt", "source-layer": "landuse", filter: ["==", CLASS, "residential"], paint: { "fill-color": t.residential } },
      { id: "grass", type: "fill", source: "omt", "source-layer": "landcover", filter: ["match", CLASS, ["grass", "farmland"], true, false], paint: { "fill-color": t.grass } },
      { id: "wood", type: "fill", source: "omt", "source-layer": "landcover", filter: ["==", CLASS, "wood"], paint: { "fill-color": t.wood } },
      { id: "park", type: "fill", source: "omt", "source-layer": "park", paint: { "fill-color": t.park } },
      {
        id: "hillshade",
        type: "hillshade",
        source: "hills",
        paint: {
          "hillshade-shadow-color": t.hill.shadow,
          "hillshade-highlight-color": t.hill.highlight,
          "hillshade-accent-color": t.hill.accent,
          "hillshade-exaggeration": t.hill.strength,
        },
      },
      { id: "water", type: "fill", source: "omt", "source-layer": "water", paint: { "fill-color": t.water } },
      {
        id: "waterway",
        type: "line",
        source: "omt",
        "source-layer": "waterway",
        paint: { "line-color": t.water, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.6, 16, 4] },
      },
      {
        id: "road-casing",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        filter: ["all", ["in", CLASS, ["literal", ROADS]], ["!=", ["get", "brunnel"], "tunnel"]],
        layout: { "line-cap": "round", "line-join": "round", "line-sort-key": ["match", CLASS, ["motorway", "trunk"], 3, "primary", 2, 1] },
        paint: { "line-color": t.road.casing, "line-width": width(1.28), "line-opacity": t.night ? 0.9 : 1 },
      },
      {
        id: "road",
        type: "line",
        source: "omt",
        "source-layer": "transportation",
        filter: ["all", ["in", CLASS, ["literal", ROADS]], ["!=", ["get", "brunnel"], "tunnel"]],
        layout: { "line-cap": "round", "line-join": "round", "line-sort-key": ["match", CLASS, ["motorway", "trunk"], 3, "primary", 2, 1] },
        paint: { "line-color": byClass(t.road), "line-width": width(1) },
      },
      {
        id: "route-casing",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": t.route.casing, "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 8, 5, 13, 9, 17, 16, 19, 26], "line-opacity": t.night ? 0.8 : 0.95 },
      },
      {
        id: "route-rest",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": t.route.rest, "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 8, 2.5, 13, 4.5, 17, 8, 19, 14], "line-dasharray": [1.4, 1.1] },
      },
      {
        id: "route-glow",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 8, 10, 13, 18, 17, 30, 19, 46],
          "line-blur": ["interpolate", ["linear"], ["zoom"], 8, 6, 17, 16],
          "line-opacity": t.night ? 0.55 : 0.28,
          "line-gradient": ["step", ["line-progress"], t.route.glow, 0.000001, "rgba(0,0,0,0)"],
        },
      },
      {
        id: "route-done",
        type: "line",
        source: "route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 8, 3, 13, 5.5, 17, 10, 19, 17],
          "line-gradient": ["step", ["line-progress"], t.route.line, 0.000001, "rgba(0,0,0,0)"],
        },
      },
      {
        id: "buildings",
        type: "fill-extrusion",
        source: "omt",
        "source-layer": "building",
        minzoom: 13,
        filter: ["!", ["has", "hide_3d"]],
        paint: {
          "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 6], 0, t.building[0], 30, t.building[1], 90, t.building[2]],
          "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 13, 0, 14, ["coalesce", ["get", "render_height"], 6]],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": t.night ? 0.96 : 0.94,
          "fill-extrusion-vertical-gradient": true,
        },
      },
      {
        id: "road-names",
        type: "symbol",
        source: "omt",
        "source-layer": "transportation_name",
        minzoom: 14,
        filter: ["match", CLASS, ["motorway", "trunk", "primary", "secondary", "tertiary", "minor"], true, false],
        layout: {
          "symbol-placement": "line",
          "text-field": NAME,
          "text-font": ["Noto Sans Regular"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 14, 10.5, 18, 13],
          "text-rotation-alignment": "map",
          "text-pitch-alignment": "viewport",
        },
        paint: { "text-color": t.label, "text-halo-color": t.halo, "text-halo-width": 1.4 },
      },
      {
        id: "places",
        type: "symbol",
        source: "omt",
        "source-layer": "place",
        filter: ["match", CLASS, ["city", "town", "village", "suburb", "neighbourhood", "quarter"], true, false],
        layout: {
          "text-field": NAME,
          "text-font": ["Noto Sans Bold"],
          "text-size": ["match", CLASS, "city", 16, "town", 14, ["suburb", "quarter"], 12.5, 11.5],
          "text-transform": ["match", CLASS, ["suburb", "neighbourhood", "quarter"], "uppercase", "none"],
          "text-letter-spacing": ["match", CLASS, ["suburb", "neighbourhood", "quarter"], 0.12, 0.02],
          "text-max-width": 8,
        },
        paint: { "text-color": t.place, "text-halo-color": t.halo, "text-halo-width": 1.6, "text-opacity": 0.9 },
      },
    ],
  };
}

/** The share of the route already driven, painted on the route's gradient layers. */
export const doneGradient = (color: string, f: number): ExpressionSpecification =>
  f >= 1 ? ["step", ["line-progress"], color, 2, color] : ["step", ["line-progress"], color, Math.max(0.000001, f), "rgba(0,0,0,0)"];
