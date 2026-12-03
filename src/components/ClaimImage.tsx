import { mulberry32 } from "@/harness/rng";
import type { DatasetItem } from "@/harness/types";
import { cn } from "@/lib/utils";

// Procedural stand-in for a claim photo. Edited cases get a pasted patch with a different
// noise/tint; generated cases are too smooth and have garbled glyphs; degraded authentic
// photos show compression blocks. Nothing here is a third-party image.

export function ClaimImage({ item, showTruth = false, className }: { item: DatasetItem; showTruth?: boolean; className?: string }) {
  const r = mulberry32(item.seed);
  const uid = item.id;
  const hue = Math.floor(r() * 360);
  const ai = item.label === "ai_generated";
  const degraded = item.label === "authentic" && item.signals.benignNoise > 0.5;
  const W = 320, H = 220;
  const reg = item.region;
  const rx = reg ? reg.x * W : 0, ry = reg ? reg.y * H : 0, rw = reg ? reg.w * W : 0, rh = reg ? reg.h * H : 0;
  const dx = W * (0.3 + r() * 0.4), dy = H * (0.35 + r() * 0.3);

  const crack = (cx: number, cy: number, n: number, len: number, color = "rgba(255,255,255,0.85)") => {
    const lines = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.6;
      let x = cx, y = cy, d = "M" + x.toFixed(1) + " " + y.toFixed(1);
      const steps = 3 + Math.floor(r() * 3);
      for (let s = 0; s < steps; s++) {
        x += Math.cos(a + (r() - 0.5) * 0.8) * (len / steps);
        y += Math.sin(a + (r() - 0.5) * 0.8) * (len / steps);
        d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      lines.push(<path key={i} d={d} stroke={color} strokeWidth={0.9 + r() * 0.6} fill="none" strokeLinecap="round" />);
    }
    return lines;
  };

  const damage = (cx: number, cy: number, scale = 1) => {
    switch (item.scene) {
      case "bumper":
      case "door":
        return (
          <g>
            <ellipse cx={cx} cy={cy} rx={34 * scale} ry={16 * scale} fill={`url(#dent-${uid})`} />
            {Array.from({ length: 6 }).map((_, i) => (
              <line key={i} x1={cx - 30 * scale + i * 8} y1={cy - 6 + r() * 12} x2={cx - 10 * scale + i * 9} y2={cy - 4 + r() * 10} stroke="rgba(255,255,255,0.55)" strokeWidth={0.8} />
            ))}
          </g>
        );
      case "windscreen":
      case "phone":
        return <g>{crack(cx, cy, 7, 46 * scale)}<circle cx={cx} cy={cy} r={3} fill="rgba(255,255,255,0.8)" /></g>;
      case "ceiling":
        return (
          <g opacity={0.8}>
            <ellipse cx={cx} cy={cy} rx={46 * scale} ry={30 * scale} fill="rgba(140,100,50,0.25)" />
            <ellipse cx={cx + 6} cy={cy + 2} rx={32 * scale} ry={20 * scale} fill="rgba(120,80,40,0.3)" />
            <ellipse cx={cx + 3} cy={cy} rx={36 * scale} ry={24 * scale} fill="none" stroke="rgba(110,70,30,0.45)" strokeWidth={2} />
          </g>
        );
      case "laptop":
        return <ellipse cx={cx} cy={cy} rx={30 * scale} ry={14 * scale} fill="rgba(80,120,170,0.35)" />;
    }
  };

  const scene = () => {
    switch (item.scene) {
      case "bumper":
      case "door":
        return (
          <g>
            <rect width={W} height={H} fill={`url(#bg-${uid})`} />
            <path d={`M0 ${H * 0.2} Q ${W / 2} ${H * 0.05} ${W} ${H * 0.22} L ${W} ${H} L0 ${H}Z`} fill={`url(#paint-${uid})`} />
            <path d={`M0 ${H * 0.55} Q ${W / 2} ${H * 0.48} ${W} ${H * 0.56}`} stroke="rgba(0,0,0,0.25)" strokeWidth={1.5} fill="none" />
            <path d={`M0 ${H * 0.2} Q ${W / 2} ${H * 0.05} ${W} ${H * 0.22}`} stroke="rgba(255,255,255,0.6)" strokeWidth={2} fill="none" />
            {item.scene === "bumper" ? <circle cx={W * 0.85} cy={H * 1.02} r={58} fill="#18181b" /> : <rect x={W * 0.08} y={H * 0.36} width={34} height={8} rx={4} fill="rgba(0,0,0,0.35)" />}
          </g>
        );
      case "windscreen":
        return (
          <g>
            <rect width={W} height={H} fill="#3f3f46" />
            <path d={`M30 30 L${W - 30} 30 L${W - 6} ${H - 10} L6 ${H - 10}Z`} fill={`url(#glass-${uid})`} />
            <path d={`M30 30 L${W - 30} 30 L${W - 6} ${H - 10} L6 ${H - 10}Z`} fill="none" stroke="#18181b" strokeWidth={6} />
          </g>
        );
      case "ceiling":
        return (
          <g>
            <rect width={W} height={H} fill="#ece6dc" />
            <rect width={W} height={H} fill={`url(#bg-${uid})`} opacity={0.35} />
            <circle cx={W * 0.78} cy={H * 0.3} r={16} fill="#f8f5ef" stroke="#d6cfc2" />
          </g>
        );
      case "phone":
      case "laptop":
        return (
          <g>
            <rect width={W} height={H} fill="#a16207" opacity={0.55} />
            {Array.from({ length: 9 }).map((_, i) => (
              <path key={i} d={`M0 ${i * 26 + r() * 6} Q ${W / 2} ${i * 26 + 8 * r()} ${W} ${i * 26 + r() * 6}`} stroke="rgba(66,32,6,0.18)" strokeWidth={2} fill="none" />
            ))}
            {item.scene === "phone" ? (
              <rect x={W * 0.3} y={18} width={W * 0.4} height={H - 36} rx={16} fill="#09090b" stroke="#52525b" strokeWidth={3} />
            ) : (
              <g>
                <rect x={30} y={40} width={W - 60} height={H - 70} rx={8} fill="#a1a1aa" />
                {Array.from({ length: 36 }).map((_, i) => (
                  <rect key={i} x={46 + (i % 12) * 19.5} y={62 + Math.floor(i / 12) * 22} width={15} height={16} rx={2} fill="#3f3f46" />
                ))}
              </g>
            )}
          </g>
        );
    }
  };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn("block h-auto w-full rounded-xl", className)} role="img" aria-label={`${item.id}: ${item.caption}`}>
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${hue} 10% 82%)`} />
          <stop offset="1" stopColor={`hsl(${hue} 8% 58%)`} />
        </linearGradient>
        <linearGradient id={`paint-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={`hsl(${hue} 45% 58%)`} />
          <stop offset="0.5" stopColor={`hsl(${hue} 50% 40%)`} />
          <stop offset="1" stopColor={`hsl(${hue} 55% 24%)`} />
        </linearGradient>
        <linearGradient id={`glass-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#94a3b8" />
          <stop offset="1" stopColor="#334155" />
        </linearGradient>
        <radialGradient id={`dent-${uid}`}>
          <stop offset="0" stopColor="rgba(0,0,0,0.45)" />
          <stop offset="0.7" stopColor="rgba(0,0,0,0.15)" />
          <stop offset="1" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
        <filter id={`grain-${uid}`}>
          <feTurbulence type="fractalNoise" baseFrequency={ai ? 0.25 : 0.9} numOctaves={2} seed={item.seed % 1000} />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="linear" slope={ai ? 0.05 : 0.22} />
          </feComponentTransfer>
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <filter id={`soft-${uid}`}>
          <feGaussianBlur stdDeviation={ai ? 0.9 : 0} />
        </filter>
        <clipPath id={`clip-${uid}`}>
          <rect x={rx} y={ry} width={rw} height={rh} />
        </clipPath>
      </defs>

      <g filter={`url(#soft-${uid})`}>
        {scene()}
        {item.label !== "edited" && damage(dx, dy)}
      </g>

      {item.label === "edited" && (
        <g clipPath={`url(#clip-${uid})`}>
          <rect x={rx} y={ry} width={rw} height={rh} fill={`hsl(${(hue + 18) % 360} 30% 50%)`} opacity={0.18} />
          {damage(rx + rw / 2, ry + rh / 2, 0.8)}
        </g>
      )}

      {ai && (
        <g>
          <rect x={W * 0.06} y={H * 0.78} width={70} height={22} rx={3} fill="#fafafa" opacity={0.9} />
          <text x={W * 0.06 + 8} y={H * 0.78 + 16} fontSize={12} fontFamily="monospace" fill="#18181b" opacity={0.85}>K7Ꝗ ʘ4X</text>
          <ellipse cx={W * 0.5} cy={H * 0.12} rx={W * 0.45} ry={10} fill="white" opacity={0.25} />
        </g>
      )}

      {degraded && (
        <g opacity={0.14}>
          {Array.from({ length: 60 }).map((_, i) => (
            <rect key={i} x={(i % 10) * 32 + (r() > 0.5 ? 0 : 16)} y={Math.floor(i / 10) * 37} width={16} height={16} fill={r() > 0.5 ? "#000" : "#fff"} />
          ))}
        </g>
      )}

      <rect width={W} height={H} filter={`url(#grain-${uid})`} fill="#888" />

      {showTruth && reg && (
        <g>
          <rect x={rx} y={ry} width={rw} height={rh} fill="rgba(244,63,94,0.12)" stroke="#f43f5e" strokeWidth={2} strokeDasharray="5 4" rx={3} />
          <rect x={rx} y={Math.max(0, ry - 16)} width={70} height={15} rx={3} fill="#f43f5e" />
          <text x={rx + 5} y={Math.max(0, ry - 16) + 11} fontSize={9.5} fill="white" fontFamily="Inter Variable, sans-serif" fontWeight={600}>edited region</text>
        </g>
      )}
    </svg>
  );
}
