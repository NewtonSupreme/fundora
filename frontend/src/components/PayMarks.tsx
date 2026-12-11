import { useId } from "react";

import type { MethodId } from "../lib/payments";
import { tt } from "../i18n";

// Fundora's own marks for each payment method: drawn coins, a phone, a card
// and a banknote. They identify the method without using any issuer's,
// bank's or card network's logo.

const coin = (u: string, id: string, from: string, to: string, glyph: string, glyphSize = 22) => (
  <>
    <defs>
      <linearGradient id={`${u}${id}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={from} />
        <stop offset="1" stopColor={to} />
      </linearGradient>
    </defs>
    <circle cx="24" cy="24" r="22" fill={`url(#${u}${id})`} />
    <circle cx="24" cy="24" r="18.5" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="1.2" />
    <path d="M9 17a16 16 0 0 1 12-10" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" strokeLinecap="round" />
    <text x="24" y="24" dy=".36em" textAnchor="middle" fontFamily="Poppins, system-ui, sans-serif" fontWeight="800" fontSize={glyphSize} fill="#fff">
      {glyph}
    </text>
  </>
);

export function PayMark({ id, size = 40, className = "" }: { id: MethodId; size?: number; className?: string }) {
  const u = `pm${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
      {id === "fusd" && coin(u, "fusd", "#5bffb7", "#0e9f5f", "$", 24)}
      {id === "ada" && coin(u, "ada", "#2f6bff", "#0033ad", "₳", 24)}
      {id === "usdm" && coin(u, "usdm", "#2dd4bf", "#0f766e", "M", 21)}
      {id === "djed" && coin(u, "djed", "#f6c453", "#b7791f", "D", 21)}
      {id === "pagomovil" && (
        <>
          <defs>
            <linearGradient id={`${u}pm-pm`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#a78bfa" />
              <stop offset="1" stopColor="#5b21b6" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="44" height="44" rx="13" fill={`url(#${u}pm-pm)`} />
          <rect x="15" y="8.5" width="18" height="31" rx="4" fill="#fff" />
          <rect x="17.2" y="12.5" width="13.6" height="21" rx="1.6" fill="#ede9fe" />
          <rect x="21" y="10.2" width="6" height="1.3" rx=".65" fill="#c4b5fd" />
          <text x="24" y="23" dy=".36em" textAnchor="middle" fontFamily="Poppins, system-ui, sans-serif" fontWeight="800" fontSize="8.5" fill="#5b21b6">{tt("Bs")}</text>
          <circle cx="24" cy="36.6" r="1.3" fill="#c4b5fd" />
        </>
      )}
      {id === "card" && (
        <>
          <defs>
            <linearGradient id={`${u}pm-card`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#3b5bdb" />
              <stop offset="1" stopColor="#0b1e3f" />
            </linearGradient>
            <linearGradient id={`${u}pm-chip`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffe8a3" />
              <stop offset="1" stopColor="#d4a537" />
            </linearGradient>
          </defs>
          <rect x="2" y="9" width="44" height="30" rx="6" fill={`url(#${u}pm-card)`} />
          <path d="M2 30c14-9 28-11 44-8v11a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6z" fill="#fff" fillOpacity=".08" />
          <rect x="7.5" y="16" width="9" height="7" rx="1.6" fill={`url(#${u}pm-chip)`} />
          <path d="M10.5 16v7M7.5 19.5h9" stroke="#b8891f" strokeWidth=".6" />
          <path d="M37 15.5a5 5 0 0 1 0 7M39.6 13.5a8.2 8.2 0 0 1 0 11" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="1.4" strokeLinecap="round" />
          <rect x="7.5" y="30" width="20" height="2.2" rx="1.1" fill="#fff" fillOpacity=".75" />
          <rect x="30" y="30" width="9" height="2.2" rx="1.1" fill="#fff" fillOpacity=".45" />
        </>
      )}
      {id === "cash" && (
        <>
          <rect x="2" y="11" width="44" height="26" rx="5" fill="#15803d" />
          <rect x="5" y="14" width="38" height="20" rx="3" fill="none" stroke="#bbf7d0" strokeOpacity=".7" strokeWidth="1.1" />
          <circle cx="24" cy="24" r="7.5" fill="#bbf7d0" />
          <text x="24" y="24" dy=".36em" textAnchor="middle" fontFamily="Poppins, system-ui, sans-serif" fontWeight="800" fontSize="11" fill="#15803d">
            $
          </text>
          <circle cx="10.5" cy="24" r="2" fill="#bbf7d0" fillOpacity=".8" />
          <circle cx="37.5" cy="24" r="2" fill="#bbf7d0" fillOpacity=".8" />
        </>
      )}
    </svg>
  );
}

/** A compact row of the accepted methods, for footers and promos. */
export function PayMarkRow({ ids, size = 28, className = "" }: { ids: MethodId[]; size?: number; className?: string }) {
  return (
    <div className={`flex items-center -space-x-1.5 ${className}`}>
      {ids.map((id) => (
        <span key={id} className="rounded-full ring-2 ring-white">
          <PayMark id={id} size={size} />
        </span>
      ))}
    </div>
  );
}
