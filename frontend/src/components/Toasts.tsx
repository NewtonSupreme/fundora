import { CheckCircle2, ExternalLink, Info, X, XCircle } from "lucide-react";

import { useFundora } from "../lib/store";

export function Toasts() {
  const { toasts, dismiss } = useFundora();
  return (
    <div className="fixed bottom-5 right-5 z-50 flex w-[360px] max-w-[calc(100vw-2.5rem)] flex-col gap-3" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.tone === "success" ? CheckCircle2 : t.tone === "error" ? XCircle : Info;
        const color = t.tone === "success" ? "text-neon" : t.tone === "error" ? "text-red-400" : "text-sky-300";
        return (
          <div key={t.id} className="rise flex gap-3 rounded-2xl border border-line bg-ink-2 p-4 text-white shadow-2xl">
            <Icon size={20} className={`mt-0.5 shrink-0 ${color}`} />
            <div className="min-w-0 flex-1">
              <p className="font-bold">{t.title}</p>
              {t.body && <p className="mt-0.5 break-words text-sm text-white/70">{t.body}</p>}
              {t.href && (
                <a href={t.href} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-neon hover:underline">
                  Ver en Cardanoscan <ExternalLink size={13} />
                </a>
              )}
            </div>
            <button aria-label="Cerrar" onClick={() => dismiss(t.id)} className="self-start text-white/50 hover:text-white">
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
