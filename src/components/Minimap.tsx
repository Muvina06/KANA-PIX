import type { MinimapSnapshot } from '../game/WorldViewport.tsx';

interface Props {
  snapshot: MinimapSnapshot;
}

export function Minimap({ snapshot }: Props) {
  const size = 112;
  const half = size / 2;
  const scale = 0.85; // world units to px

  const toMap = (wx: number, wz: number) => ({
    x: half + (wx - snapshot.playerX) * scale,
    y: half + (wz - snapshot.playerZ) * scale,
  });

  const deg = (-snapshot.playerYaw * 180) / Math.PI;

  return (
    <div
      className="rounded-xl overflow-hidden border border-white/20 bg-slate-950/80 shadow-lg"
      style={{ width: size, height: size }}
      aria-label="Radar minimap"
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={half} cy={half} r={half - 2} fill="none" stroke="rgba(255,255,255,0.12)" />
        <line x1={half} y1={0} x2={half} y2={size} stroke="rgba(255,255,255,0.08)" />
        <line x1={0} y1={half} x2={size} y2={half} stroke="rgba(255,255,255,0.08)" />

        {/* World Objects */}
        {snapshot.objects.map((o, idx) => {
          const p = toMap(o.x, o.z);
          if (p.x < 2 || p.x > size - 2 || p.y < 2 || p.y > size - 2) return null;
          return <circle key={idx} cx={p.x} cy={p.y} r={1.6} fill={o.color} opacity={0.75} />;
        })}

        {/* Remote Co-op Friends */}
        {snapshot.remotes.map((r, idx) => {
          const p = toMap(r.x, r.z);
          return <circle key={`r-${idx}`} cx={p.x} cy={p.y} r={3.2} fill="#38BDF8" stroke="#FFFFFF" strokeWidth={1} />;
        })}

        {/* Enemies */}
        {snapshot.enemies.filter((e) => e.alive).map((e, idx) => {
          const p = toMap(e.x, e.z);
          if (p.x < 2 || p.x > size - 2 || p.y < 2 || p.y > size - 2) return null;
          return <circle key={`e-${idx}`} cx={p.x} cy={p.y} r={2.8} fill="#EF4444" />;
        })}

        {/* Local Player Arrow */}
        <g transform={`translate(${half}, ${half}) rotate(${deg})`}>
          <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth={1} />
        </g>
      </svg>
    </div>
  );
}
