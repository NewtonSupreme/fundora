import { asset } from "../lib/catalog";
/** A photo for the demo persona when no wallet is connected; a key-derived avatar otherwise. */
import { DEMO_KEY } from "../lib/demo";

export function Avatar({ seed, size = 48 }: { seed: string | null; size?: number }) {
  if (!seed || seed === DEMO_KEY) {
    return <img src={asset("img/avatar.jpg")} alt="" style={{ width: size, height: size }} className="rounded-full border-2 border-white/20 object-cover" />;
  }
  const hue = parseInt(seed.slice(0, 4), 16) % 360;
  const cells = Array.from({ length: 25 }, (_, i) => {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const mirror = col > 2 ? 4 - col : col;
    return parseInt(seed[(row * 3 + mirror) % seed.length]!, 16) % 2 === 0;
  });
  return (
    <svg width={size} height={size} viewBox="0 0 5 5" className="rounded-full border-2 border-neon/50" style={{ background: `hsl(${hue} 45% 14%)` }} aria-hidden>
      {cells.map((on, i) => on && <rect key={i} x={i % 5} y={Math.floor(i / 5)} width="1.02" height="1.02" fill={`hsl(${(hue + 140) % 360} 80% 55%)`} />)}
    </svg>
  );
}
