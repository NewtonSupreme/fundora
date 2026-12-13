// Geographic snapshot for the pitch. The app and deck use the same reference cities.
// Natural Earth 1:110m countries are public domain.
import { readFile, writeFile } from "node:fs/promises";

const source = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson";
const response = await fetch(source);
if (!response.ok) throw new Error(`Natural Earth download failed: ${response.status}`);
const world = await response.json();
const cities = JSON.parse(await readFile(new URL("../frontend/src/components/map/latam-localities.json", import.meta.url), "utf8"));
const mark = await readFile(new URL("./assets/mark.png", import.meta.url), "base64");

const width = 820;
const height = 575;
const scale = 5.2;
const mercator = (lat) => {
  const radians = Math.max(-84, Math.min(84, lat)) * Math.PI / 180;
  return Math.log(Math.tan(Math.PI / 4 + radians / 2)) * 180 / Math.PI;
};
const x = (lng) => width / 2 + (lng + 72) * scale;
const y = (lat) => height / 2 - (mercator(lat) - mercator(-8)) * scale;
const pathOfRing = (ring) => ring.map(([lng, lat], i) => `${i ? "L" : "M"}${x(lng).toFixed(1)} ${y(lat).toFixed(1)}`).join(" ") + " Z";
function pathOf(geometry) {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  return polygons.flatMap((polygon) => polygon.map(pathOfRing)).join(" ");
}
const countries = world.features
  .filter((feature) => feature.properties.CONTINENT === "North America" || feature.properties.CONTINENT === "South America")
  .map((feature) => `<path d="${pathOf(feature.geometry)}"/>`).join("");

const labelled = new Map([
  ["Ciudad de México", [-14, 2]], ["Caracas", [14, -5]], ["Bogotá", [14, 5]],
  ["Lima", [-14, 0]], ["São Paulo", [14, 2]], ["Santiago", [-14, 4]], ["Buenos Aires", [14, 19]],
]);
const markers = [...cities].sort((a, b) => Number(labelled.has(a.name)) - Number(labelled.has(b.name))).map((city) => {
  const size = labelled.has(city.name) ? 1.15 : .67;
  return `<use href="#pin" transform="translate(${x(city.lng).toFixed(1)} ${y(city.lat).toFixed(1)}) scale(${size})"/>`;
}).join("");
const labels = cities.filter(({ name }) => labelled.has(name)).map(({ name, lng, lat }) => {
  const [dx, dy] = labelled.get(name);
  return `<text x="${x(lng) + dx}" y="${y(lat) + dy}" text-anchor="${dx < 0 ? "end" : "start"}">${name}</text>`;
}).join("");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Latin American reference cities for FundOra">
<defs>
  <mask id="mark" mask-type="alpha"><image href="data:image/png;base64,${mark}" x="-7" y="-20" width="14" height="12"/></mask>
  <g id="pin">
    <path d="M-12-19Q-12-24-7-24H7Q12-24 12-19V-9Q12-4 7-4H4L0 0-4-4H-7Q-12-4-12-9Z" fill="#1ee38a" stroke="#102119" stroke-width="1.4"/>
    <rect x="-7" y="-20" width="14" height="12" fill="#092219" mask="url(#mark)"/>
  </g>
</defs>
<rect width="${width}" height="${height}" fill="#102129"/>
<g fill="#193e32" stroke="#4d7e6a" stroke-width=".85" fill-rule="evenodd">${countries}</g>
<g>${markers}</g>
<g font-family="sans-serif" font-size="12" font-weight="bold" fill="#e2f5eb" stroke="#102129" stroke-width="3" paint-order="stroke" stroke-linejoin="round">${labels}</g>
</svg>`;
await writeFile(new URL("./assets/latam-vision.svg", import.meta.url), svg);
console.log("Generated the LATAM map with Natural Earth boundaries and FundOra pins.");
