import { useState } from "react";

import { dicebearUrl, initialsOf, useUserAvatar } from "../lib/userAvatar";

/**
 * The visitor's profile picture: the illustrated avatar they picked in
 * Configuración, an uploaded photo, or their initials. Before any choice it is
 * a crisp illustrated DiceBear avatar (never the old demo photo), and if the
 * image cannot load it falls back to emerald initials instead of a broken image.
 */
export function Avatar({ seed: _seed, size = 48 }: { seed: string | null; size?: number }) {
  const { avatar, displayName } = useUserAvatar();
  const [failed, setFailed] = useState<string | null>(null);
  const src =
    avatar.mode === "upload" ? avatar.dataUrl! : avatar.mode === "dicebear" ? dicebearUrl(avatar.style!, avatar.seed!) : null;

  if (src && failed !== src) {
    return (
      <img
        src={src}
        alt=""
        draggable={false}
        onError={() => setFailed(src)}
        style={{ width: size, height: size }}
        className="shrink-0 rounded-full bg-mint object-cover ring-2 ring-white"
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#1ee38a_0%,#0b7a47_100%)] font-display font-bold leading-none text-white ring-2 ring-white"
    >
      {initialsOf(displayName || "Fundora")}
    </span>
  );
}
