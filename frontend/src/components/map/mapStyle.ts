import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";

import type { Vehicle } from "../../lib/delivery";
import type { LngLat } from "../../lib/geo";

// One hand-made map style per vehicle, seen from straight above, drawn over
// OpenStreetMap vector tiles (OpenMapTiles schema, served by OpenFreeMap).
// Flat on purpose: no terrain or extruded buildings to download and draw.
//   moto   → the city at night: dark streets, deep green blocks, a neon route
//   carro  → a clean daylight plan: white streets on soft grey
//   camion → a warm road atlas for the highway between cities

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
  route: { line: string; rest: string; casing: string; glow: string };
  /** Camera while following: zoom, meters looked ahead for the heading, the model's length on screen in px. */
  follow: { zoom: number; ahead: number; px: number };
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
    building: ["#15231d", "#16261f", "#22392f"],
    label: "#6f9282",
    halo: "#0b1311",
    place: "#a8c8b9",
    route: { line: "#1ee38a", rest: "rgba(30,227,138,0.38)", casing: "#03140c", glow: "#1ee38a" },
    follow: { zoom: 16.4, ahead: 14, px: 62 },
  },
  carro: {
    night: false,
    bg: "#eceeed",
    residential: "#e6e9e7",
    park: "#d2eedd",
    grass: "#dcefe3",
    wood: "#c6e7d1",
    water: "#a6d4f4",
    road: { service: "#ffffff", minor: "#ffffff", street: "#ffffff", primary: "#ffffff", motorway: "#ffffff", casing: "#cfdad4" },
    building: ["#ffffff", "#dde2df", "#cdd4d0"],
    label: "#5a6b63",
    halo: "#ffffff",
    place: "#22302a",
    route: { line: "#2f8cff", rest: "rgba(47,140,255,0.42)", casing: "#ffffff", glow: "#2f8cff" },
    follow: { zoom: 15.9, ahead: 22, px: 64 },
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
    building: ["#f8ecd4", "#e9d5ae", "#d9bf8f"],
    label: "#6c5634",
    halo: "#fff6e4",
    place: "#3d3020",
    route: { line: "#ff8a00", rest: "rgba(255,138,0,0.45)", casing: "#5a3000", glow: "#ffb347" },
    follow: { zoom: 12.6, ahead: 500, px: 74 },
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

export function buildStyle(t: MapTheme, path: LngLat[]): StyleSpecification {
  return {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      omt: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      route: { type: "geojson", lineMetrics: true, data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: path } } },
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": t.bg } },
      { id: "residential", type: "fill", source: "omt", "source-layer": "landuse", filter: ["==", CLASS, "residential"], paint: { "fill-color": t.residential } },
      { id: "grass", type: "fill", source: "omt", "source-layer": "landcover", filter: ["match", CLASS, ["grass", "farmland"], true, false], paint: { "fill-color": t.grass } },
      { id: "wood", type: "fill", source: "omt", "source-layer": "landcover", filter: ["==", CLASS, "wood"], paint: { "fill-color": t.wood } },
      { id: "park", type: "fill", source: "omt", "source-layer": "park", paint: { "fill-color": t.park } },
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
        id: "buildings",
        type: "fill",
        source: "omt",
        "source-layer": "building",
        minzoom: 14,
        paint: { "fill-color": t.building[1], "fill-outline-color": t.building[2], "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0, 15, 1] },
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
