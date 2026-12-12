import { tt } from "../i18n";

/** The brand name as drawn in logo.png, painted in the current text colour. */
export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={`wordmark inline-block aspect-[6.51] shrink-0 bg-current ${className}`} role="img" aria-label="Fundora" />;
}

/** The full logo: the F mark, the divider and the name, in the current text colour. */
export function Lockup({ className = "" }: { className?: string }) {
  return <span className={`lockup inline-block aspect-[5.84] shrink-0 bg-current ${className}`} role="img" aria-label="Fundora" />;
}

/** The F mark on an ink tile, for small headers. */
export function MarkTile({ className = "" }: { className?: string }) {
  return (
    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-ink ${className}`} aria-hidden>
      <span className="mark h-[15px] w-[17px]" />
    </span>
  );
}

/** Text that names Fundora, with the name drawn as the logo. */
export function WithLockup({ text, className = "" }: { text: string; className?: string }) {
  const at = text.indexOf("Fundora");
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at).trimEnd()}
      <Lockup className={`mx-[0.35em] align-[-0.12em] ${className}`} />
      {text.slice(at + "Fundora".length).trimStart()}
    </>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex flex-col">
      <div className="mark h-14 w-[5.4rem]" role="img" aria-label="Fundora" />
      {!compact && (
        <>
          <Wordmark className="mt-3 h-[25px] text-white" />
          <span className="mt-2 text-[15px] font-medium text-white/85">{tt("Buy now. Pay smart.")}</span>
        </>
      )}
    </div>
  );
}
