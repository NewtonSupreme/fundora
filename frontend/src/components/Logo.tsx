import { tt } from "../i18n";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex flex-col">
      <div className="mark h-14 w-[5.4rem]" role="img" aria-label="Fundora" />
      {!compact && (
        <>
          <span className="mt-2 text-[30px] font-extrabold leading-none tracking-wide text-white">FUNDORA</span>
          <span className="mt-1.5 text-[15px] font-medium text-white/85">{tt("Buy now. Pay smart.")}</span>
        </>
      )}
    </div>
  );
}
