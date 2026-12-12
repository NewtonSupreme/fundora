import { LEVELS } from "fundora-off-chain";
import QRCode from "qrcode";
import { type ChangeEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { Nav } from "../App";
import { Doodle } from "../components/Art";
import { AlertTriangle, ArrowLeft, BadgeCheck, Check, CheckCircle2, Clock3, ExternalLink, IconChip, IconFace, IconHidden, IconIdCard, IconPhone, IconScan, IconUser, Info, Loader2, Lock, RotateCcw, ShieldCheck, X as XIcon, XCircle } from "../components/icons";
import { DocCapture, type DocShot } from "../components/kyc/DocCapture";
import { FaceCapture, type FaceResult } from "../components/kyc/FaceCapture";
import { ConnectPrompt, PageHeader, Panel } from "../components/ui";
import { locale, tt } from "../i18n";
import { date, shortHash } from "../lib/format";
import {
  type DocType,
  isAdult,
  type KycTier,
  maskPhone,
  otpCode,
  TIER_MAX_LINE,
  TIER_MAX_LEVEL,
  requiredTier,
  validDocument,
  validEmail,
  validName,
  validPhone,
} from "../lib/kyc";
import {
  type KycCheck,
  type KycMethod,
  type KycOptions,
  type KycResult,
  kycConfig,
  loadPending,
  type Pending,
  readDiditMessage,
  savePending,
  sessionResult,
  startSession,
  takeReturnedSession,
  waitForResult,
} from "../lib/didit";
import type { KycRecord } from "../lib/kyc";
import { useFundora } from "../lib/store";
import { useKyc } from "../lib/useKyc";
import { isPhone, startZkPassport, type ZkPhase } from "../lib/zkpassport";

type Step = "intro" | "datos" | "codigo" | "listas" | "tipo" | "frente" | "reverso" | "selfie" | "revision" | "antes" | "zk" | "didit" | "listo";

/** Screens that show the camera full-bleed, under a light-on-dark header. */
const CAMERA: Step[] = ["frente", "reverso", "selfie"];
/** Screens with a QR code or a provider's panel, which need more width on a computer. */
const WIDE: Step[] = ["antes", "zk", "didit"];

const TIERS: { tier: KycTier; name: string; checks: string; unlocks: string }[] = [
  { tier: 0, name: tt("Wallet"), checks: tt("Solo una wallet conectada"), unlocks: tt("Explorar, simular y modo demo") },
  { tier: 1, name: tt("Básica"), checks: tt("Tu identidad, tu mayoría de edad y la revisión de listas de sanciones"), unlocks: tt("Niveles 1 a 3, línea de hasta {0}", `$${TIER_MAX_LINE[1]}`) },
  { tier: 2, name: tt("Completa"), checks: tt("Además, que tu rostro coincide con tu documento"), unlocks: tt("Niveles 4 a 6, hasta {0}, seguros y depósitos grandes", `$${TIER_MAX_LINE[2].toLocaleString("en-US")}`) },
];

const SCREENING = [tt("Sanciones ONU"), tt("Lista OFAC"), tt("Listas locales"), tt("Personas expuestas políticamente (PEP)")];

export function KycPage({ nav }: { nav: Nav }) {
  const { keyHash, profile, notify } = useFundora();
  const kyc = useKyc();
  const [target, setTarget] = useState<KycTier | null>(null);
  const level = profile?.profile.level ?? 1;
  const need = requiredTier(level);
  const options = useKycOptions();
  const [pending, setPending] = useState<Pending | null>(() => loadPending(keyHash));

  // A session finished in another tab or on a phone comes back as ?verificationSessionId=…
  useEffect(() => {
    if (!keyHash) return setPending(null);
    const back = takeReturnedSession();
    if (back) savePending(keyHash, { sessionId: back, tier: 2, startedAt: Date.now() });
    setPending(loadPending(keyHash));
  }, [keyHash]);

  const verified = (r: KycRecord) => {
    kyc.adopt(r);
    if (keyHash) savePending(keyHash, null);
    setPending(null);
    notify({ tone: "success", title: tt("Identidad verificada"), body: tt("Nivel {0} · vigente hasta el {1}", r.tier, date(r.expires)) });
  };

  return (
    <>
      <PageHeader title={tt("Verificación de identidad")} subtitle={tt("Verifícate una vez y desbloquea más crédito. Tus documentos nunca llegan a la blockchain.")} />
      <Panel>
        {!keyHash ? (
          <ConnectPrompt onConnect={nav.openWallet} title={tt("Conecta tu wallet para verificarte")} body={tt("Tu verificación queda ligada a tu wallet, no a una contraseña.")} />
        ) : (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_360px]">
            <div className="min-w-0 space-y-5">
              <section aria-label={tt("Niveles de verificación")} className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {TIERS.map((t) => {
                  const mine = kyc.tier === t.tier;
                  const done = kyc.tier >= t.tier;
                  return (
                    <div key={t.tier} className={`relative rounded-[1.3rem] border p-5 ${mine ? "border-ink bg-ink text-white" : "border-mist bg-white"}`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-[12px] font-extrabold uppercase tracking-wider ${mine ? "text-neon" : "text-slate"}`}>{tt("Nivel {0}", t.tier)}</span>
                        {done && <CheckCircle2 size={18} className={mine ? "text-neon" : "text-moss"} />}
                      </div>
                      <p className="mt-1 font-display text-xl font-bold">{t.name}</p>
                      <p className={`mt-2 text-[13px] leading-snug ${mine ? "text-white/75" : "text-slate"}`}>{t.checks}</p>
                      <p className={`mt-3 border-t pt-3 text-[13px] font-semibold leading-snug ${mine ? "border-white/15" : "border-mist"}`}>{t.unlocks}</p>
                      {t.tier > kyc.tier && target === null && (t.tier === kyc.tier + 1 || t.tier === 2) && (
                        <button onClick={() => setTarget(t.tier)} className="btn-neon mt-4 w-full px-4 py-2.5 text-sm">
                          {t.tier === 1 ? tt("Verificar ahora") : tt("Subir a nivel {0}", t.tier)}
                        </button>
                      )}
                    </div>
                  );
                })}
              </section>

              {kyc.tier < need && target === null && (
                <div className="flex items-start gap-3 rounded-2xl bg-sky-soft p-4 text-[14px] text-sky-ink">
                  <Info size={18} className="mt-0.5 shrink-0" />
                  <p>{tt("Tu nivel Fundora {0} · {1} necesita verificación de nivel {2}.", level, LEVELS[level - 1]?.name ?? "", need)}</p>
                </div>
              )}

              {pending && target === null && options?.didit && (
                <PendingCard
                  pending={pending}
                  owner={keyHash}
                  onVerified={verified}
                  onClear={() => (savePending(keyHash, null), setPending(null))}
                />
              )}

              {target !== null && !options ? (
                <p className="flex items-center gap-2 py-6 font-semibold text-slate" aria-live="polite">
                  <Loader2 size={18} className="animate-spin" />{" "}{tt("Preparando tu verificación…")}
                </p>
              ) : target !== null && options ? (
                <Flow
                  options={options}
                  owner={keyHash}
                  onVerified={verified}
                  onPending={(p) => (savePending(keyHash, p), setPending(p))}
                  from={kyc.tier}
                  target={target}
                  onCancel={() => setTarget(null)}
                  onDone={async () => {
                    const r = await kyc.complete(target);
                    if (r) notify({ tone: "success", title: tt("Identidad verificada"), body: tt("Nivel {0} · vigente hasta el {1}", target, date(r.expires)) });
                    return r;
                  }}
                  onFinish={() => setTarget(null)}
                />
              ) : kyc.record && kyc.tier > 0 ? (
                <div className="card flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-mint">
                    <BadgeCheck size={30} className="text-moss" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg font-bold">{tt("Verificado · nivel {0}", kyc.tier)}</p>
                    <p className="text-[14px] text-slate">{tt("Vigente hasta el {0}.", date(kyc.record.expires))}</p>
                    <p className="mt-1 truncate font-mono text-[12.5px] text-slate" title={kyc.record.attestation}>
                      {tt("Atestación")}: {shortHash(kyc.record.attestation, 14, 10)}
                    </p>
                  </div>
                  <button onClick={kyc.reset} className="btn-ghost px-4 py-2 text-sm">{tt("Borrar verificación")}</button>
                </div>
              ) : null}
            </div>

            <aside className="space-y-5">
              <div className="card-dark on-dark p-6">
                <Lock size={22} className="text-neon" />
                <p className="mt-3 font-display text-lg font-bold">{tt("Qué recibe Fundora")}</p>
                <ul className="mt-3 space-y-2 text-[14px] text-white/80">
                  {[tt("Tu nivel de verificación"), tt("La fecha de vencimiento"), tt("Un hash anónimo (atestación)")].map((s) => (
                    <li key={s} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-neon" />{s}</li>
                  ))}
                </ul>
                <p className="mt-4 border-t border-white/10 pt-4 text-[13px] leading-relaxed text-white/65">
                  {options?.zkpassport
                    ? tt("Con zkPassport tus datos no salen de tu teléfono. Con otros métodos los guarda solo el proveedor KYC autorizado. Nada de eso va a la blockchain.")
                    : tt("Tus documentos, tu selfie y tus datos los guarda solo el proveedor KYC autorizado. Nada de eso va a la blockchain.")}
                </p>
              </div>
              <div className="card p-5">
                {options?.zkpassport ? (
                  <>
                    <p className="flex items-center gap-2 font-bold"><IconChip duo size={18} className="duo" />{" "}{tt("Verificación con zkPassport")}</p>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate">
                      {tt("Tu teléfono lee el chip de tu pasaporte o cédula y genera pruebas de conocimiento cero. Fundora comprueba las pruebas y nunca ve tu nombre, tu número ni tu foto. Es gratis.")}
                    </p>
                  </>
                ) : options?.didit ? (
                  <>
                    <p className="flex items-center gap-2 font-bold"><ShieldCheck size={18} />{" "}{tt("Verificación con Didit")}</p>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate">
                      {tt("Didit, nuestro proveedor de verificación, revisa tu documento, tu rostro y las listas de sanciones. Fundora recibe solo el resultado: aprobado o no, y la atestación.")}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="flex items-center gap-2 font-bold"><ShieldCheck size={18} />{" "}{tt("Prototipo")}</p>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate">
                      {tt("Aquí la verificación es simulada: las imágenes que elijas se quedan en la memoria de tu navegador y se descartan al salir. En mainnet, abrir un perfil exigirá la atestación del proveedor.")}
                    </p>
                  </>
                )}
                <button onClick={() => nav.go("legal", "kyc")} className="link mt-3 text-[14px] font-semibold">{tt("Leer la política de KYC")}</button>
              </div>
              <Doodle name="selfie" className="mx-auto hidden h-44 w-44 xl:block" />
            </aside>
          </div>
        )}
      </Panel>
    </>
  );
}

type FlowProps = {
  options: KycOptions;
  owner: string;
  from: KycTier;
  target: KycTier;
  onCancel: () => void;
  onDone: () => Promise<unknown>;
  onVerified: (r: KycRecord) => void;
  onPending: (p: Pending | null) => void;
  onFinish: () => void;
};

function Flow({ options, owner, from, target, onCancel, onDone, onVerified, onPending, onFinish }: FlowProps) {
  const methods: KycMethod[] = [...(options.zkpassport ? (["zkpassport"] as const) : []), ...(options.didit ? (["didit"] as const) : []), "demo"];
  // Fixed when the flow starts (finishing it raises the current tier, which must not change them), and when a method is chosen.
  const [simulated] = useState<Step[]>(() => [
    ...(from < 1 ? (["datos", "codigo", "listas"] as Step[]) : []),
    ...(target >= 2 ? (["tipo", "frente", "reverso", "selfie", "revision"] as Step[]) : []),
    "listo",
  ]);
  const [steps, setSteps] = useState<Step[]>(() => (methods.length > 1 ? ["antes", methods[0] === "zkpassport" ? "zk" : "didit", "listo"] : ["intro", ...simulated]));
  const choose = (m: KycMethod) => {
    setSteps(m === "zkpassport" ? ["antes", "zk", "listo"] : m === "didit" ? ["antes", "didit", "listo"] : ["antes", ...simulated]);
    setI(1);
  };
  const [granted, setGranted] = useState<KycTier>(target);
  const [i, setI] = useState(0);
  const step = steps[i]!;
  const [docType, setDocType] = useState<DocType>("cedula");
  const [docNumber, setDocNumber] = useState("");
  const [front, setFront] = useState<DocShot | null>(null);
  const [back, setBack] = useState<DocShot | null>(null);
  const [face, setFace] = useState<FaceResult | null>(null);
  // The passport has no back to photograph.
  const skip = (s: Step | undefined) => s === "reverso" && docType === "pasaporte";
  const next = () =>
    setI((n) => {
      let k = Math.min(n + 1, steps.length - 1);
      if (skip(steps[k])) k = Math.min(k + 1, steps.length - 1);
      return k;
    });
  const prev = () =>
    setI((n) => {
      let k = Math.max(0, n - 1);
      if (skip(steps[k])) k = Math.max(0, k - 1);
      return k;
    });
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);
  // The face model is a few MB: start fetching it while the documents are being photographed.
  useEffect(() => {
    if (step === "tipo" || step === "frente") void import("../components/kyc/faceModel").then((m) => m.preloadFaceModel());
  }, [step]);

  const finishWith = async () => {
    setSaving(true);
    await onDone();
    setSaving(false);
    next();
  };
  const isLastCheck = (s: Step) => steps[steps.indexOf(s) + 1] === "listo";
  const camera = CAMERA.includes(step);
  const locked = step === "listo" || saving;
  const shown = steps.filter((s) => !skip(s));
  const progress = Math.max(0.04, shown.indexOf(step) / Math.max(1, shown.length - 1));

  return createPortal(
    <div className="fixed inset-0 z-[60] flex bg-white md:items-center md:justify-center md:bg-ink/60 md:p-6 md:backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={tt("Verificación de identidad")}>
      <div className={`kyc-sheet relative flex h-[100dvh] w-full flex-col overflow-hidden ${camera ? "bg-black" : "bg-white"} md:h-[min(860px,94dvh)] md:rounded-[2rem] md:shadow-2xl ${WIDE.includes(step) ? "md:max-w-3xl" : "md:max-w-[440px]"}`}>
        {/* Header: back, progress, close. Over the picture on camera screens. */}
        <div className={`${camera ? "absolute inset-x-0 top-0 z-10 text-white" : "relative text-ink"} flex items-center gap-3 px-3 pb-2 pt-[max(env(safe-area-inset-top),12px)]`}>
          <button
            onClick={() => (i === 0 ? onCancel() : prev())}
            disabled={locked}
            aria-label={tt("Atrás")}
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition disabled:invisible ${camera ? "bg-black/30 backdrop-blur hover:bg-black/45" : "hover:bg-fog"}`}
          >
            <ArrowLeft size={20} />
          </button>
          <div className={`h-1.5 flex-1 overflow-hidden rounded-full ${camera ? "bg-white/20" : "bg-fog"}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <span className="block h-full rounded-full bg-neon transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
          </div>
          <button
            onClick={step === "listo" ? onFinish : onCancel}
            aria-label={tt("Cerrar")}
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition ${camera ? "bg-black/30 backdrop-blur hover:bg-black/45" : "hover:bg-fog"}`}
          >
            <XIcon size={19} />
          </button>
        </div>

        <div key={step} className={`kyc-step min-h-0 flex-1 ${camera ? "" : "scroll-thin overflow-y-auto px-6 pb-[max(env(safe-area-inset-bottom),20px)] pt-3"}`}>
          {step === "intro" && <IntroStep tier={target >= 2 ? 2 : 1} withData={from < 1} onStart={next} />}
          {step === "datos" && <DataStep onCancel={onCancel} onNext={(p) => (setPhone(p), next())} />}
          {step === "codigo" && <CodeStep phone={phone} onNext={next} />}
          {step === "listas" && <ScreeningStep busy={saving} onNext={() => (isLastCheck("listas") ? void finishWith() : next())} />}
          {step === "tipo" && <DocTypeStep type={docType} number={docNumber} onType={setDocType} onNumber={setDocNumber} onNext={next} />}
          {step === "frente" && <DocCapture type={docType} side="front" onDone={(d) => (setFront(d), next())} />}
          {step === "reverso" && <DocCapture type={docType} side="back" onDone={(d) => (setBack(d), next())} />}
          {step === "selfie" && <FaceCapture onDone={(f) => (setFace(f), next())} />}
          {step === "revision" && <ReviewStep docType={docType} front={front} back={back} face={face} busy={saving} onFinish={() => void finishWith()} />}
          {step === "antes" && <BeforeStep methods={methods} tier={target >= 2 ? 2 : 1} onCancel={onCancel} onChoose={choose} />}
          {step === "zk" && (
            <ZkStep owner={owner} tier={target >= 2 ? 2 : 1} devMode={options.zkDevMode} onCancel={onCancel} onVerified={(r) => (onVerified(r), setGranted(r.tier), next())} />
          )}
          {step === "didit" && (
            <DiditStep
              owner={owner}
              tier={target >= 2 ? 2 : 1}
              onCancel={onCancel}
              onFallback={() => choose("demo")}
              onPending={onPending}
              onVerified={(r) => (onVerified(r), setGranted(r.tier), next())}
            />
          )}
          {step === "listo" && <DoneStep tier={granted} onFinish={onFinish} />}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** What the verification asks for, before the camera opens. */
function IntroStep({ tier, withData, onStart }: { tier: 1 | 2; withData: boolean; onStart: () => void }) {
  const rows = [
    ...(withData ? [{ icon: <IconPhone duo size={22} className="duo" />, title: tt("Tus datos y tu teléfono"), body: tt("Nombre, fecha de nacimiento y un código por SMS.") }] : []),
    ...(tier >= 2
      ? [
          { icon: <IconIdCard duo size={22} className="duo" />, title: tt("Tu cédula o pasaporte"), body: tt("Fotos del frente y del reverso, con la cámara.") },
          { icon: <IconFace duo size={22} className="duo" />, title: tt("Una selfie en video"), body: tt("Parpadeas y giras la cabeza: así sabemos que eres tú.") },
        ]
      : [{ icon: <ShieldCheck size={22} />, title: tt("Revisión de listas"), body: tt("Sanciones y personas expuestas políticamente.") }]),
  ];
  return (
    <div className="flex min-h-full flex-col">
      <div className="kyc-hero relative mx-auto mt-2 grid h-[190px] w-full max-w-[320px] place-items-center">
        <span className="absolute h-[170px] w-[170px] rounded-full bg-mint" />
        <span className="kyc-card absolute left-[12%] top-[22%] h-[92px] w-[146px] rounded-2xl bg-white p-3 shadow-[0_18px_40px_-18px_rgba(14,19,17,0.5)] ring-1 ring-black/5">
          <span className="block h-2 w-16 rounded bg-ink/80" />
          <span className="mt-2 flex gap-2">
            <span className="h-11 w-9 rounded-md bg-ink/15" />
            <span className="flex-1 space-y-1.5 pt-1">
              <span className="block h-1.5 w-full rounded bg-ink/15" />
              <span className="block h-1.5 w-4/5 rounded bg-ink/15" />
              <span className="block h-1.5 w-3/5 rounded bg-ink/15" />
            </span>
          </span>
        </span>
        <span className="kyc-face absolute right-[14%] top-[12%] grid h-[118px] w-[92px] place-items-center rounded-[50%] border-[3px] border-ink bg-white shadow-[0_18px_40px_-18px_rgba(14,19,17,0.5)]">
          <IconUser duo size={46} className="duo" />
          <span className="absolute -bottom-2 -right-2 grid h-9 w-9 place-items-center rounded-full bg-neon ring-4 ring-white">
            <Check size={17} weight="bold" />
          </span>
        </span>
      </div>
      <h2 className="mt-5 font-display text-[30px] font-bold leading-[1.05] tracking-tight">{tt("Verifica tu identidad")}</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-slate">{tt("Toma unos 2 minutos. Ten a mano tu documento y busca un lugar con buena luz.")}</p>
      <ul className="mt-5 space-y-3">
        {rows.map((r) => (
          <li key={r.title} className="flex items-start gap-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-fog">{r.icon}</span>
            <span className="leading-tight">
              <span className="block text-[15px] font-bold">{r.title}</span>
              <span className="mt-0.5 block text-[13.5px] text-slate">{r.body}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-5 flex items-start gap-2 rounded-2xl bg-fog p-3.5 text-[13px] leading-relaxed text-slate">
        <Lock size={16} className="mt-0.5 shrink-0 text-ink" />
        {tt("En esta versión de prueba tus fotos se analizan en tu dispositivo y no se guardan. A la blockchain solo va un hash anónimo.")}
      </p>
      <div className="mt-auto pt-6">
        <button onClick={onStart} className="btn-neon h-[52px] w-full text-[15px]">
          {tt("Empezar")}
        </button>
      </div>
    </div>
  );
}

function DocTypeStep({ type, number, onType, onNumber, onNext }: { type: DocType; number: string; onType: (t: DocType) => void; onNumber: (n: string) => void; onNext: () => void }) {
  const [touched, setTouched] = useState(false);
  const valid = validDocument(type, number);
  const kinds: { id: DocType; title: string; body: string }[] = [
    { id: "cedula", title: tt("Cédula de identidad"), body: tt("Frente y reverso") },
    { id: "pasaporte", title: tt("Pasaporte"), body: tt("Página de datos") },
  ];
  return (
    <form
      className="flex min-h-full flex-col"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (valid) onNext();
      }}
    >
      <h2 className="font-display text-[28px] font-bold leading-[1.08] tracking-tight">{tt("¿Qué documento vas a usar?")}</h2>
      <p className="mt-2 text-[15px] text-slate">{tt("Tiene que estar vigente y ser el original, no una copia.")}</p>
      <div className="mt-5 space-y-2.5" role="radiogroup" aria-label={tt("Tipo de documento")}>
        {kinds.map((k) => {
          const on = type === k.id;
          return (
            <button
              type="button"
              key={k.id}
              role="radio"
              aria-checked={on}
              onClick={() => onType(k.id)}
              className={`flex w-full items-center gap-3.5 rounded-2xl border-2 p-3.5 text-left transition ${on ? "border-ink bg-ink/[0.03]" : "border-mist hover:border-ink/30"}`}
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-mint">
                <IconIdCard duo size={24} className="duo" />
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-[15.5px] font-bold">{k.title}</span>
                <span className="mt-0.5 block text-[13px] text-slate">{k.body}</span>
              </span>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${on ? "border-ink bg-ink text-white" : "border-mist"}`}>{on && <Check size={13} weight="bold" />}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-5">
        <Field label={tt("Número del documento")} error={touched && !valid && (type === "cedula" ? tt("Ejemplo: V-12345678") : tt("Entre 6 y 12 letras o números."))}>
          <input className={input} value={number} onChange={(e) => onNumber(e.target.value.toUpperCase())} onBlur={() => setTouched(true)} placeholder={type === "cedula" ? "V-12345678" : "AB1234567"} autoComplete="off" />
        </Field>
      </div>
      <div className="mt-auto pt-6">
        <button type="submit" className="btn-neon h-[52px] w-full text-[15px]">
          {tt("Abrir la cámara")}
        </button>
      </div>
    </form>
  );
}

/** The checks run on the device, then the attestation is signed. */
function ReviewStep({ docType, front, back, face, busy, onFinish }: { docType: DocType; front: DocShot | null; back: DocShot | null; face: FaceResult | null; busy: boolean; onFinish: () => void }) {
  const sample = !!front?.sample;
  const rows: { label: string; detail: string; ok: boolean | null }[] = [
    { label: tt("Documento legible"), detail: sample ? tt("Documento de ejemplo") : tt("Nítido, sin reflejos y bien iluminado"), ok: true },
    ...(docType === "cedula" ? [{ label: tt("Reverso del documento"), detail: back ? tt("Capturado") : tt("Falta"), ok: !!back }] : []),
    { label: tt("Foto del titular en el documento"), detail: sample ? tt("Documento de ejemplo") : front?.face === false ? tt("No la encontramos") : tt("Detectada"), ok: sample ? true : front?.face !== false },
    { label: tt("Prueba de vida"), detail: face?.simulated ? tt("Simulada") : tt("Parpadeo y giro de cabeza"), ok: !!face },
    { label: tt("Rostro igual al del documento"), detail: tt("Lo confirma el proveedor KYC"), ok: null },
  ];
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= rows.length) return;
    const t = window.setTimeout(() => setShown((n) => n + 1), 420);
    return () => window.clearTimeout(t);
  }, [shown, rows.length]);
  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center gap-3">
        {face?.url ? (
          <img src={face.url} alt="" className="h-16 w-14 rounded-[50%] object-cover ring-2 ring-neon" />
        ) : (
          <span className="grid h-16 w-14 place-items-center rounded-[50%] bg-fog">
            <IconUser duo size={28} className="duo" />
          </span>
        )}
        {front && <img src={front.url} alt="" className="h-16 rounded-lg object-cover ring-1 ring-mist" style={{ aspectRatio: "1.586" }} />}
      </div>
      <h2 className="mt-5 font-display text-[28px] font-bold leading-[1.08] tracking-tight">{tt("Revisamos tu verificación")}</h2>
      <p className="mt-2 text-[15px] text-slate">{tt("Estas comprobaciones se hicieron en tu dispositivo.")}</p>
      <ul className="mt-5 divide-y divide-mist rounded-2xl border border-mist" aria-live="polite">
        {rows.map((r, n) => (
          <li key={r.label} className="flex items-center gap-3 px-4 py-3.5">
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[14.5px] font-semibold">{r.label}</span>
              <span className="mt-0.5 block text-[12.5px] text-slate">{r.detail}</span>
            </span>
            {n >= shown ? (
              <Loader2 size={18} className="shrink-0 animate-spin text-slate" />
            ) : r.ok === null ? (
              <Clock3 size={19} className="shrink-0 text-slate" />
            ) : r.ok ? (
              <CheckCircle2 size={20} weight="fill" className="kyc-pop shrink-0 text-moss" />
            ) : (
              <AlertTriangle size={19} weight="fill" className="kyc-pop shrink-0 text-[#c77700]" />
            )}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-6">
        <button onClick={onFinish} disabled={shown < rows.length || busy} className="btn-neon h-[52px] w-full text-[15px] disabled:opacity-45">
          {busy ? tt("Firmando atestación…") : tt("Terminar verificación")}
        </button>
      </div>
    </div>
  );
}

function Field({ label, error, children, hint }: { label: string; error?: string | false; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-[13px] font-bold">{label}</span>
      <div className="mt-1.5">{children}</div>
      {error ? <span role="alert" className="mt-1 block text-[12.5px] font-semibold text-red-700">{error}</span> : hint && <span className="mt-1 block text-[12.5px] text-slate">{hint}</span>}
    </label>
  );
}

const input = "w-full rounded-xl border border-mist bg-white px-3.5 py-3 text-[15px] outline-none transition focus:border-ink";

function DataStep({ onNext, onCancel }: { onNext: (phone: string) => void; onCancel: () => void }) {
  const [f, setF] = useState({ name: "", dob: "", email: "", phone: "" });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [consent, setConsent] = useState(false);
  const err = {
    name: !validName(f.name) && tt("Escribe tu nombre y apellido."),
    dob: !isAdult(f.dob) && tt("Debes tener 18 años o más."),
    email: !validEmail(f.email) && tt("Revisa el correo, por ejemplo nombre@correo.com."),
    phone: !validPhone(f.phone) && tt("Escribe el teléfono con su código de país, por ejemplo +58 412 555 1234."),
  };
  const ok = !err.name && !err.dob && !err.email && !err.phone && consent;
  const set = (k: keyof typeof f) => ({
    value: f[k],
    onChange: (e: ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value }),
    onBlur: () => setTouched({ ...touched, [k]: true }),
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setTouched({ name: true, dob: true, email: true, phone: true });
        if (ok) onNext(f.phone);
      }}
      className="space-y-4"
      noValidate
    >
      <StepTitle icon={<IconUser duo size={26} className="duo" />} title={tt("Cuéntanos quién eres")} body={tt("Los mismos datos que en tu documento. Los revisa el proveedor KYC, no Fundora.")} />
      <div className="grid grid-cols-1 gap-4">
        <Field label={tt("Nombre completo")} error={touched.name && err.name}><input className={input} autoComplete="name" {...set("name")} /></Field>
        <Field label={tt("Fecha de nacimiento")} error={touched.dob && err.dob}><input className={input} type="date" autoComplete="bday" {...set("dob")} /></Field>
        <Field label={tt("Correo")} error={touched.email && err.email}><input className={input} type="email" autoComplete="email" inputMode="email" {...set("email")} /></Field>
        <Field label={tt("Teléfono")} error={touched.phone && err.phone}><input className={input} type="tel" autoComplete="tel" inputMode="tel" placeholder="+58 412 555 1234" {...set("phone")} /></Field>
      </div>
      <label className="flex items-start gap-3 rounded-xl bg-fog p-3.5 text-[13.5px]">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0e1311]" />
        <span>
          {tt("Acepto los")}{" "}
          <a href="#/legal?terminos" className="link font-semibold">{tt("Términos de uso")}</a>{" "}
          {tt("y la")}{" "}
          <a href="#/legal?privacidad" className="link font-semibold">{tt("Política de privacidad")}</a>
          {tt(", y que el proveedor KYC revise mis datos.")}
        </span>
      </label>
      <div className="flex flex-col gap-2 pt-3">
        <button type="submit" disabled={!ok && Object.keys(touched).length === 4} className="btn-neon h-[52px] w-full px-6 text-[15px] disabled:opacity-45">{tt("Enviar código")}</button>
        <button type="button" onClick={onCancel} className="btn-ghost inline-flex h-12 w-full items-center justify-center px-5 text-[15px]">{tt("Cancelar")}</button>
      </div>
    </form>
  );
}

function CodeStep({ phone, onNext }: { phone: string; onNext: () => void }) {
  const [code] = useState(otpCode);
  const [sent, setSent] = useState(code);
  const [value, setValue] = useState("");
  const [wait, setWait] = useState(30);
  const [wrong, setWrong] = useState(false);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (value === sent) onNext();
        else setWrong(true);
      }}
      className="space-y-4"
    >
      <StepTitle icon={<IconPhone duo size={26} className="duo" />} title={tt("Confirma tu teléfono")} body={tt("Enviamos un código de 6 dígitos a {0}.", maskPhone(phone))} />
      <p className="rounded-xl bg-lav-soft px-3.5 py-2.5 text-[13.5px] text-lav-ink">
        {tt("Simulado: tu código es")} <b className="font-mono tracking-[0.2em]">{sent}</b>
      </p>
      <Field label={tt("Código")} error={wrong && tt("El código no coincide. Revísalo o pide uno nuevo.")}>
        <input
          className={`${input} max-w-[220px] text-center font-mono text-2xl tracking-[0.4em]`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={value}
          onChange={(e) => (setValue(e.target.value.replace(/\D/g, "")), setWrong(false))}
          aria-label={tt("Código de 6 dígitos")}
        />
      </Field>
      <div className="flex flex-col gap-2">
        <button type="submit" disabled={value.length !== 6} className="btn-neon h-[52px] w-full px-6 text-[15px] disabled:opacity-45">{tt("Confirmar")}</button>
        <button type="button" disabled={wait > 0} onClick={() => (setSent(otpCode()), setWait(30), setValue(""))} className="h-11 text-[14px] font-semibold text-slate disabled:opacity-60">
          {wait > 0 ? tt("Pedir otro código en {0} s", wait) : tt("Pedir otro código")}
        </button>
      </div>
    </form>
  );
}

function ScreeningStep({ onNext, busy }: { onNext: () => void; busy: boolean }) {
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (done >= SCREENING.length) return;
    const t = setTimeout(() => setDone((d) => d + 1), 650);
    return () => clearTimeout(t);
  }, [done]);
  const finished = done >= SCREENING.length;
  return (
    <div className="space-y-4">
      <StepTitle icon={<ShieldCheck size={26} />} title={tt("Revisión de listas")} body={tt("El proveedor coteja tu nombre con listas de sanciones y de personas expuestas políticamente.")} />
      <ul className="space-y-2" aria-live="polite">
        {SCREENING.map((s, n) => (
          <li key={s} className="flex items-center justify-between rounded-xl border border-mist px-4 py-3 text-[14px]">
            <span className="font-semibold">{s}</span>
            {n < done ? (
              <span className="flex items-center gap-1.5 font-bold text-moss"><CheckCircle2 size={17} />{" "}{tt("Sin coincidencias")}</span>
            ) : (
              <span className="flex items-center gap-1.5 text-slate"><Loader2 size={16} className="animate-spin" />{" "}{tt("Revisando…")}</span>
            )}
          </li>
        ))}
      </ul>
      <button onClick={onNext} disabled={!finished || busy} className="btn-neon h-[52px] w-full px-6 text-[15px] disabled:opacity-45">{busy ? tt("Firmando atestación…") : tt("Continuar")}</button>
    </div>
  );
}

function DoneStep({ tier, onFinish }: { tier: KycTier; onFinish: () => void }) {
  const kyc = useKyc();
  return (
    <div className="flex min-h-full flex-col items-center text-center">
      <div className="relative mt-4 grid h-48 w-48 place-items-center">
        <span className="absolute inset-3 rounded-full bg-mint" />
        <Doodle name="dancing" className="relative h-44 w-44" />
        <span className="kyc-pop absolute bottom-3 right-3 grid h-12 w-12 place-items-center rounded-full bg-neon ring-[5px] ring-white">
          <Check size={22} weight="bold" />
        </span>
      </div>
      <h2 className="mt-5 font-display text-[30px] font-bold leading-[1.05] tracking-tight">{tt("¡Listo! Estás verificado")}</h2>
      <p className="mt-2 max-w-[34ch] text-[15px] leading-relaxed text-slate">{tt("Nivel {0}: puedes usar hasta el nivel Fundora {1} y una línea de {2}.", tier, TIER_MAX_LEVEL[tier], `$${TIER_MAX_LINE[tier].toLocaleString("en-US")}`)}</p>
      {kyc.record && (
        <p className="mt-5 w-full break-all rounded-2xl bg-fog px-4 py-3 text-left font-mono text-[11.5px] leading-relaxed text-slate">
          <span className="mb-1 block font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink">{tt("Atestación")}</span>
          {kyc.record.attestation}
        </p>
      )}
      <div className="mt-auto w-full pt-6">
        <button onClick={onFinish} className="btn-neon h-[52px] w-full text-[15px]">{tt("Hecho")}</button>
      </div>
    </div>
  );
}

function StepTitle({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  return (
    <div>
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-mint">{icon}</span>
      <h2 className="mt-4 font-display text-[28px] font-bold leading-[1.08] tracking-tight">{title}</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-slate">{body}</p>
    </div>
  );
}

// ---- providers ----

function useKycOptions(): KycOptions | null {
  const [o, setO] = useState<KycOptions | null>(null);
  useEffect(() => {
    let live = true;
    void kycConfig().then((c) => live && setO(c));
    return () => void (live = false);
  }, []);
  return o;
}

const CHECK_LABEL: Record<KycCheck["name"], string> = {
  document: tt("Documento de identidad"),
  liveness: tt("Prueba de vida"),
  face: tt("Rostro igual al del documento"),
  aml: tt("Listas de sanciones y PEP"),
  phone: tt("Teléfono"),
  email: tt("Correo"),
  age: tt("Mayor de 18 años"),
  wallet: tt("Prueba hecha para esta wallet"),
};

function Checks({ checks }: { checks: KycCheck[] }) {
  if (!checks.length) return null;
  return (
    <ul className="space-y-2">
      {checks.map((c) => (
        <li key={c.name} className="flex items-center justify-between gap-3 rounded-xl border border-mist px-4 py-3 text-[14px]">
          <span className="font-semibold">{CHECK_LABEL[c.name]}</span>
          {c.ok ? (
            <span className="flex items-center gap-1.5 font-bold text-moss"><CheckCircle2 size={17} />{" "}{tt("Aprobado")}</span>
          ) : (
            <span className="flex items-center gap-1.5 font-bold text-red-700"><XCircle size={17} />{" "}{tt("No aprobado")}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

const METHOD: Record<KycMethod, { icon: ReactNode; title: string; body: string; needs: string; tags: string[] }> = {
  zkpassport: {
    icon: <IconChip duo size={24} className="duo" />,
    title: tt("Con el chip de tu documento"),
    body: tt("La app zkPassport lee el chip de tu pasaporte o cédula y crea pruebas de conocimiento cero. Fundora sabe que cumples los requisitos sin ver tus datos."),
    needs: tt("Necesitas la app zkPassport y un documento con chip NFC."),
    tags: [tt("Gratis"), tt("Privado"), tt("Unos 2 minutos")],
  },
  didit: {
    icon: <IconIdCard duo size={24} className="duo" />,
    title: tt("Con foto del documento y selfie"),
    body: tt("Didit revisa una foto de tu documento, una selfie en video y las listas de sanciones. Sirve con cualquier documento, también sin chip."),
    needs: tt("Necesitas tu documento y una cámara."),
    tags: [tt("Cualquier documento"), tt("Unos 3 minutos")],
  },
  demo: {
    icon: <IconScan duo size={24} className="duo" />,
    title: tt("Simulación"),
    body: tt("Recorre el flujo con datos de prueba. No verifica tu identidad real y solo sirve en testnet."),
    needs: tt("No necesitas nada."),
    tags: [tt("Solo testnet")],
  },
};

const CONSENT: Record<KycMethod, string> = {
  zkpassport: tt(", y que la app zkPassport lea el chip de mi documento en mi teléfono para generar las pruebas."),
  didit: tt(", y que Didit procese mi documento y mi imagen para verificar mi identidad."),
  demo: tt(", y entiendo que la simulación no verifica mi identidad."),
};

function BeforeStep({ methods, tier, onChoose, onCancel }: { methods: KycMethod[]; tier: 1 | 2; onChoose: (m: KycMethod) => void; onCancel: () => void }) {
  const [method, setMethod] = useState<KycMethod>(methods[0]!);
  const [consent, setConsent] = useState(false);
  return (
    <div className="space-y-5">
      <StepTitle
        icon={<BadgeCheck size={26} className="text-moss" />}
        title={tt("Elige cómo verificarte")}
        body={tier === 2 ? tt("El nivel 2 confirma tu documento, tu edad, las listas de sanciones y que tu rostro coincide.") : tt("El nivel 1 confirma tu documento, tu edad y las listas de sanciones.")}
      />
      <div role="radiogroup" aria-label={tt("Método de verificación")} className="grid grid-cols-1 gap-3">
        {methods.map((m, n) => {
          const d = METHOD[m];
          const on = m === method;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setMethod(m)}
              className={`flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition sm:p-5 ${on ? "border-ink bg-white shadow-[0_0_0_1px_#0e1311]" : "border-mist bg-white hover:border-slate/40"}`}
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-mint">{d.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-bold">{d.title}</span>
                  {n === 0 && m !== "demo" && <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-neon">{tt("Recomendado")}</span>}
                </span>
                <span className="mt-1 block text-[13.5px] leading-snug text-slate">{d.body}</span>
                <span className="mt-2.5 flex flex-wrap gap-1.5">
                  {d.tags.map((t) => (
                    <span key={t} className="rounded-full bg-fog px-2.5 py-1 text-[12px] font-bold text-ink/80">{t}</span>
                  ))}
                </span>
                <span className="mt-2 block text-[12.5px] font-semibold text-slate">{d.needs}</span>
              </span>
              <span aria-hidden className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-ink bg-ink" : "border-mist"}`}>
                {on && <span className="h-2 w-2 rounded-full bg-neon" />}
              </span>
            </button>
          );
        })}
      </div>
      <label className="flex items-start gap-3 rounded-xl bg-fog p-3.5 text-[13.5px]">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0e1311]" />
        <span>
          {tt("Acepto los")}{" "}
          <a href="#/legal?terminos" className="link font-semibold">{tt("Términos de uso")}</a>{" "}
          {tt("y la")}{" "}
          <a href="#/legal?privacidad" className="link font-semibold">{tt("Política de privacidad")}</a>
          {CONSENT[method]}
        </span>
      </label>
      <div className="flex flex-col gap-2">
        <button onClick={() => onChoose(method)} disabled={!consent} className="btn-neon h-[52px] w-full px-6 text-[15px] disabled:opacity-45">
          {tt("Empezar verificación")}
        </button>
        <button onClick={onCancel} className="btn-ghost inline-flex h-12 w-full items-center justify-center px-5 text-[15px]">{tt("Cancelar")}</button>
      </div>
    </div>
  );
}

// ---- zkPassport ----

type ZkStage = "waiting" | "received" | "proving" | "verifying";
const STAGE_ORDER: ZkStage[] = ["waiting", "received", "proving", "verifying"];

function ZkStep({ owner, tier, devMode, onVerified, onCancel }: { owner: string; tier: 1 | 2; devMode: boolean; onVerified: (r: KycRecord) => void; onCancel: () => void }) {
  const [phase, setPhase] = useState<ZkPhase>({ kind: "connecting" });
  const [attempt, setAttempt] = useState(0);
  const [qr, setQr] = useState<string | null>(null);
  const phone = isPhone();

  // A new request per attempt; leaving the step cancels it.
  useEffect(() => {
    let live = true;
    let cancel: (() => void) | null = null;
    setPhase({ kind: "connecting" });
    startZkPassport({
      owner,
      tier,
      devMode,
      purpose:
        tier === 2
          ? tt("Demuestra que eres mayor de edad, que no estás en listas de sanciones y que tu rostro coincide con tu documento, sin revelar tus datos.")
          : tt("Demuestra que eres mayor de edad y que no estás en listas de sanciones, sin revelar tus datos."),
      onPhase: (p) => live && setPhase(p),
    })
      .then((c) => (live ? (cancel = c) : c()))
      .catch((e: Error) => live && setPhase({ kind: "error", message: e.message }));
    return () => {
      live = false;
      cancel?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  useEffect(() => {
    if (phase.kind === "approved") onVerified(phase.record);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const url = "url" in phase ? phase.url : null;
  useEffect(() => {
    if (!url) return setQr(null);
    void QRCode.toDataURL(url, { margin: 1, width: 280, color: { dark: "#0e1311", light: "#ffffff" } }).then(setQr);
  }, [url]);

  const retry = () => setAttempt((n) => n + 1);
  const retryButtons = (
    <div className="flex flex-col gap-2">
      <button onClick={retry} className="btn-neon inline-flex h-[52px] w-full items-center justify-center gap-2 px-6 text-[15px]"><RotateCcw size={16} />{" "}{tt("Intentar de nuevo")}</button>
      <button onClick={onCancel} className="btn-ghost inline-flex h-12 w-full items-center justify-center px-5 text-[15px]">{tt("Cancelar")}</button>
    </div>
  );

  if (phase.kind === "connecting" || phase.kind === "approved")
    return (
      <p className="flex items-center gap-2 py-10 font-semibold text-slate" aria-live="polite">
        <Loader2 size={18} className="animate-spin" />{" "}{tt("Preparando tu verificación…")}
      </p>
    );

  if (phase.kind === "error")
    return (
      <div className="space-y-4" role="alert">
        <StepTitle icon={<AlertTriangle size={26} className="text-red-700" />} title={tt("La verificación se interrumpió")} body={tt("Revisa la conexión del teléfono y del navegador e inténtalo otra vez.")} />
        <p className="rounded-xl bg-fog px-3.5 py-2.5 font-mono text-[12px] text-slate">{phase.message}</p>
        {retryButtons}
      </div>
    );

  if (phase.kind === "rejected")
    return (
      <div className="space-y-4">
        <StepTitle icon={<Info size={26} />} title={tt("Cancelaste la solicitud en la app")} body={tt("No se compartió nada. Puedes empezar de nuevo cuando quieras.")} />
        {retryButtons}
      </div>
    );

  if (phase.kind === "used")
    return (
      <div className="space-y-4" role="alert">
        <StepTitle icon={<XCircle size={26} className="text-red-700" />} title={tt("Este documento ya verificó otra wallet")} body={tt("Cada documento puede verificar una sola wallet en Fundora. Usa la wallet con la que te verificaste o escríbenos.")} />
        <div className="flex flex-col gap-2">
          <a href="#/soporte" className="btn-neon inline-flex h-[52px] w-full items-center justify-center px-6 text-[15px]">{tt("Hablar con soporte")}</a>
          <button onClick={onCancel} className="btn-ghost inline-flex h-12 w-full items-center justify-center px-5 text-[15px]">{tt("Cancelar")}</button>
        </div>
      </div>
    );

  if (phase.kind === "declined")
    return (
      <div className="space-y-4" role="alert">
        <StepTitle icon={<XCircle size={26} className="text-red-700" />} title={tt("No pudimos verificar tu identidad")} body={tt("Las pruebas no cumplen algún requisito. Esto es lo que se comprobó:")} />
        <Checks checks={phase.checks} />
        {retryButtons}
      </div>
    );

  // waiting, received, proving, verifying
  const stage: ZkStage = phase.kind;
  const at = STAGE_ORDER.indexOf(stage);
  const steps: { at: ZkStage; text: string }[] = [
    { at: "waiting", text: phone ? tt("Abre la solicitud en la app zkPassport") : tt("Escanea el código con la app zkPassport") },
    { at: "received", text: tt("Acerca tu documento al teléfono para leer el chip") },
    ...(tier === 2 ? [{ at: "received" as const, text: tt("Mira a la cámara: la app compara tu rostro con la foto del chip") }] : []),
    { at: "proving", text: tt("Tu teléfono genera las pruebas sin enviar tus datos") },
    { at: "verifying", text: tt("Fundora comprueba las pruebas") },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[260px_minmax(0,1fr)]">
        <div className="rounded-2xl border border-mist bg-white p-4 text-center">
          {stage === "verifying" ? (
            <div className="grid h-[228px] place-items-center" aria-live="polite">
              <div>
                <Loader2 size={34} className="mx-auto animate-spin text-moss" />
                <p className="mt-3 font-bold">{tt("Comprobando las pruebas…")}</p>
              </div>
            </div>
          ) : phone ? (
            <div className="grid place-items-center py-6">
              <div className="space-y-3">
                <IconPhone duo size={40} className="duo mx-auto" />
                {url && (
                  <a href={url} className="btn-neon inline-flex items-center gap-2 px-5 py-3 text-sm">
                    <ExternalLink size={16} />{" "}{tt("Abrir en zkPassport")}
                  </a>
                )}
              </div>
            </div>
          ) : (
            <>
              {qr ? (
                <img src={qr} alt={tt("Código QR de la solicitud de verificación para la app zkPassport")} className={`mx-auto h-52 w-52 rounded-lg transition ${stage !== "waiting" ? "opacity-25 blur-[2px]" : ""}`} />
              ) : (
                <div className="mx-auto h-52 w-52 rounded-lg bg-fog" />
              )}
              <p className="mt-2 text-[12.5px] leading-snug text-slate">{stage === "waiting" ? tt("Escanéalo con la app zkPassport, no con la cámara.") : tt("Sigue en tu teléfono.")}</p>
            </>
          )}
          <a href="https://zkpassport.id" target="_blank" rel="noopener noreferrer" className="link mt-2 inline-block text-[12.5px] font-semibold">
            {tt("¿No tienes la app? Descárgala gratis")}
          </a>
        </div>

        <ol className="space-y-2.5" aria-live="polite">
          {steps.map((s, n) => {
            const k = STAGE_ORDER.indexOf(s.at);
            const state = k < at ? "done" : k === at ? "now" : "next";
            return (
              <li key={n} className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-[14px] transition ${state === "now" ? "border-ink bg-white font-bold" : "border-mist bg-white"} ${state === "next" ? "text-slate" : ""}`}>
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12.5px] font-extrabold tabular-nums ${state === "done" ? "bg-mint text-moss" : state === "now" ? "bg-ink text-neon" : "bg-fog text-slate"}`}>
                  {state === "done" ? <Check size={15} /> : state === "now" && stage !== "waiting" ? <Loader2 size={15} className="animate-spin" /> : n + 1}
                </span>
                {s.text}
              </li>
            );
          })}
          {devMode && (
            <li className="flex items-start gap-2 rounded-xl bg-sky-soft px-4 py-3 text-[12.5px] text-sky-ink">
              <Info size={16} className="mt-0.5 shrink-0" />
              {tt("Modo de desarrollo: también se aceptan los pasaportes de prueba de la app zkPassport.")}
            </li>
          )}
        </ol>
      </div>

      <ZkPrivacy tier={tier} />
      <button onClick={onCancel} className="text-[14px] font-semibold text-slate">{tt("Cancelar")}</button>
    </div>
  );
}

/** What the proofs show and what Fundora never sees. */
function ZkPrivacy({ tier }: { tier: 1 | 2 }) {
  const proven = [
    tt("Tu documento es auténtico y lo firmó tu país"),
    tt("Tienes 18 años o más"),
    tt("No apareces en listas de sanciones de EE. UU., la UE, el Reino Unido ni Suiza"),
    ...(tier === 2 ? [tt("Tu rostro coincide con la foto del chip")] : []),
    tt("La prueba es para tu wallet y no sirve para otra"),
  ];
  const hidden = [tt("Tu nombre"), tt("Tu número de documento"), tt("Tu fecha de nacimiento"), tt("Tu foto"), tt("Tu nacionalidad")];
  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-mist sm:grid-cols-2">
      <div className="bg-white p-5">
        <p className="flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-wider text-moss"><ShieldCheck size={17} />{" "}{tt("Lo que se demuestra")}</p>
        <ul className="mt-3 space-y-2 text-[14px]">
          {proven.map((p) => (
            <li key={p} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-moss" />{p}</li>
          ))}
        </ul>
      </div>
      <div className="bg-ink p-5 text-white">
        <p className="flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-wider text-neon"><IconHidden size={17} />{" "}{tt("Lo que Fundora nunca ve")}</p>
        <ul className="mt-3 space-y-2 text-[14px] text-white/80">
          {hidden.map((h) => (
            <li key={h} className="flex items-center gap-2"><span aria-hidden className="h-[7px] w-14 shrink-0 rounded-full bg-white/15" />{h}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ---- Didit ----

type DiditPhase =
  | { kind: "starting" }
  | { kind: "open"; sessionId: string; url: string }
  | { kind: "checking"; sessionId: string }
  | { kind: "review"; sessionId: string }
  | { kind: "declined"; result: KycResult }
  | { kind: "unfinished"; sessionId: string; url?: string }
  | { kind: "error"; message: string };

function DiditStep({ owner, tier, onVerified, onPending, onCancel, onFallback }: { owner: string; tier: 1 | 2; onVerified: (r: KycRecord) => void; onPending: (p: Pending | null) => void; onCancel: () => void; onFallback: () => void }) {
  const [phase, setPhase] = useState<DiditPhase>({ kind: "starting" });
  const [attempt, setAttempt] = useState(0);
  const [qr, setQr] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  // A new session per attempt.
  useEffect(() => {
    let live = true;
    setPhase({ kind: "starting" });
    startSession(owner, tier, locale)
      .then((s) => {
        if (!live) return;
        onPending({ sessionId: s.sessionId, tier, startedAt: Date.now() });
        setPhase({ kind: "open", sessionId: s.sessionId, url: s.url });
      })
      .catch((e: Error) => live && setPhase({ kind: "error", message: e.message }));
    return () => void (live = false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  useEffect(() => {
    if (phase.kind !== "open") return setQr(null);
    void QRCode.toDataURL(phase.url, { margin: 1, width: 260, color: { dark: "#0e1311", light: "#ffffff" } }).then(setQr);
  }, [phase]);

  const check = async (sessionId: string, quick = false) => {
    abort.current?.abort();
    abort.current = new AbortController();
    setPhase({ kind: "checking", sessionId });
    try {
      const r = await waitForResult(sessionId, owner, { tries: quick ? 1 : 24, signal: abort.current.signal });
      if (!r) return;
      if (r.status === "approved" && r.record) return onVerified(r.record);
      if (r.status === "review") return setPhase({ kind: "review", sessionId });
      onPending(null);
      if (r.status === "declined") return setPhase({ kind: "declined", result: r });
      setPhase({ kind: "unfinished", sessionId });
    } catch (e) {
      setPhase({ kind: "error", message: (e as Error).message });
    }
  };
  useEffect(() => () => abort.current?.abort(), []);

  // Events from the Didit iframe.
  useEffect(() => {
    if (phase.kind !== "open") return;
    const { sessionId, url } = phase;
    const onMessage = (e: MessageEvent) => {
      const m = readDiditMessage(e);
      if (!m) return;
      if (m.type === "didit:completed") void check(sessionId);
      else if (m.type === "didit:cancelled" || m.type === "didit:close_request") setPhase({ kind: "unfinished", sessionId, url });
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const retry = () => (onPending(null), setAttempt((n) => n + 1));

  if (phase.kind === "starting")
    return (
      <p className="flex items-center gap-2 py-10 font-semibold text-slate" aria-live="polite">
        <Loader2 size={18} className="animate-spin" />{" "}{tt("Preparando tu verificación…")}
      </p>
    );

  if (phase.kind === "error" && phase.message === "no_credits")
    return (
      <div className="space-y-4" role="alert">
        <StepTitle
          icon={<Info size={26} />}
          title={tt("La verificación real no está disponible ahora")}
          body={tt("El proveedor de verificación no tiene saldo en esta versión de prueba. Puedes verificarte con la cámara dentro de la app, en modo de prueba.")}
        />
        <div className="flex flex-col gap-2">
          <button onClick={onFallback} className="btn-neon inline-flex h-[52px] w-full items-center justify-center gap-2 px-6 text-[15px]">{tt("Verificar en la app")}</button>
          <button onClick={onCancel} className="btn-ghost inline-flex h-12 w-full items-center justify-center px-5 text-[15px]">{tt("Cancelar")}</button>
        </div>
      </div>
    );

  if (phase.kind === "error")
    return (
      <div className="space-y-4" role="alert">
        <StepTitle icon={<AlertTriangle size={26} className="text-red-700" />} title={tt("No pudimos conectar con Didit")} body={tt("Revisa tu conexión e inténtalo otra vez. Si sigue fallando, la configuración del servidor de verificación no es válida.")} />
        <p className="rounded-xl bg-fog px-3.5 py-2.5 font-mono text-[12px] text-slate">{phase.message}</p>
        <div className="flex flex-col gap-2">
          <button onClick={retry} className="btn-neon inline-flex h-[52px] w-full items-center justify-center gap-2 px-6 text-[15px]"><RotateCcw size={16} />{" "}{tt("Intentar de nuevo")}</button>
          <button onClick={onCancel} className="btn-ghost inline-flex h-12 w-full items-center justify-center px-5 text-[15px]">{tt("Cancelar")}</button>
        </div>
      </div>
    );

  if (phase.kind === "open")
    return (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
        <div className="overflow-hidden rounded-2xl border border-mist bg-fog">
          <iframe
            src={phase.url}
            title={tt("Verificación de identidad con Didit")}
            allow="camera; microphone; fullscreen; autoplay; encrypted-media; clipboard-write; geolocation"
            className="block h-[640px] w-full border-0 bg-white"
          />
        </div>
        <aside className="space-y-4">
          <div className="rounded-2xl border border-mist bg-white p-4 text-center">
            <p className="flex items-center justify-center gap-2 text-[14px] font-bold"><IconPhone duo size={18} className="duo" />{" "}{tt("Sigue en tu teléfono")}</p>
            {qr ? <img src={qr} alt={tt("Código QR para continuar la verificación en el teléfono")} className="mx-auto mt-3 h-44 w-44 rounded-lg" /> : <div className="mx-auto mt-3 h-44 w-44 rounded-lg bg-fog" />}
            <p className="mt-2 text-[12.5px] leading-snug text-slate">{tt("La cámara del teléfono suele leer mejor el documento.")}</p>
          </div>
          <a href={phase.url} target="_blank" rel="noopener noreferrer" className="btn-ghost inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm">
            <ExternalLink size={16} />{" "}{tt("Abrir en otra pestaña")}
          </a>
          <button onClick={() => void check(phase.sessionId)} className="btn-ink w-full px-4 py-2.5 text-sm">{tt("Ya terminé")}</button>
          <button onClick={onCancel} className="w-full text-[14px] font-semibold text-slate">{tt("Cancelar")}</button>
        </aside>
      </div>
    );

  if (phase.kind === "checking")
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center" aria-live="polite">
        <Loader2 size={34} className="animate-spin text-moss" />
        <p className="font-display text-xl font-bold">{tt("Revisando tus resultados…")}</p>
        <p className="max-w-[420px] text-[14px] text-slate">{tt("Didit está comparando tu documento con tu selfie. Suele tardar menos de un minuto.")}</p>
      </div>
    );

  if (phase.kind === "review")
    return (
      <div className="space-y-4">
        <StepTitle icon={<Clock3 size={26} className="text-moss" />} title={tt("Tu verificación está en revisión")} body={tt("Una persona de Didit revisa algunos casos a mano. Puedes cerrar esta página: el resultado queda guardado y lo verás aquí al volver.")} />
        <div className="flex flex-col gap-2">
          <button onClick={() => void check(phase.sessionId, true)} className="btn-neon h-[52px] w-full px-6 text-[15px]">{tt("Consultar de nuevo")}</button>
          <button onClick={onCancel} className="btn-ghost inline-flex h-12 w-full items-center justify-center px-5 text-[15px]">{tt("Volver más tarde")}</button>
        </div>
      </div>
    );

  if (phase.kind === "declined")
    return (
      <div className="space-y-4" role="alert">
        <StepTitle icon={<XCircle size={26} className="text-red-700" />} title={tt("No pudimos verificar tu identidad")} body={tt("Suele pasar por fotos borrosas, reflejos o un documento vencido. Puedes intentarlo otra vez.")} />
        <Checks checks={phase.result.checks} />
        <div className="flex flex-col gap-2">
          <button onClick={retry} className="btn-neon inline-flex h-[52px] w-full items-center justify-center gap-2 px-6 text-[15px]"><RotateCcw size={16} />{" "}{tt("Intentar de nuevo")}</button>
          <a href="#/soporte" className="btn-ghost inline-flex h-12 w-full items-center justify-center px-5 text-[15px]">{tt("Hablar con soporte")}</a>
        </div>
      </div>
    );

  // Unfinished: the person closed Didit, or it ended without a result.
  return (
    <div className="space-y-4">
      <StepTitle icon={<Info size={26} />} title={tt("La verificación no terminó")} body={tt("Si ya la completaste en otra pestaña o en tu teléfono, consulta el resultado. Si no, empieza de nuevo.")} />
      <div className="flex flex-col gap-2">
        <button onClick={() => void check(phase.sessionId, true)} className="btn-neon h-[52px] w-full px-6 text-[15px]">{tt("Consultar resultado")}</button>
        <button onClick={retry} className="btn-ghost inline-flex h-12 w-full items-center justify-center gap-2 px-5 text-[15px]"><RotateCcw size={16} />{" "}{tt("Empezar de nuevo")}</button>
      </div>
    </div>
  );
}

/** A Didit session that has no final result yet (in review, or finished elsewhere). */
function PendingCard({ pending, owner, onVerified, onClear }: { pending: Pending; owner: string; onVerified: (r: KycRecord) => void; onClear: () => void }) {
  const [state, setState] = useState<"idle" | "busy" | "review" | "declined" | "error">("idle");
  const [checks, setChecks] = useState<KycCheck[]>([]);
  const ask = async () => {
    setState("busy");
    try {
      const r = await sessionResult(pending.sessionId, owner);
      if (r.status === "approved" && r.record) return onVerified(r.record);
      if (r.status === "declined") return (setChecks(r.checks), setState("declined"));
      if (r.status === "review" || r.status === "pending") return setState("review");
      onClear();
    } catch {
      setState("error");
    }
  };
  // Check once on arrival.
  useEffect(() => {
    void ask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending.sessionId]);

  return (
    <div className="card space-y-4 p-6" aria-live="polite">
      <div className="flex items-start gap-3.5">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-mint">
          {state === "busy" ? <Loader2 size={24} className="animate-spin text-moss" /> : state === "declined" ? <XCircle size={24} className="text-red-700" /> : <Clock3 size={24} className="text-moss" />}
        </span>
        <div className="min-w-0">
          <p className="font-display text-lg font-bold">
            {state === "declined" ? tt("No pudimos verificar tu identidad") : state === "error" ? tt("No pudimos consultar tu verificación") : tt("Tienes una verificación en curso")}
          </p>
          <p className="text-[14px] text-slate">
            {state === "declined"
              ? tt("Revisa qué falló e inténtalo de nuevo.")
              : state === "error"
                ? tt("Inténtalo de nuevo en un momento.")
                : tt("Iniciada el {0}. Si está en revisión manual, el resultado aparecerá aquí.", date(pending.startedAt))}
          </p>
        </div>
      </div>
      {state === "declined" && <Checks checks={checks} />}
      <div className="flex flex-wrap gap-3">
        {state !== "declined" && (
          <button onClick={() => void ask()} disabled={state === "busy"} className="btn-neon px-5 py-2.5 text-sm disabled:opacity-45">{tt("Consultar estado")}</button>
        )}
        <button onClick={onClear} className="btn-ghost px-5 py-2.5 text-sm">{state === "declined" ? tt("Entendido") : tt("Descartar")}</button>
      </div>
    </div>
  );
}
