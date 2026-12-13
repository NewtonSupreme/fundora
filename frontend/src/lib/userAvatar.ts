import { useSyncExternalStore } from "react";

/**
 * The visitor's own profile picture and display name, kept in this browser.
 * Every <Avatar> and every greeting reads from here, so a change in the
 * avatar picker shows up everywhere at once, without reloading.
 */

export type AvatarMode = "dicebear" | "upload" | "initials";

export type UserAvatar = {
  mode: AvatarMode;
  style?: string;
  seed?: string;
  dataUrl?: string;
};

export const AVATAR_KEY = "fundora_user_avatar";
export const NAME_KEY = "fundora_user_display_name";
const EVENT = "fundora:user-avatar";

/** Pastel circles behind the illustrated avatars, as in the picker grid. */
export const AVATAR_BACKGROUNDS = ["d1fae5", "e0f2fe", "fef3c7", "ede9fe", "fce7f3", "ffedd5"] as const;

/** The illustrated avatar shown before the visitor picks one (replaces the old demo photo). */
export const DEFAULT_AVATAR: UserAvatar = { mode: "dicebear", style: "notionists", seed: "notionists-1" };

export type AvatarStyle = { id: string; label: string; credit: string };

/** DiceBear 9.x styles offered by the picker, with the artist credit of each. */
export const AVATAR_STYLES: AvatarStyle[] = [
  { id: "avataaars", label: "Caricatura", credit: "Pablo Stanley" },
  { id: "lorelei", label: "Ilustrado", credit: "Lisa Wischofsky" },
  { id: "notionists", label: "Boceto", credit: "Zoish" },
  { id: "open-peeps", label: "Dibujado a mano", credit: "Pablo Stanley" },
  { id: "adventurer", label: "Aventurero", credit: "Lisa Wischofsky" },
  { id: "big-smile", label: "Gran sonrisa", credit: "Ashley Seo" },
  { id: "micah", label: "Plano", credit: "Micah Lanier" },
  { id: "personas", label: "Personas", credit: "Draftbit" },
  { id: "croodles", label: "Toon", credit: "vijay verma" },
  { id: "dylan", label: "Dylan", credit: "Natalia Spika" },
  { id: "pixel-art", label: "Pixel art", credit: "DiceBear" },
  { id: "bottts", label: "Robots", credit: "Pablo Stanley" },
  { id: "glass", label: "Cristal", credit: "DiceBear" },
];

export const GRID_SIZE = 18;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function avatarBackground(seed: string): string {
  return AVATAR_BACKGROUNDS[hash(seed) % AVATAR_BACKGROUNDS.length]!;
}

export function dicebearUrl(style: string, seed: string): string {
  return `https://api.dicebear.com/9.x/${encodeURIComponent(style)}/svg?seed=${encodeURIComponent(seed)}&backgroundColor=${avatarBackground(seed)}&radius=50`;
}

/** The 18 seeds of one style for a shuffle round; round 0 is the first batch. */
export function gridSeeds(style: string, round: number): string[] {
  return Array.from({ length: GRID_SIZE }, (_, i) => (round === 0 ? `${style}-${i + 1}` : `${style}-r${round}-${i + 1}`));
}

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "F";
  const first = [...words[0]!][0] ?? "";
  const last = words.length > 1 ? [...words[words.length - 1]!][0] ?? "" : [...words[0]!][1] ?? "";
  return (first + last).toUpperCase();
}

const MODES: AvatarMode[] = ["dicebear", "upload", "initials"];

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function parseAvatar(raw: string | null): UserAvatar {
  if (!raw) return DEFAULT_AVATAR;
  try {
    const v = JSON.parse(raw) as Partial<UserAvatar>;
    if (!v || typeof v !== "object" || !MODES.includes(v.mode as AvatarMode)) return DEFAULT_AVATAR;
    if (v.mode === "upload" && (typeof v.dataUrl !== "string" || !v.dataUrl.startsWith("data:image/"))) return DEFAULT_AVATAR;
    if (v.mode === "dicebear" && (typeof v.style !== "string" || typeof v.seed !== "string")) return DEFAULT_AVATAR;
    return { mode: v.mode as AvatarMode, style: v.style, seed: v.seed, dataUrl: v.dataUrl };
  } catch {
    return DEFAULT_AVATAR;
  }
}

type Snapshot = { avatar: UserAvatar; displayName: string };
let cached: Snapshot | null = null;
let cachedRaw = "";

function read(): Snapshot {
  const s = storage();
  const raw = s?.getItem(AVATAR_KEY) ?? null;
  const name = s?.getItem(NAME_KEY) ?? "";
  const key = `${raw ?? ""}\u0000${name}`;
  if (!cached || key !== cachedRaw) {
    cached = { avatar: parseAvatar(raw), displayName: name };
    cachedRaw = key;
  }
  return cached;
}

const SERVER: Snapshot = { avatar: DEFAULT_AVATAR, displayName: "" };

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function emit() {
  window.dispatchEvent(new Event(EVENT));
}

export function useUserAvatar(): Snapshot {
  return useSyncExternalStore(subscribe, read, () => SERVER);
}

export function setUserAvatar(next: UserAvatar) {
  try {
    storage()?.setItem(AVATAR_KEY, JSON.stringify(next));
  } catch {
    /* quota or private mode: keep the previous picture */
    return false;
  }
  emit();
  return true;
}

export function setDisplayName(name: string) {
  const s = storage();
  try {
    if (name.trim()) s?.setItem(NAME_KEY, name.slice(0, 40));
    else s?.removeItem(NAME_KEY);
  } catch {
    /* ignore */
  }
  emit();
}

/** Shrink an uploaded picture to a 256 px square JPEG so it fits in localStorage. */
export function fileToAvatarDataUrl(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("canvas"));
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
      resolve(canvas.toDataURL("image/jpeg", 0.88));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    img.src = url;
  });
}
