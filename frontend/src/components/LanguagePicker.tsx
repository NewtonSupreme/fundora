import { useEffect, useId, useRef, useState } from "react";

import { detection, locale, LOCALES, setLocale, tt } from "../i18n";
import { Check, ChevronDown, IconGlobe } from "./icons";

/** The language menu in the header: shows the detected language and switches it. */
export function LanguagePicker({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const current = LOCALES.find((l) => l.id === locale)!;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className={`relative ${className}`}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={id}
        aria-label={tt("Idioma: {0}", current.name)}
        className={`flex h-11 items-center gap-1.5 rounded-full bg-white/80 text-[14px] font-semibold text-ink ring-1 ring-black/[0.06] backdrop-blur transition hover:bg-white ${compact ? "px-3" : "px-3.5"}`}
      >
        <IconGlobe size={20} />
        <span>{current.short}</span>
        <ChevronDown size={13} weight="bold" className={`text-slate transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-60 overflow-hidden rounded-2xl bg-white p-1.5 shadow-[0_18px_40px_-18px_rgba(14,19,17,0.45)] ring-1 ring-black/[0.07]">
          <p className="px-3 pb-1.5 pt-2 text-[11.5px] font-bold uppercase tracking-wider text-slate">{tt("Idioma")}</p>
          <ul id={id} aria-label={tt("Idioma")}>
            {LOCALES.map((l) => (
              <li key={l.id}>
                <button
                  onClick={() => (l.id === locale ? setOpen(false) : setLocale(l.id))}
                  lang={l.id}
                  aria-current={l.id === locale}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14.5px] transition hover:bg-fog ${l.id === locale ? "font-bold" : "font-medium"}`}
                >
                  <span className="grid h-7 w-9 place-items-center rounded-md bg-fog text-[11px] font-extrabold tracking-wide text-ink/80">{l.short}</span>
                  <span className="flex-1">{l.name}</span>
                  {l.id === locale && <Check size={16} weight="bold" className="text-deal" />}
                </button>
              </li>
            ))}
          </ul>
          <p className="border-t border-black/[0.06] px-3 pb-2 pt-2 text-[11.5px] leading-snug text-slate">{detectionNote()}</p>
        </div>
      )}
    </div>
  );
}

export function detectionNote() {
  switch (detection.source) {
    case "browser":
      return tt("Detectado por el idioma de tu navegador.");
    case "region":
      return tt("Detectado por tu región.");
    case "url":
      return tt("Elegido por el enlace.");
    case "saved":
      return tt("Elegido por ti.");
    default:
      return tt("Idioma predeterminado.");
  }
}
