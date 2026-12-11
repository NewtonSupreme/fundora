import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

import { detect, fromTag, fromTimeZone, type Locale, LOCALES, setLocaleForTests, tt } from ".";
import de from "./locales/de.json";
import en from "./locales/en.json";
import fr from "./locales/fr.json";
import pt from "./locales/pt.json";
import zh from "./locales/zh.json";

describe("language detection", () => {
  it("prefers a ?lang= link, then the saved choice", () => {
    expect(detect({ search: "?lang=zh", saved: "fr", languages: ["en-US"] })).toEqual({ locale: "zh", source: "url" });
    expect(detect({ saved: "fr", languages: ["en-US"] })).toEqual({ locale: "fr", source: "saved" });
  });

  it("uses the first browser language Fundora speaks", () => {
    expect(detect({ languages: ["ja-JP", "pt-BR", "en"] })).toEqual({ locale: "pt", source: "browser" });
    expect(fromTag("zh-Hant-TW")).toBe("zh");
    expect(fromTag("it-IT")).toBeUndefined();
  });

  it("falls back to the region of the time zone, then English", () => {
    expect(detect({ languages: ["ja"], zone: "America/New_York" })).toEqual({ locale: "en", source: "region" });
    expect(fromTimeZone("America/Caracas")).toBe("es");
    expect(fromTimeZone("America/Sao_Paulo")).toBe("pt");
    expect(fromTimeZone("Asia/Shanghai")).toBe("zh");
    expect(fromTimeZone("Europe/Berlin")).toBe("de");
    expect(detect({ languages: ["ja"], zone: "Asia/Tokyo" })).toEqual({ locale: "en", source: "default" });
  });
});

describe("tt", () => {
  afterEach(() => setLocaleForTests("es"));

  it("returns the Spanish source and fills the arguments", () => {
    expect(tt("Hace {0} min", 5)).toBe("Hace 5 min");
  });

  it("translates, and keeps the arguments in the translated order", () => {
    setLocaleForTests("en");
    expect(tt("Hace {0} min", 5)).toBe("5 min ago");
  });
});

// Every text the app passes to tt() must be translated in every language, and
// keep the same "{n}" placeholders.
const SRC = fileURLToPath(new URL("..", import.meta.url));
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !e.name.includes(".test.") ? [join(dir, e.name)] : [],
  );
}
const KEYS = new Set<string>();
for (const file of sources(SRC)) {
  for (const m of readFileSync(file, "utf8").matchAll(/\btt\(\s*("(?:[^"\\]|\\.)*")/g)) KEYS.add(JSON.parse(m[1]!) as string);
}
const DICTS: Record<Exclude<Locale, "es">, Record<string, string>> = { en, pt, fr, de, zh };
const holes = (s: string) => [...s.matchAll(/\{\d+\}/g)].map((m) => m[0]).sort().join();

describe("locale files", () => {
  it("cover the six languages of the menu", () => {
    expect(LOCALES.map((l) => l.id)).toEqual(["es", "en", "pt", "fr", "de", "zh"]);
  });

  for (const [id, dict] of Object.entries(DICTS)) {
    it(`${id} translates every text, with the same placeholders`, () => {
      const missing = [...KEYS].filter((k) => !dict[k]);
      expect(missing, `${missing.length} missing in ${id}`).toEqual([]);
      const broken = [...KEYS].filter((k) => holes(dict[k]!) !== holes(k));
      expect(broken).toEqual([]);
    });
  }
});
