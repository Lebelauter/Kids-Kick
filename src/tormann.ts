// Torwart mit Ball: Fangen, Halten, Aufstehen und Abwerfen als Zeitkurven. Rechnet nur: die Spiellogik führt den Ball darauf, die Figur legt die Hände an denselben Ball.
import { kurve, hecht, type Hecht } from './hecht';
/** Ort zum Körper in Modellmaßen: x zur Seite, y hoch, z nach vorn */
export interface Ort { x: number; y: number; z: number }
export type WurfArt = 'kurz' | 'weit' | 'abstoss';
/** Kurz rollt aus der Hocke, Weit fliegt über den Kopf, Abstoß tropft auf den Fuß. los = Ball verlässt Hand oder Fuß, ende = ausgeschwungen */
export const WURF_T: Record<WurfArt, { los: number; ende: number }> = { kurz: { los: .34, ende: .8 }, weit: { los: .46, ende: .95 }, abstoss: { los: .4, ende: 1 } };
/** Der Fuß holt so lange vor dem Treffer aus */
export const TRITT_AB = .15;
/** Dauer des Aufstehens nach einem Hechtsprung; ab LIEGT Sekunden nach dem Absprung geht es los */
export const LIEGT = .8, HOCH = .8;
export const HALT: Ort = { x: 0, y: .87, z: .235 };
const ss = (v: number, a: number, b: number) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); }, mix = (a: Ort, b: Ort, u: number): Ort => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u });
/** Aufstehen, au = 0..1: verändert die Lage nach der Landung */
export function aufstehen(H: Hecht, au: number): Hecht { const l = 1 - ss(au, .3, .95); return { roll: H.roll * (1 - ss(au, .08, .72)), hy: kurve([0, .3, .6, 1], [H.hy, .27, .45, .66], au), hx: H.hx * l, handX: H.handX + (.34 - H.handX) * ss(au, 0, .35), handY: au < .5 ? .1 : .1 + .65 * ss(au, .5, 1) }; }
/** Ball vor der Brust, egal wie der Körper gerade liegt */
const brust = (H: Hecht, g: number): Ort => ({ x: g * (H.hx + Math.sin(H.roll) * .22), y: Math.max(.15, H.hy + Math.cos(H.roll) * .2), z: HALT.z });
/** Im Hechtsprung: erst in den Händen, nach der Landung an die Brust gezogen */
export function imFlug(t: number, Y: number, g: number): Ort { const H = hecht(t, Y); return mix({ x: g * H.handX, y: Math.max(.15, H.handY), z: .16 }, brust(H, g), ss(t, .52, LIEGT)); }
export const imAufstehen = (au: number, Y: number, g: number): Ort => mix(brust(aufstehen(hecht(LIEGT, Y), au), g), HALT, ss(au, .8, 1));
/** Dauer vom Fangen bis zum sicheren Halten */
export const fangDauer = (o: Ort) => .28 + .45 * Math.abs(o.y - HALT.y);
/** Fangen im Stehen: der Ball drückt die Hände erst zurück, dann kommt er im Bogen an die Brust */
export function gefangen(t: number, o: Ort): Ort { const D = fangDauer(o), n = { x: o.x * .8, y: o.y < .5 ? .15 : o.y - .03, z: Math.max(.24, o.z * .72) }, u = ss(t, .08, D), b = Math.sin(u * Math.PI) * .07; const q = mix(mix(o, n, ss(t, 0, .09)), HALT, u); q.z += b; return q; }
/** Wartet er länger, klemmt er den Ball unter den Arm und zeigt den anderen, wohin sie laufen sollen */
export const zeigt = (t: number) => { const u = (t - 1.3) % 4.2; return t < 1.3 ? 0 : ss(u, 0, .35) * (1 - ss(u, 1.5, 1.85)); };
export const gehalten = (t: number): Ort => mix(HALT, { x: .2, y: .74, z: .2 }, zeigt(t));
/** Weg des Balls beim Abwurf; a = wo er beim Drücken war */
export function geworfen(k: WurfArt, t: number, a: Ort): Ort {
  const [ts, x, y, z] = { kurz: [[0, .12, .21, .34], [a.x, .24, .27, .13], [a.y, .6, .5, .19], [a.z, .08, -.24, .46]], weit: [[0, .15, .3, .46], [a.x, .27, .3, .17], [a.y, 1.12, 1.3, 1.44], [a.z, .1, -.27, .36]], abstoss: [[0, .16, .24, .4], [a.x, .04, .05, .07], [a.y, .9, .86, .34], [a.z, .4, .44, .5]] }[k]; return { x: kurve(ts, x, t), y: kurve(ts, y, t), z: kurve(ts, z, t) };
}
