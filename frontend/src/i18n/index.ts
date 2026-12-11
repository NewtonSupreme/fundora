// Fundora speaks the visitor's language. The source text is Spanish: every
// string in the UI goes through `tt(spanishText, ...args)`, and each
// locale file maps that Spanish text to its translation ("{0}", "{1}" are the
// arguments). A missing entry falls back to Spanish, never to a blank.
//
// The language is chosen once, before the app renders, in this order:
//   1. `?lang=xx` in the URL (handy for sharing a link in a given language),
//   2. the visitor's own choice, saved in localStorage,
//   3. the browser's preferred languages (navigator.languages),
//   4. the country implied by the time zone (America/New_York → English),
//   5. English.
// Switching language reloads the page, so text computed at import time (the
// catalogue, the insurance products) is rebuilt in the new language too.

import de from "./locales/de.json";
import en from "./locales/en.json";
import fr from "./locales/fr.json";
import pt from "./locales/pt.json";
import zh from "./locales/zh.json";

export const LOCALES = [
  { id: "es", name: "Español", short: "ES", flag: "es" },
  { id: "en", name: "English", short: "EN", flag: "us" },
  { id: "pt", name: "Português", short: "PT", flag: "br" },
  { id: "fr", name: "Français", short: "FR", flag: "fr" },
  { id: "de", name: "Deutsch", short: "DE", flag: "de" },
  { id: "zh", name: "中文", short: "中文", flag: "cn" },
] as const;

export type Locale = (typeof LOCALES)[number]["id"];

const DICTS: Record<Locale, Record<string, string>> = { es: {}, en, pt, fr, de, zh };
const KEY = "fundora.lang";
const isLocale = (x: unknown): x is Locale => typeof x === "string" && x in DICTS;

/** The language of a BCP 47 tag ("pt-BR" → "pt"), if Fundora speaks it. */
export function fromTag(tag: string | undefined | null): Locale | undefined {
  const base = tag?.toLowerCase().split(/[-_]/)[0];
  return isLocale(base) ? base : undefined;
}

// Time zones of the countries whose language we speak, for browsers that only
// report a generic language. Anything else in the Americas is Spanish-speaking
// except the US, Canada and Brazil.
const ZONE_HINTS: [RegExp, Locale][] = [
  [/^America\/(Sao_Paulo|Bahia|Belem|Fortaleza|Recife|Maceio|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Araguaina|Santarem|Noronha)$/, "pt"],
  [/^(Europe\/Lisbon|Atlantic\/(Azores|Madeira)|Africa\/(Luanda|Maputo))$/, "pt"],
  [/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Indiana\/.*|Kentucky\/.*|Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns)$|^Pacific\/Honolulu$/, "en"],
  [/^(Europe\/(London|Dublin)|Australia\/.*|Pacific\/Auckland|Asia\/(Singapore|Kolkata|Calcutta|Manila)|Africa\/(Lagos|Nairobi|Johannesburg|Accra))$/, "en"],
  [/^(Europe\/(Paris|Brussels|Luxembourg|Monaco)|America\/Montreal|Africa\/(Dakar|Abidjan|Casablanca|Tunis|Algiers|Kinshasa))$/, "fr"],
  [/^Europe\/(Berlin|Vienna|Zurich|Busingen)$/, "de"],
  [/^Asia\/(Shanghai|Chongqing|Harbin|Urumqi|Hong_Kong|Macau|Taipei)$/, "zh"],
  [/^(America\/|Europe\/Madrid|Atlantic\/Canary)/, "es"],
];

export function fromTimeZone(zone: string | undefined): Locale | undefined {
  if (!zone) return undefined;
  return ZONE_HINTS.find(([re]) => re.test(zone))?.[1];
}

export type Detection = { locale: Locale; source: "url" | "saved" | "browser" | "region" | "default" };

export function detect(env: { search?: string; saved?: string | null; languages?: readonly string[]; zone?: string }): Detection {
  const url = fromTag(new URLSearchParams(env.search ?? "").get("lang"));
  if (url) return { locale: url, source: "url" };
  if (isLocale(env.saved)) return { locale: env.saved, source: "saved" };
  for (const tag of env.languages ?? []) {
    const l = fromTag(tag);
    if (l) return { locale: l, source: "browser" };
  }
  const zone = fromTimeZone(env.zone);
  if (zone) return { locale: zone, source: "region" };
  return { locale: "en", source: "default" };
}

function boot(): Detection {
  if (typeof window === "undefined") return { locale: "es", source: "default" };
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    /* private mode */
  }
  const found = detect({
    search: window.location.search,
    saved,
    languages: navigator.languages?.length ? navigator.languages : [navigator.language],
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  if (found.source === "url") {
    try {
      localStorage.setItem(KEY, found.locale);
    } catch {
      /* ignore */
    }
  }
  document.documentElement.lang = found.locale === "zh" ? "zh-Hans" : found.locale;
  return found;
}

export const detection = boot();
export const locale: Locale = detection.locale;
let dict = DICTS[locale];

/** Translate Spanish source text, filling "{0}", "{1}"… with `args`. */
export function tt(text: string, ...args: unknown[]): string {
  const s = dict[text] || text;
  return args.length ? s.replace(/\{(\d+)\}/g, (m, i: string) => (Number(i) < args.length ? String(args[Number(i)]) : m)) : s;
}

/** For tests: switch the dictionary without a reload. */
export function setLocaleForTests(l: Locale) {
  dict = DICTS[l];
}

/** The visitor picked a language: remember it and reload in that language. */
export function setLocale(l: Locale) {
  try {
    localStorage.setItem(KEY, l);
    sessionStorage.setItem("fundora.splash", "1");
  } catch {
    /* ignore */
  }
  const url = new URL(window.location.href);
  url.searchParams.delete("lang");
  window.history.replaceState(null, "", url.toString());
  window.location.reload();
}

/** BCP 47 tag for Intl formatters. */
export const intlLocale = { es: "es", en: "en-US", pt: "pt-BR", fr: "fr-FR", de: "de-DE", zh: "zh-CN" }[locale];
