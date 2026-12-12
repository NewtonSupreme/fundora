import kycEn from "../../../docs/legal/kyc.en.md?raw";
import kycEs from "../../../docs/legal/kyc.es.md?raw";
import privacyEn from "../../../docs/legal/privacy.en.md?raw";
import privacyEs from "../../../docs/legal/privacy.es.md?raw";
import securityEn from "../../../docs/legal/security.en.md?raw";
import securityEs from "../../../docs/legal/security.es.md?raw";
import termsEn from "../../../docs/legal/terms.en.md?raw";
import termsEs from "../../../docs/legal/terms.es.md?raw";

import type { Nav } from "../App";
import { type AppIcon, BadgeCheck, ExternalLink, FileSignature, Lock, ShieldCheck } from "../components/icons";
import { Notice, PageHeader, Panel } from "../components/ui";
import { locale, tt } from "../i18n";
import { headings, Markdown } from "../lib/markdown";

export type LegalSection = "terminos" | "privacidad" | "seguridad" | "kyc";

type Doc = { id: LegalSection; file: string; icon: AppIcon; title: string; hint: string; es: string; en: string };

export const LEGAL_DOCS: Doc[] = [
  { id: "terminos", file: "terms", icon: FileSignature, title: tt("Términos de uso"), hint: tt("Cuotas, mora, recompensas y tus derechos."), es: termsEs, en: termsEn },
  { id: "privacidad", file: "privacy", icon: Lock, title: tt("Privacidad"), hint: tt("Ningún dato personal va a la blockchain."), es: privacyEs, en: privacyEn },
  { id: "seguridad", file: "security", icon: ShieldCheck, title: tt("Seguridad"), hint: tt("Contratos, límites del administrador y reportes."), es: securityEs, en: securityEn },
  { id: "kyc", file: "kyc", icon: BadgeCheck, title: tt("Registro y KYC"), hint: tt("Niveles de verificación y prevención de fraude."), es: kycEs, en: kycEn },
];

const docLang = locale === "es" ? "es" : "en";

export function LegalPage({ nav, query }: { nav: Nav; query: string }) {
  const doc = LEGAL_DOCS.find((d) => d.id === query) ?? LEGAL_DOCS[0]!;
  const source = doc[docLang];
  const toc = headings(source);
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <>
      <PageHeader doodle="reading" title={tt("Centro de confianza")} subtitle={tt("Cómo protegemos tu dinero y tus datos: términos, privacidad, seguridad y verificación de identidad.")} />
      <Panel>
        <nav aria-label={tt("Documentos")} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {LEGAL_DOCS.map((d) => {
            const on = d.id === doc.id;
            const Icon = d.icon;
            return (
              <button
                key={d.id}
                onClick={() => nav.go("legal", d.id)}
                aria-current={on ? "page" : undefined}
                className={`rounded-[1.2rem] border p-4 text-left transition ${on ? "border-ink bg-ink text-white" : "card-hover border-mist bg-white"}`}
              >
                <Icon size={22} className={on ? "text-neon" : "text-ink"} />
                <p className="mt-2.5 font-bold leading-tight">{d.title}</p>
                <p className={`mt-1 hidden text-[13px] leading-snug sm:block ${on ? "text-white/70" : "text-slate"}`}>{d.hint}</p>
              </button>
            );
          })}
        </nav>

        {locale !== "es" && locale !== "en" && (
          <div className="mt-4">
            <Notice title={tt("Este documento está disponible en inglés y español.")}>{tt("Te mostramos la versión en inglés.")}</Notice>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[240px_1fr]">
          <aside className="hidden lg:block">
            <div className="sticky top-4">
              <p className="mb-2 text-[12px] font-extrabold uppercase tracking-wider text-slate">{tt("En esta página")}</p>
              <ul className="space-y-1 border-l border-mist">
                {toc.map((h) => (
                  <li key={h.id}>
                    <button onClick={() => jump(h.id)} className="-ml-px block border-l-2 border-transparent py-1 pl-3 text-left text-[13.5px] text-slate hover:border-ink hover:text-ink">
                      {h.text}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
          <article className="card min-w-0 p-6 md:p-9" lang={docLang}>
            <Markdown source={source} />
            <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-mist pt-5">
              {doc.id === "kyc" && (
                <button onClick={() => nav.go("verificacion")} className="btn-neon inline-flex items-center gap-2 px-5 py-2.5 text-sm">
                  <BadgeCheck size={17} />{" "}{tt("Verificar mi identidad")}</button>
              )}
              <a
                href={`https://github.com/NewtonSupreme/fundora/blob/master/docs/legal/${doc.file}.${docLang}.md`}
                target="_blank"
                rel="noreferrer"
                className="btn-ghost inline-flex items-center gap-2 px-4 py-2.5 text-sm"
              >
                <ExternalLink size={15} />{" "}{tt("Ver en GitHub")}</a>
            </div>
          </article>
        </div>
      </Panel>
    </>
  );
}
