import {
  CoffeeDoodle,
  DancingDoodle,
  GroovyDoodle,
  LevitateDoodle,
  LovingDoodle,
  MeditatingDoodle,
  PlantDoodle,
  ReadingSideDoodle,
  SelfieDoodle,
  SittingReadingDoodle,
  SprintingDoodle,
  StrollingDoodle,
  UnboxingDoodle,
} from "react-open-doodles";

import { type Category, isCutout, MERCHANT_BRAND, MERCHANT_NAMES, photo } from "../lib/catalog";
import {
  type AppIcon,
  IconBasket,
  IconCrown,
  IconDiamond,
  IconGrad,
  IconHealth,
  IconHome,
  IconLaptop,
  IconMedal,
  IconPlant,
  IconShirt,
  IconSoccer,
  IconStar,
  IconShield,
  IconTrophy,
} from "./icons";

/**
 * A product picture. Photos are cropped to fill their frame; cut-outs
 * (transparent studio shots) float centred on a soft light stage, the way
 * electronics stores present devices.
 */
export function ProductPhoto({ image, alt = "", className = "", eager = false }: { image: string; alt?: string; className?: string; eager?: boolean }) {
  // The frame is the positioning context for the image, unless the caller already positions it.
  const pos = /(^|\s)(absolute|fixed)(\s|$)/.test(className) ? "" : "relative ";
  if (isCutout(image)) {
    return (
      <div className={`${pos}overflow-hidden bg-[radial-gradient(ellipse_at_50%_42%,#ffffff_0%,#f1f4f2_62%,#e7ece9_100%)] ${className}`}>
        <img
          src={photo(image)}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          width={800}
          height={600}
          className="zoom-img absolute inset-0 h-full w-full object-contain p-[7%] [filter:drop-shadow(0_16px_14px_rgba(14,19,17,0.16))]"
        />
      </div>
    );
  }
  return (
    <div className={`${pos}overflow-hidden bg-fog ${className}`}>
      <img
        src={photo(image)}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        width={720}
        height={540}
        className="zoom-img absolute inset-0 h-full w-full object-cover"
      />
    </div>
  );
}

/** A merchant's typographic logo on its brand colour, as a square tile. */
export function MerchantLogo({ id, size = "md", className = "" }: { id: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const brand = MERCHANT_BRAND[id];
  const box = size === "sm" ? "h-12 w-12 rounded-xl text-[8.5px]" : size === "lg" ? "h-24 w-24 rounded-[1.4rem] text-[14px]" : "h-[72px] w-[72px] rounded-2xl text-[11px]";
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden px-1.5 text-center leading-[1.05] ring-1 ring-black/5 ${box} ${className}`}
      style={{ background: brand?.bg ?? "#eef2f0", color: brand?.fg ?? "#0e1311" }}
      aria-label={MERCHANT_NAMES[id] ?? id}
      role="img"
    >
      <span className={`whitespace-pre-line ${brand?.style ?? "font-display font-bold"}`}>{brand?.logo ?? MERCHANT_NAMES[id] ?? id}</span>
    </span>
  );
}

export const CATEGORY_ICON: Record<Category, AppIcon> = {
  tech: IconLaptop,
  home: IconHome,
  fashion: IconShirt,
  health: IconHealth,
  education: IconGrad,
  sports: IconSoccer,
  daily: IconBasket,
  insurance: IconShield,
};

/** The six Fundora Club levels, each with its emblem and colour. */
export const LEVEL_ICON: AppIcon[] = [IconPlant, IconMedal, IconStar, IconTrophy, IconCrown, IconDiamond];
const LEVEL_TONE = ["duo", "duo-sky", "duo-sun", "duo-sun", "duo-lav", "duo-sky"];

export function LevelBadge({ level, size = 44, className = "", muted = false }: { level: number; size?: number; className?: string; muted?: boolean }) {
  const i = Math.min(Math.max(level, 1), 6) - 1;
  const Icon = LEVEL_ICON[i]!;
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-white ring-1 ring-mist ${muted ? "opacity-45 grayscale" : ""} ${className}`}
      style={{ width: size, height: size }}
    >
      <Icon duo size={Math.round(size * 0.58)} className={LEVEL_TONE[i]} />
    </span>
  );
}

// Hand-drawn illustrations (Open Doodles by Pablo Stanley, CC0), inked in
// near-black with the brand mint as their accent.
const DOODLES = {
  coffee: CoffeeDoodle,
  dancing: DancingDoodle,
  groovy: GroovyDoodle,
  levitate: LevitateDoodle,
  loving: LovingDoodle,
  meditating: MeditatingDoodle,
  plant: PlantDoodle,
  reading: ReadingSideDoodle,
  selfie: SelfieDoodle,
  sitting: SittingReadingDoodle,
  sprinting: SprintingDoodle,
  strolling: StrollingDoodle,
  unboxing: UnboxingDoodle,
} as const;
export type DoodleName = keyof typeof DOODLES;

export function Doodle({ name, className = "", accent = "#1ee38a", ink = "#0e1311" }: { name: DoodleName; className?: string; accent?: string; ink?: string }) {
  const D = DOODLES[name];
  return (
    <div className={`[&>svg]:h-full [&>svg]:w-full ${className}`} aria-hidden>
      <D ink={ink} accent={accent} />
    </div>
  );
}
