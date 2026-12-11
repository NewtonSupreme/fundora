import { art3d, type Tint } from "../lib/catalog";

// Product art: a Fluent 3D render floating on a soft tinted backdrop.
const TINTS: Record<Tint, string> = {
  sky: "from-sky-100 via-sky-50 to-white",
  amber: "from-amber-100 via-amber-50 to-white",
  rose: "from-rose-100 via-rose-50 to-white",
  violet: "from-violet-100 via-violet-50 to-white",
  lime: "from-lime-100 via-lime-50 to-white",
  emerald: "from-emerald-100 via-emerald-50 to-white",
  orange: "from-orange-100 via-orange-50 to-white",
  slate: "from-slate-100 via-slate-50 to-white",
};

export function ProductArt({ icon, tint = "slate", className = "", size = "62%" }: { icon: string; tint?: Tint; className?: string; size?: string }) {
  return (
    <div className={`relative grid place-items-center overflow-hidden bg-gradient-to-br ${TINTS[tint]} ${className}`}>
      <span className="absolute bottom-[14%] h-[10%] w-[46%] rounded-[50%] bg-black/10 blur-md" aria-hidden />
      <img src={art3d(icon)} alt="" loading="lazy" style={{ width: size }} className="art-float relative aspect-square object-contain drop-shadow-[0_10px_14px_rgba(6,17,13,0.18)]" />
    </div>
  );
}

/** A bare 3D emblem (no backdrop), for icons in cards and empty states. */
export function Emblem({ icon, size = 48, className = "" }: { icon: string; size?: number; className?: string }) {
  return <img src={art3d(icon)} alt="" width={size} height={size} loading="lazy" className={`object-contain ${className}`} />;
}
