// Zweikampf: rechnet aus, wie ein Kind seinem Gegenspieler begegnet. Die Haltung selbst zeichnet kid.ts.
import type { Match, Player } from './match';
/** w = wie nah am Körper (0..1); x, z = Richtung zum Gegner in Körperkoordinaten; d = Abstand; rolle 1 = hat den Ball, −1 = greift an, 0 = freier Ball; druck = Schieben im Wechsel (−1..1); block = Fuß am Ball */
export interface Duell { w: number; x: number; z: number; d: number; rolle: number; druck: number; block: number; stolp: number; sx: number; sz: number }
export const RUHE: Duell = { w: 0, x: 1, z: 0, d: 1, rolle: 0, druck: 0, block: 0, stolp: 0, sx: 0, sz: 1 };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function duell(m: Match, p: Player, zeit: number, aus: Duell): Duell {
  const fx = Math.sin(p.head), fz = Math.cos(p.head), R = m.rangel, o = m.owner; aus.w = aus.block = aus.druck = 0; aus.stolp = p.stolp > 0 ? 1 : 0; if (aus.stolp) { aus.sx = p.stX * fz - p.stZ * fx; aus.sz = p.stX * fx + p.stZ * fz; }
  if (m.mode !== 'play' || m.still || m.anstoss || p.gk || p.stun > 0 || p.slide >= 0 || p.air || p.trick || p.dash > 0 || o?.gk || o && o !== p && o.team === p.team) return aus;
  const b = m.ball.p; if (b.y > .9 || Math.hypot(b.x - p.p.x, b.z - p.p.z) > 1.7) return aus;
  let q: Player | null = null, d = 1.4; if (o && o !== p) { d = Math.hypot(o.p.x - p.p.x, o.p.z - p.p.z); q = o; } else for (const e of m.pl) if (e.team !== p.team && !e.gk && e.slide < 0 && e.stun <= 0) { const l = Math.hypot(e.p.x - p.p.x, e.p.z - p.p.z); if (l < d) { d = l; q = e; } }
  if (!q || d > 1.4) return aus; const dx = (q.p.x - p.p.x) / (d || 1), dz = (q.p.z - p.p.z) / (d || 1), ran = !!R && (R.p === p || R.o === p);
  aus.w = clamp((1.4 - d) / .55, 0, 1); aus.x = dx * fz - dz * fx; aus.z = dx * fx + dz * fz; aus.d = d; aus.rolle = o ? o === p ? 1 : -1 : 0; aus.block = ran ? 1 : 0;
  aus.druck = Math.sin(zeit * (ran ? 15 : 6.5) + (p.id % 4 + q.id % 4) * 1.7) * (p.id < q.id ? 1 : -1); return aus; // einer schiebt, der andere gibt nach
}
