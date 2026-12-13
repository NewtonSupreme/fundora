import { useRef, useState } from "react";

import { tt } from "../i18n";
import { useFundora } from "../lib/store";
import {
  AVATAR_STYLES,
  DEFAULT_AVATAR,
  dicebearUrl,
  fileToAvatarDataUrl,
  gridSeeds,
  initialsOf,
  setDisplayName,
  setUserAvatar,
  useUserAvatar,
} from "../lib/userAvatar";
import { Avatar } from "./Avatar";

const Check = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

const Upload = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5" />
    <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
  </svg>
);

const Shuffle = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M20 11a8 8 0 1 0-2.3 6.3" />
    <path d="M20 4v7h-7" />
  </svg>
);

/** Configuración: the profile header (photo, name, upload, initials) and the "Elige un avatar" grid. */
export function AvatarPicker() {
  const { wallet, demo } = useFundora();
  const { avatar, displayName } = useUserAvatar();
  const fallbackName = wallet ? (demo ? "Carlos" : wallet.name) : "";
  const shownName = displayName || fallbackName;
  const activeStyle = avatar.mode === "dicebear" ? avatar.style! : DEFAULT_AVATAR.style!;
  const [style, setStyle] = useState(() => (AVATAR_STYLES.some((s) => s.id === activeStyle) ? activeStyle : DEFAULT_AVATAR.style!));
  const [round, setRound] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const info = AVATAR_STYLES.find((s) => s.id === style) ?? AVATAR_STYLES[0]!;
  const seeds = gridSeeds(style, round);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) return setError(tt("Elige un archivo de imagen."));
    try {
      const dataUrl = await fileToAvatarDataUrl(file);
      if (!setUserAvatar({ mode: "upload", dataUrl })) setError(tt("No se pudo guardar la foto en este navegador."));
    } catch {
      setError(tt("No se pudo leer la imagen."));
    }
  };

  return (
    <div className="mb-5 flex flex-col gap-5">
      {/* Profile header */}
      <section className="card p-5 md:p-6" aria-labelledby="avatar-profile-title">
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
          <div className="relative shrink-0">
            <div className="rounded-full bg-[linear-gradient(135deg,#1ee38a,#0b7a47)] p-[3px] shadow-[0_10px_30px_-12px_rgba(11,122,71,0.55)]">
              <div className="rounded-full bg-white p-[3px]">
                <Avatar seed={null} size={104} />
              </div>
            </div>
          </div>
          <div className="flex w-full min-w-0 flex-1 flex-col gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-moss">{tt("Perfil")}</p>
              <h2 id="avatar-profile-title" className="font-display text-[22px] font-bold leading-tight">
                {shownName || tt("Tu foto de perfil")}
              </h2>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-slate">{tt("Nombre")}</span>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={fallbackName || tt("Tu nombre")}
                maxLength={40}
                autoComplete="nickname"
                className="h-11 w-full rounded-xl bg-fog px-4 text-[15px] text-ink outline-none ring-1 ring-black/[0.06] transition placeholder:text-slate/70 focus:bg-white focus:ring-2 focus:ring-neon"
              />
            </label>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" onClick={() => fileRef.current?.click()} className="btn-neon inline-flex h-10 items-center gap-2 px-4 text-[14px]">
                <Upload /> {tt("Subir foto")}
              </button>
              <button
                type="button"
                onClick={() => setUserAvatar({ mode: "initials" })}
                aria-pressed={avatar.mode === "initials"}
                className={`btn-ghost inline-flex h-10 items-center gap-2 px-4 text-[14px] ${avatar.mode === "initials" ? "!ring-2 !ring-neon" : ""}`}
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[linear-gradient(135deg,#1ee38a,#0b7a47)] text-[10px] font-bold text-white">
                  {initialsOf(shownName || "Fundora")}
                </span>
                {tt("Usar iniciales")}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void onFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
            {error && <p className="text-[13px] font-semibold text-red-600">{error}</p>}
            <p className="text-[12.5px] text-slate">{tt("Tu foto y tu nombre se guardan solo en este navegador y se ven en toda la app.")}</p>
          </div>
        </div>
      </section>

      {/* Avatar grid */}
      <section className="card p-5 md:p-6" aria-labelledby="avatar-grid-title">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="avatar-grid-title" className="font-display text-[22px] font-bold leading-tight">
              {tt("Elige un avatar")}
            </h2>
            <p className="mt-1 text-[13px] text-slate">
              {tt("Estilo {0} de {1}", tt(info.label), info.credit)} · {tt("Libre para uso personal y comercial")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRound((r) => r + 1)}
            className="btn-ghost inline-flex h-10 shrink-0 items-center gap-2 px-4 text-[14px]"
            aria-label={tt("Mostrar otros avatares")}
          >
            <Shuffle /> {tt("Más")}
          </button>
        </div>

        <div className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]" role="radiogroup" aria-label={tt("Estilo de avatar")}>
          {AVATAR_STYLES.map((s) => {
            const on = s.id === style;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setStyle(s.id)}
                className={`h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-[13.5px] font-semibold transition ${
                  on ? "bg-ink text-white shadow-sm" : "bg-fog text-ink ring-1 ring-black/[0.05] hover:bg-mint"
                }`}
              >
                {tt(s.label)}
              </button>
            );
          })}
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 md:gap-4">
          {seeds.map((seed, i) => {
            const selected = avatar.mode === "dicebear" && avatar.style === style && avatar.seed === seed;
            return (
              <button
                key={seed}
                type="button"
                onClick={() => setUserAvatar({ mode: "dicebear", style, seed })}
                aria-pressed={selected}
                aria-label={tt("Avatar {0} de {1}", i + 1, tt(info.label))}
                className={`group relative aspect-square w-full rounded-full transition duration-200 hover:scale-[1.06] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-neon/40 ${
                  selected ? "ring-[3px] ring-neon ring-offset-2 ring-offset-white" : "ring-1 ring-black/[0.04] hover:ring-2 hover:ring-neon/50"
                }`}
              >
                <img
                  src={dicebearUrl(style, seed)}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  className="h-full w-full rounded-full bg-fog object-cover"
                />
                {selected && (
                  <span className="absolute -bottom-0.5 -right-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-neon text-ink ring-2 ring-white">
                    <Check size={13} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-[12px] text-slate">{tt("Avatares ilustrados generados con DiceBear.")}</p>
      </section>
    </div>
  );
}
