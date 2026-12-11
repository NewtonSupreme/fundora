import { CheckCircle2, ExternalLink, Info, X, XCircle } from "./icons";

import { useFundora } from "../lib/store";
import { tt } from "../i18n";

export function Toasts() {
  const { toasts, dismiss } = useFundora();
  return (
    <div className="fixed inset-x-3 bottom-[100px] z-50 flex flex-col gap-3 sm:inset-x-auto sm:right-5 sm:w-[380px] lg:bottom-5" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.tone === "success" ? CheckCircle2 : t.tone === "error" ? XCircle : Info;
        const color = t.tone === "success" ? "text-neon" : t.tone === "error" ? "text-red-400" : "text-sky-300";
        return (
          <div key={t.id} className="sheet on-dark flex gap-3 rounded-[1.25rem] bg-ink p-4 text-white shadow-[0_18px_40px_-12px_rgba(14,19,17,0.55)]">
            <Icon size={22} weight="fill" className={`mt-0.5 ${color}`} />
            <div className="min-w-0 flex-1">
              <p className="font-bold">{t.title}</p>
              {t.body && <p className="mt-0.5 break-words text-sm text-white/70">{t.body}</p>}
              {t.href && (
                <a href={t.href} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-neon hover:underline">{tt("Ver en Cardanoscan")}{" "}<ExternalLink size={13} />
                </a>
              )}
            </div>
            <button aria-label={tt("Cerrar")} onClick={() => dismiss(t.id)} className="-mr-1 -mt-1 grid h-9 w-9 place-items-center self-start rounded-full text-white/60 hover:bg-white/10 hover:text-white">
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
