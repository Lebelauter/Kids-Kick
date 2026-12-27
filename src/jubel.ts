// Torjubel und Siegerjubel in der normalen Spielansicht: losrennen, dem anderen in die Arme springen, auf Knien rutschen, abklatschen, Arm in Arm im Kreis. Alles hängt an echten Begegnungen
// (wer wann bei wem ankommt), nicht an festen Zeiten; Körper und Hände folgen über gedämpfte Federn in kid.ts und schwingen nach.
import * as THREE from 'three';
import { PITCH } from './paint';
import type { Match, Player } from './match';
import type { Kid } from './kid';
export type Drei = [number, number, number];
/** Haltung in Modellkoordinaten; h = Ziel der Hände (y oben, z vorn), bewegt sich mit der Brust, bei welt = 1 fest im Raum; seit = Gewicht auf ein Bein, tief = in die Knie, knie = kniet, luft = Füße vom Boden; zieh = Federkraft der Hände */
export interface Haltung { h: Record<-1 | 1, Drei>; welt: Record<-1 | 1, number>; neig: number; roll: number; dreh: number; nick: number; blick: number; tief: number; seit: number; knie: number; luft: number; zieh: number }
export type Art = 'freude' | 'renn' | 'faust' | 'schrei' | 'klatschen' | 'winken' | 'flieger' | 'breit' | 'zeig' | 'kopf' | 'warum' | 'huefte' | 'haengt' | 'stuetz' | 'knien' | 'abwinken';
const { lerp, clamp, smoothstep: ss } = THREE.MathUtils, PI = Math.PI, sin = Math.sin, cos = Math.cos, wrap = (a: number) => Math.atan2(sin(a), cos(a));
export function haltung(a: Art, t: number, n = 0): Haltung {
  const w = sin(t * 2.9 + n * 1.9), H: Haltung = { h: { [-1]: [-.2, .7, .1], 1: [.2, .7, .1] }, welt: { [-1]: 0, 1: 0 }, neig: 0, roll: w * .05, dreh: 0, nick: 0, blick: 0, tief: .02, seit: w * .035, knie: 0, luft: 0, zieh: 13 }, s: -1 | 1 = n % 2 ? -1 : 1;
  const L = (x: number, y: number, z: number) => { H.h[-1] = [x, y, z]; }, R = (x: number, y: number, z: number) => { H.h[1] = [x, y, z]; }, S = (q: -1 | 1, x: number, y: number, z: number) => { H.h[q] = [q * x, y, z]; };
  if (a === 'freude') { const u = sin(t * 4.2 + n * 1.9), v = sin(t * 4.2 + n * 1.9 - .5); L(-.36 - v * .05, 1.36 + v * .11, .06); R(.36 - v * .05, 1.36 - v * .11, .06); H.roll = u * .1; H.seit = u * .055; H.neig = -.13; H.nick = -.2; H.tief = .02 + .05 * (1 - Math.abs(u)); H.dreh = v * .12; }
  else if (a === 'renn') { const u = sin(t * 8 + n * 2); L(-.34, 1.33 + u * .1, .1 + u * .06); R(.34, 1.33 - u * .1, .1 - u * .06); H.neig = -.02; H.nick = -.16; H.roll = u * .04; }
  else if (a === 'faust') { const u = (t * 1.25 + n * .37) % 1, z = ss(u, .05, .3) * (1 - ss(u, .45, .8)); S(s, .23, lerp(1.46, .98, z), lerp(.02, .3, z)); S(-s as 1, .27, lerp(.95, .84, z), lerp(.22, -.1, z)); H.tief = .02 + z * .1; H.neig = z * .3 - .1; H.nick = -.12; H.dreh = s * (z * .4 - .15); H.seit = s * (z - .4) * .06; H.zieh = 19; }
  else if (a === 'schrei') { const z = sin(t * 27) * .012; L(-.36, .88 + z, .14); R(.36, .88 - z, .14); H.neig = -.26; H.nick = -.3; H.tief = .06; H.dreh = w * .12; }
  else if (a === 'klatschen') { const k = Math.abs(sin(t * 6.4 + n)), o = .03 + .15 * k; L(-o, 1.1 + k * .03, .3); R(o, 1.13 + k * .03, .3); H.neig = .06 - k * .04; H.nick = -.05; H.zieh = 32; }
  else if (a === 'winken') { const u = sin(t * 5.4), v = sin(t * 5.4 - .6); S(s, .3 + v * .13, 1.44 - Math.abs(v) * .05, .06); S(-s as 1, .24, .8, .02); H.roll = -s * .08 + u * .03; H.dreh = u * .08; H.nick = -.1; H.seit = -s * .045; H.zieh = 17; }
  else if (a === 'flieger') { const q = sin(t * 3.3) * .24; L(-.5, 1.03, -.04); R(.5, 1.03, -.04); H.roll = q; H.neig = .16; H.nick = -.12; H.tief = .04; H.dreh = q * .4; }
  else if (a === 'breit') { L(-.44, 1.16, .2); R(.44, 1.16, .2); H.neig = .04; H.nick = -.1; H.tief = .03; }
  else if (a === 'zeig') { S(s, .2, 1.52, .08); S(-s as 1, -.04, 1.06, .17); H.neig = -.14; H.nick = -.32; H.seit = s * .05; H.roll = s * .06; }
  else if (a === 'kopf') { L(-.15, 1.42, -.02); R(.15, 1.42, -.02); H.neig = .1; H.nick = .22; H.blick = sin(t * 2.4 + n) * .24; H.zieh = 9; }
  else if (a === 'warum') { const u = sin(t * 3.2 + n); L(-.36, .92 + u * .06, .24); R(.36, .92 + u * .06, .24); H.nick = -.06; H.blick = u * .35; H.neig = .06; H.zieh = 9; }
  else if (a === 'huefte') { L(-.23, .8, .02); R(.23, .8, .02); H.nick = .34; H.neig = .12; H.zieh = 7; H.seit = (n % 2 ? -1 : 1) * .05; }
  else if (a === 'stuetz') { L(-.17, .5, .17); R(.17, .5, .17); H.welt = { [-1]: 1, 1: 1 }; H.neig = .72 + sin(t * 3.4) * .03; H.nick = .1; H.tief = .1; H.zieh = 9; H.blick = sin(t * 1.9 + n) * .12; H.seit = 0; }
  else if (a === 'knien') { L(-.17, .4, .16); R(.17, .4, .16); H.welt = { [-1]: 1, 1: 1 }; H.knie = 1; H.neig = .34 + sin(t * 3.4) * .03; H.nick = .42; H.zieh = 9; H.seit = 0; }
  else if (a === 'abwinken') { const u = (t * .95 + n * .13) % 1, z = ss(u, .2, .5); S(s, lerp(.2, .36, z), lerp(1.28, .66, z), lerp(.2, .12, z)); S(-s as 1, .2, .64, .05); H.dreh = s * lerp(-.18, .3, z); H.neig = .06 + z * .1; H.nick = .12; H.blick = -s * .3; H.zieh = 15; }
  else { L(-.19, .62, .06); R(.19, .62, .06); H.nick = .42; H.neig = .2; H.zieh = 6; }
  return H;
}
/** Reihum, für die Siegerehrung */
export const reihum = (t: number, n: number): Art => (['freude', 'klatschen', 'faust', 'winken'] as const)[(Math.floor(t / 2.8 + n * .4) + n) % 4];
const mische = (a: Drei, b: Drei, w: number): Drei => [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)], NUM = ['neig', 'roll', 'dreh', 'nick', 'blick', 'tief', 'seit', 'knie', 'luft'] as const;
const blende = (a: Haltung, b: Haltung, w: number): Haltung => { const o = { ...a, h: { ...a.h }, welt: { ...a.welt } }; for (const k of NUM) o[k] = lerp(a[k], b[k], w); for (const s of [-1, 1] as const) { o.h[s] = mische(a.h[s], b.h[s], w); o.welt[s] = lerp(a.welt[s], b.welt[s], w); } o.zieh = lerp(a.zieh, b.zieh, w); return o; };
type Treffen = 'sprung' | 'rutschen' | 'abklatschen' | 'faust'; const ARTEN: Treffen[] = ['sprung', 'rutschen', 'abklatschen', 'faust'];
interface Verlierer { r: Rolle; /** 0 sinkt zusammen, 1 tröstet, 2 winkt ab, 3 Torwart, 4 geht allein */ i: number; x: number; z: number; /** geglättete Laufrichtung */ rx: number; rz: number; head: number; um: number; s: number; da: boolean; los: number }
interface Rolle { p: Player; k: Kid; nr: number }
/** Zwei Kinder treffen sich: t < 0 = noch unterwegs, sonst Sekunden seit der Begegnung */
interface Paar { t: number; w: number; d: number; x: number; z: number; alt: number }

export class Jubel {
  /** dorthin läuft der Schütze; blick = Mitte des Geschehens für die Kamera */
  mitte = new THREE.Vector3(); blick = new THREE.Vector3(); treffen: Treffen = 'sprung'; /** es hat geklatscht: für den Ton */ patsch = 0;
  private folge = Math.random() * 4 | 0; private war = ''; private R: Rolle[] = []; private H = new Map<number, Haltung>(); private t = 0; private P: Paar[] = []; private kn = -1; private ring = -1; private rw = 0; private rc = new THREE.Vector3(); private dir = 0; private sp = -1; private arm = 0;
  constructor(private kids: Kid[]) {}
  haltung(id: number) { return this.H.get(id) ?? null; }
  /** jedes Bild vor m.step: setzt die Ziele der Kinder (Player.fest) und ihre Haltung */
  tick(m: Match, dt: number) {
    this.H.clear(); this.patsch = 0; this.t += dt; const d = m.mode;
    if (d !== 'net' && d !== 'banner' && d !== 'end') { if (this.war) { this.war = ''; for (const p of m.pl) p.fest = null; } if (d === 'pen') this.elfer(m); return; }
    const team = d === 'end' ? m.final[0] >= m.final[1] ? 0 : 1 : m.scorer; if (!this.war || d === 'end' && this.war !== 'end') this.los(m, team, d === 'end'); this.war = d; this.arm += dt;
    if (d === 'end') this.sieg(dt); else this.tor(dt); this.verlierer(dt);
    const [S, A] = this.R, L = this.ring < 0 || d === 'end' ? null : this.R.slice(0, 3), mid = (k: 'x' | 'z') => L ? L.reduce((q, r) => q + r.p.p[k], 0) / L.length : lerp(S.p.p[k], A.p.p[k], .35); this.blick.lerp(d === 'end' && this.ring >= 0 ? this.rc : new THREE.Vector3(mid('x'), 0, mid('z')), 1 - Math.exp(-dt * 4));
  }
  private los(m: Match, team: number, ende: boolean) {
    const b = m.ball.p, L = m.pl.filter(p => p.team === team), feld = L.filter(p => !p.gk), S = m.shooter?.team === team && !m.shooter.gk ? m.shooter : [...feld].sort((a, c) => a.p.distanceTo(b) - c.p.distanceTo(b))[0], A = feld.filter(p => p !== S).sort((a, c) => a.p.distanceTo(S.p) - c.p.distanceTo(S.p));
    if (ende) m.owner = m.target = null; this.R = [S, ...A, L.find(p => p.gk)!].map((p, nr) => ({ p, k: this.kids[p.id], nr })); this.treffen = ARTEN[this.folge++ % 4]; if (this.treffen === 'rutschen' && PITCH.boden === 'pflaster') this.treffen = ARTEN[this.folge++ % 4]; // auf Pflaster rutscht man nicht auf den Knien
    const s = Math.sign(S.p.x) || 1; this.mitte.set(ende ? clamp(S.p.x * .5, -5, 5) : clamp(S.p.x - s * 3, 4 - PITCH.x, PITCH.x - 4), 0, ende ? clamp(S.p.z * .4, -1.5, 1.5) : clamp(S.p.z + (S.p.z > 1.5 ? -2.4 : S.p.z < -2.5 ? 2 : 2.6), 3.2 - PITCH.z, PITCH.z - 3.4));
    this.P = [0, 1].map(() => ({ t: -1, w: 0, d: 1, x: 0, z: 0, alt: -1 })); this.kn = this.ring = this.sp = -1; this.arm = this.dir = 0; this.blick.copy(S.p); for (const p of m.pl) p.fest = null; this.traurig(m, team);
  }
  private geh(r: Rolle, x: number, z: number, head: number, v = 4, zug = 5, fix = false) { const X = PITCH.x - .6, Z = PITCH.z - .4; r.p.fest = { x: clamp(x, -X, X), z: clamp(z, -Z, Z), head, v, zug, fix }; }
  /** auf jemanden zulaufen, kurz vor ihm stehen bleiben */
  private zu(r: Rolle, o: Rolle, v: number, ab = .5) { const dx = r.p.p.x - o.p.p.x, dz = r.p.p.z - o.p.p.z, d = Math.hypot(dx, dz) || 1; this.geh(r, o.p.p.x + dx / d * ab, o.p.p.z + dz / d * ab, Math.atan2(-dx, -dz), v); return d; }
  /** Weltpunkt in Körperkoordinaten */
  private bei(r: Rolle, x: number, y: number, z: number): Drei { const p = r.p, f = sin(p.head), c = cos(p.head), dx = x - p.p.x, dz = z - p.p.z, s = r.k.mass; return [(dx * c - dz * f) / s, y / s, (dx * f + dz * c) / s]; }
  /** Schulter an Schulter: Hand s um den Rücken von o, mit Klopfen; y = Höhe dort */
  private um(r: Rolle, o: Rolle, s: -1 | 1, y: number, w: number, H: Haltung, klopf = 1, breit = .1) {
    const q = this.bei(r, o.p.p.x, 0, o.p.p.z), l = Math.hypot(q[0], q[2]) || 1; w *= 1 - ss(l, .95, 1.5); if (w <= 0) return; const kl = klopf * Math.max(0, sin(this.t * 10 + r.nr * 2)) * .05; const z: Drei = [q[0] + q[0] / l * (.07 - kl) + s * breit, y, q[2] + q[2] / l * (.07 - kl)]; H.h[s] = mische(H.h[s], z, w); H.welt[s] = lerp(H.welt[s], 1, w); H.zieh = lerp(H.zieh, 16, w);
  }
  private druecken(a: Rolle, b: Rolle, w: number, H: Haltung[], stark = 1) { const v = sin(this.t * 2.7) * w * stark; for (const [r, o, h] of [[a, b, H[0]], [b, a, H[1]]] as const) { const g = r === a ? 1 : -1; this.um(r, o, 1, 1.18, w, h, 1, .12); this.um(r, o, -1, .97, w, h, .4, .14); h.neig = lerp(h.neig, .1, w); h.nick = lerp(h.nick, .1, w); h.roll = lerp(h.roll, g * v * .09, w); h.seit = lerp(h.seit, g * v * .05, w); h.tief = lerp(h.tief, .035 + .02 * sin(this.t * 5.4), w); h.dreh = lerp(h.dreh, 0, w); h.blick = lerp(h.blick, .25, w); } }
  /** Hand s holt aus und trifft zur Zeit tc die Hand des anderen */
  private patschen(a: Rolle, b: Rolle, s: -1 | 1, tc: number, c: Paar, H: Haltung[], hoch = 1.38) {
    const u = c.t; if (u < tc - .42 || u > tc + .5) return; const x = (a.p.p.x + b.p.p.x) / 2, z = (a.p.p.z + b.p.p.z) / 2, y = hoch * (a.k.mass + b.k.mass) / 2, aus = ss(u, tc - .42, tc - .16), hin = ss(u, tc - .17, tc - .01), weg = ss(u, tc + .05, tc + .5);
    [a, b].forEach((r, i) => { const h = H[i], ruhe = h.h[s]; let q = mische(ruhe, [s * .32, hoch - .02, -.16], aus); q = mische(q, this.bei(r, x, y, z), hin); h.h[s] = mische(q, [s * .24, 1.2, .12], weg); h.welt[s] = ss(u, tc - .34, tc - .14) * (1 - weg); h.zieh = lerp(90, 13, weg); h.dreh += s * (.4 * aus * (1 - hin) - .3 * hin * (1 - weg)); h.neig += .16 * hin * (1 - weg) - .1 * aus * (1 - hin); h.tief += .04 * aus * (1 - hin); h.nick = -.08; });
    if (c.alt < tc && u >= tc) this.patsch = 1;
  }
  /** zwei laufen aufeinander zu; ab der Begegnung läuft die Uhr */
  private treff(a: Rolle, b: Rolle, c: Paar, dt: number, nah = 1.05) { c.alt = c.t; if (c.t >= 0) { c.t += dt; return true; } const dx = a.p.p.x - b.p.p.x, dz = a.p.p.z - b.p.p.z, d = Math.hypot(dx, dz); if (d < nah) { c.t = 0; c.w = Math.atan2(dx, dz); c.d = d; c.x = b.p.p.x; c.z = b.p.p.z; } return false; }
  /** a springt b in die Arme, b wirbelt ihn herum und setzt ihn ab (2 s) */
  private sprung(a: Rolle, b: Rolle, c: Paar, H: Haltung[]) {
    const u = c.t, w = c.w + PI * 2.3 * ss(u, .12, 1.75), ab = ss(u, 1.45, 1.8), eng = lerp(c.d, .37, ss(u, 0, .22)), hoch = ss(u, 0, .16) * (1 - ab), X = c.x + sin(c.w) * .12 * ss(u, 0, .3), Z = c.z + cos(c.w) * .12 * ss(u, 0, .3);
    this.geh(b, X, Z, w, 3, 5, true); this.geh(a, X + sin(w) * eng, Z + cos(w) * eng, w + PI, 3, 5, true); H[0] = haltung('breit', this.t, a.nr); H[1] = haltung('breit', this.t, b.nr); this.druecken(a, b, ss(u, .02, .2), H, ab);
    H[0].luft = hoch * (.25 + .07 * sin(clamp(u / .5, 0, 1) * PI) + .02 * sin(u * 9)); H[0].neig = lerp(H[0].neig, .02, hoch); const f = ss(u, .5, .75) * (1 - ss(u, 1.35, 1.6)); H[0].h[1] = mische(H[0].h[1], [.26 + sin(u * 11) * .05, 1.5, -.02], f); H[0].welt[1] *= 1 - f; H[0].nick = lerp(H[0].nick, -.35, f);
    H[1].neig = lerp(H[1].neig, -.2, hoch); H[1].tief += .09 * sin(clamp(u / .35, 0, 1) * PI) + .06 * sin(clamp((u - 1.5) / .4, 0, 1) * PI); H[1].seit = sin(u * 9) * .05 * hoch; H[1].nick = lerp(H[1].nick, -.12, hoch);
  }
  /** Kreis: Arme über die Schultern, der ganze Kreis dreht sich mit Schritten und wiegt; dann Arme hoch. Danach Arm in Arm */
  private kreis(L: Rolle[], g: number, H: Haltung[], lang: number) {
    const n = L.length, r = n === 2 ? .27 : n === 3 ? .39 : .47, w0 = ss(g, 0, .45), los = ss(g, lang, lang + .25), puls = sin(g * 5.2), C = this.rc;
    L.forEach((q, i) => { const w = this.rw + i * PI * 2 / n + g * .75, h = H[i], x = C.x + sin(w) * r, z = C.z + cos(w) * r; this.geh(q, x, z, w + PI, 5.4, 7); const o = L.filter(e => e !== q).map(e => ({ e, x: this.bei(q, e.p.p.x, 0, e.p.p.z)[0] })).sort((a, b) => a.x - b.x), wd = w0 * (1 - los); this.um(q, o[0].e, n === 2 ? 1 : -1, 1.13, wd, h, 0, n === 2 ? .12 : -.03); this.um(q, o[o.length - 1].e, n === 2 ? -1 : 1, n === 2 ? 1 : 1.13, wd, h, 0, n === 2 ? .12 : .03);
      h.neig = lerp(h.neig, .24 + puls * .07, wd); h.nick = lerp(h.nick, .12 - puls * .08, wd); h.tief = lerp(h.tief, .06 + puls * .035, wd); h.roll = lerp(h.roll, sin(g * 2.6) * .07, wd); h.seit = lerp(h.seit, sin(g * 2.6) * .05, wd); h.dreh = lerp(h.dreh, 0, wd); });
  }
  private reihe(L: Rolle[], w: number, H: Haltung[]) { L.forEach((r, i) => { const h = H[i], v = sin(this.t * 2.6); if (L[i + 1]) this.um(r, L[i + 1], 1, 1.14, w, h, 0, -.02); if (L[i - 1]) this.um(r, L[i - 1], -1, 1.14, w, h, 0, .02); h.seit = lerp(h.seit, v * .06, w); h.roll = lerp(h.roll, v * .08, w); h.tief = lerp(h.tief, .02 + .03 * (1 - Math.abs(v)), w); h.neig = lerp(h.neig, -.04, w); h.nick = lerp(h.nick, -.1, w); h.dreh *= 1 - w; }); }
  private tor(dt: number) {
    const [S, A, B, K] = this.R, t = this.t, a = this.arm, M = this.mitte, c = this.P[0], V = this.treffen, dm = Math.hypot(S.p.p.x - M.x, S.p.p.z - M.z), hin = Math.atan2(M.x - S.p.p.x, M.z - S.p.p.z), H = [haltung(a < .35 ? 'schrei' : V === 'faust' ? 'zeig' : 'flieger', t, 0), haltung('renn', t, 1), haltung('renn', t, 2)]; let fertig = 0;
    // Torwart: Faust, ein paar Schritte heraus, dann Applaus für die anderen
    const sk = -Math.sign(K.p.home[0]) || 1; this.geh(K, clamp(K.p.home[0] + sk * 3, -PITCH.x, PITCH.x), K.p.home[2 - 1] || 0, sk * PI / 2, a < .5 ? 0 : 3.4, 3); this.H.set(K.p.id, haltung(a < 1.6 ? 'faust' : a < 3 ? 'freude' : 'klatschen', t, 3));
    if (this.ring < 0) {
      this.zu(B, S, 6.4, 1.1); if (V !== 'rutschen') this.zu(A, S, 6.6, .5);
      if (V === 'sprung' || V === 'abklatschen') { const d = Math.hypot(S.p.p.x - A.p.p.x, S.p.p.z - A.p.p.z), w = a > .7 && (d < 4.5 || dm < .8); if (w) { this.zu(S, A, 5, .5); if (d < 2.6) { H[0] = blende(H[0], haltung('breit', t, 0), 1 - ss(d, 1.7, 2.6)); H[1] = blende(H[1], haltung('breit', t, 1), 1 - ss(d, 1.7, 2.6)); } } else this.geh(S, M.x, M.z, hin, a < .3 ? 3 : 5.6); }
      if (V === 'sprung') { if (this.treff(S, A, c, dt, 1.1)) { this.sprung(S, A, c, H); H[2] = haltung(c.t % 2 < 1 ? 'freude' : 'klatschen', t, 2); if (c.t > 1.9) fertig = 1; } }
      else if (V === 'abklatschen') { if (this.treff(S, A, c, dt, .85)) { const u = c.t, eng = ss(u, 1.15, 1.4), d = lerp(.64, .38, eng); if (u < 1.35) { H[0] = haltung('breit', t, 0); H[1] = haltung('breit', t, 1); for (const h of [H[0], H[1]]) { h.h = { [-1]: [-.26, 1.14, .2], 1: [.26, 1.14, .2] }; } } else { H[0] = haltung('breit', t, 0); H[1] = haltung('breit', t, 1); }
          this.geh(A, c.x, c.z, c.w, 3, 8); this.geh(S, c.x + sin(c.w) * d - cos(c.w) * eng * .1, c.z + cos(c.w) * d + sin(c.w) * eng * .1, c.w + PI, 3, 8); this.patschen(S, A, 1, .6, c, H); this.patschen(S, A, -1, 1.03, c, H); this.druecken(S, A, ss(u, 1.3, 1.6), H); H[2] = haltung('klatschen', t, 2); if (u > 2.5) fertig = 1; } }
      else if (V === 'rutschen') { // anlaufen, auf den Knien rutschen, Arme auseinander; die anderen stürzen sich auf ihn
        if (this.kn < 0) { this.geh(S, M.x, M.z, hin, 6.4); this.zu(A, S, 6.2, 1.3); if (a > .7 && (dm < 2.1 || a > 2.2)) { this.kn = 0; this.dir = S.p.speed > .5 ? Math.atan2(S.p.v.x, S.p.v.z) : hin; c.x = S.p.p.x + sin(this.dir) * 2.3; c.z = S.p.p.z + cos(this.dir) * 2.3; } }
        else { const u = this.kn += dt, auf = c.t < 0 ? 0 : ss(c.t, 1.5, 2.1); this.geh(S, c.x, c.z, this.dir, 6.4, 2.6); const h = H[0] = blende(haltung('flieger', t, 0), haltung(u % 1.6 < .8 ? 'schrei' : 'freude', t, 0), ss(u, .55, .85)); h.knie = ss(u, 0, .2) * (1 - auf); h.neig = lerp(-.42, -.24, ss(u, .3, .9)) * (1 - auf) + .06 * auf; h.nick = -.3 * (1 - auf); h.roll *= .4; h.tief = .12 * sin(auf * PI); h.seit = 0;
          for (const [r, s] of [[A, 1], [B, -1]] as const) { const x = c.x + cos(this.dir) * s * .42 - sin(this.dir) * .05, z = c.z - sin(this.dir) * s * .42 - cos(this.dir) * .05, d = Math.hypot(r.p.p.x - x, r.p.p.z - z), w = u > .5 ? 1 - ss(d, .2, .75) : 0; this.geh(r, u < .5 ? S.p.p.x + cos(this.dir) * s * 1.2 : x, u < .5 ? S.p.p.z - sin(this.dir) * s * 1.2 : z, Math.atan2(S.p.p.x - r.p.p.x, S.p.p.z - r.p.p.z), 6); const q = H[r.nr]; this.um(r, S, 1, lerp(.84, 1.15, auf), w, q); this.um(r, S, -1, lerp(.72, 1, auf), w, q, .5); q.neig = lerp(q.neig, .62 * (1 - auf) + .1, w); q.tief = lerp(q.tief, .2 * (1 - auf) + .03, w); q.nick = lerp(q.nick, .2, w); if (r === A && w > .5 && c.t < 0) c.t = 0; }
          if (c.t >= 0) { c.t += dt; const e = ss(c.t, .1, .4); this.um(S, A, -1, .95, e * .0 + auf, h); if (c.t > 2.2) fertig = 1; } } }
      else { // ein Luftsprung mit Faust, dann fallen ihm alle um den Hals
        if (this.sp < 0) { this.geh(S, M.x, M.z, hin, a < .3 ? 3 : 5.8); if (a > .6 && (dm < .5 || a > 2)) this.sp = 0; if (c.t < 0) this.zu(A, S, 5.6, 1.6); }
        else { const u = this.sp += dt, l = clamp((u - .22) / .56, 0, 1), dr = Math.atan2(A.p.p.x - S.p.p.x, A.p.p.z - S.p.p.z); this.geh(S, M.x, M.z, u < .8 ? S.p.head : dr, 3); const h = H[0] = blende(haltung('faust', 0, 0), haltung('breit', t, 0), ss(u, .95, 1.25)); if (u < .95) { h.h = { [-1]: [-.3, lerp(.85, 1.05, l), lerp(-.2, .12, l)], 1: mische([.26, .75, -.12], [.13, 1.56, .08], ss(u, .16, .36)) }; h.neig = lerp(.34, -.16, ss(u, .14, .32)); h.nick = -.28 * ss(u, .15, .35); h.dreh = lerp(-.3, .25, ss(u, .16, .4)); h.zieh = 24; } h.tief = .2 * ss(u, 0, .14) * (1 - ss(u, .15, .25)) + .15 * ss(u, .76, .84) * (1 - ss(u, .86, 1.2)); h.luft = 4 * .3 * l * (1 - l);
          if (u > .85) this.zu(A, S, 5.6, .37); if (u > .8 && this.treff(S, A, c, dt, .75)) { this.druecken(S, A, ss(c.t, 0, .25), H, 1.4); this.zu(B, S, 5, .46); const d = Math.hypot(B.p.p.x - S.p.p.x, B.p.p.z - S.p.p.z), w = 1 - ss(d, .5, .85); this.um(B, S, 1, 1.18, w, H[2]); this.um(B, A, -1, 1.12, w, H[2]); H[2].neig = lerp(H[2].neig, .2, w); if (c.t > 1.5) fertig = 1; } } }
      if (fertig) { const L = [S, A, B]; this.ring = 0; this.rc.set((S.p.p.x + A.p.p.x) / 2, 0, (S.p.p.z + A.p.p.z) / 2); this.rw = Math.atan2(S.p.p.x - this.rc.x, S.p.p.z - this.rc.z); const wa = wrap(Math.atan2(A.p.p.x - this.rc.x, A.p.p.z - this.rc.z) - this.rw); this.R = [L[0], ...(wa > 0 ? [L[1], L[2]] : [L[2], L[1]]), K]; }
    } else { const g = this.ring += dt, L = this.R.slice(0, 3), E = 1.7; this.kreis(L, g, H, E); const w = ss(g, E, E + .25), heim = ss(g, E + .75, E + 1.3);
      if (g > E + .5 && this.sp !== -2) { this.sp = -2; [...L].sort((a, b) => a.p.p.z - b.p.p.z).forEach((r, i) => { this.pl[r.nr] = i; }); } const platz = L.map(r => this.pl[r.nr]);
      L.forEach((r, i) => { if (g > E) { const j = haltung(g < E + .7 ? 'freude' : (['winken', 'faust', 'klatschen'] as const)[i], t, r.nr); H[i] = blende(H[i], j, w); } if (g > E + .7) { const s = -Math.sign(L[0].p.home[0] || (L[0].p.team ? 1 : -1)); this.geh(r, r.p.p.x - s * 3, clamp(this.rc.z + (platz[i] - 1) * .62, 2 - PITCH.z, PITCH.z - 2), -s * PI / 2, 1.7 * heim + .3); } }); if (g > E + .9) { const e = ss(g, E + .9, E + 1.4), x = L[Math.max(0, platz.indexOf(1))], y = L[Math.max(0, platz.indexOf(0))], q = this.bei(x, y.p.p.x, 0, y.p.p.z)[0] > 0 ? 1 : -1; this.um(x, y, q as 1, 1.16, e, H[L.indexOf(x)], 0, 0); } }
    [0, 1, 2].forEach(i => this.H.set(this.R[i].p.id, H[i]));
  }
  private sieg(dt: number) { // Schlusspfiff: einer springt dem anderen in die Arme, Torwart und Vierter klatschen sich ab; danach alle im Kreis und zuletzt Arm in Arm
    const [S, A, B, K] = this.R, t = this.t, a = this.arm, [c, e] = this.P, H = [haltung('schrei', t, 0), haltung('renn', t, 1), haltung('renn', t, 2), haltung('renn', t, 3)];
    if (this.ring < 0) {
      if (a < .4) this.geh(S, S.p.p.x, S.p.p.z, S.p.head, 0); else { H[0] = haltung('breit', t, 0); this.zu(S, A, 3.6, .5); } this.zu(A, S, 6, .5); this.zu(B, K, 5.6, .55); this.zu(K, B, 5.6, .55);
      if (this.treff(S, A, c, dt, 1.1)) { const q = [H[1], H[0]]; this.sprung(A, S, { ...c, w: c.w + PI, x: S.p.p.x, z: S.p.p.z, ...this.anker(c, S) }, q); H[1] = q[0]; H[0] = q[1]; }
      if (this.treff(B, K, e, dt, .85)) { const u = e.t, eng = ss(u, 1.15, 1.4), d = lerp(.64, .38, eng), q = [haltung('breit', t, 2), haltung('breit', t, 3)]; this.geh(K, e.x, e.z, e.w, 3, 8); this.geh(B, e.x + sin(e.w) * d, e.z + cos(e.w) * d, e.w + PI, 3, 8); this.patschen(B, K, 1, .6, e, q); this.patschen(B, K, -1, 1.03, e, q); this.druecken(B, K, ss(u, 1.3, 1.6), q); [H[2], H[3]] = q; }
      if (c.t > 2) { this.sp = this.sp < 0 ? 0 : this.sp + dt; H[0] = haltung('freude', t, 0); H[1] = haltung('faust', t, 1); this.geh(S, this.ax, this.az, 0, 2); this.geh(A, this.ax + .7, this.az - .1, 0, 2); if (e.t > 2.2 || this.sp > 1.4) { this.ring = 0; this.rc.set(clamp(this.ax + .3, -PITCH.x + 3, PITCH.x - 3), 0, clamp(this.az, 3 - PITCH.z, PITCH.z - 3)); const ord = this.R.map(r => ({ r, w: Math.atan2(r.p.p.x - this.rc.x, r.p.p.z - this.rc.z) })).sort((x, y) => x.w - y.w); this.rw = ord[0].w; this.R = ord.map(o => o.r); } }
    } else { const g = this.ring += dt, E = 3, r = ss(g, E + .9, E + 1.5); const L = this.R; if (g < E + .5) { this.kreis(L, g, H, E); L.forEach((_, i) => { H[i] = blende(H[i], haltung('freude', t, i), ss(g, E, E + .3)); }); } else { if (this.kn < 0) { this.kn = 0; this.R = [...L].sort((x, y) => x.p.p.x - y.p.p.x); } this.R.forEach((q, i) => { this.geh(q, this.rc.x + (i - 1.5) * .5, this.rc.z, 0, 2.2); H[i] = haltung(i === 0 || i === 3 ? 'winken' : 'freude', t, i === 0 ? 1 : 0); }); this.reihe(this.R, r, H); } }
    this.R.forEach((r, i) => this.H.set(r.p.id, H[i]));
  }
  /** fester Punkt für den, der auffängt */
  private anker(c: Paar, r: Rolle) { if (c.alt < 0 || this.dir === 0) { this.dir = 1; this.ax = r.p.p.x; this.az = r.p.p.z; } return { x: this.ax, z: this.az }; }
  private pl = [0, 1, 2, 3]; private ax = 0; private az = 0;
  /** die anderen: einer sinkt zusammen, ein zweiter kommt und legt ihm den Arm um, der dritte winkt ab; dann trotten sie heim. Jeder behält Ziel und Laufrichtung (V), nichts wird je Bild neu entschieden */
  private V: Verlierer[] = [];
  private traurig(m: Match, team: number) {
    const b = m.ball.p, L = m.pl.filter(p => p.team !== team), feld = L.filter(p => !p.gk).sort((a, c) => a.p.distanceTo(b) - c.p.distanceTo(b)), [A, ...rest] = feld; rest.sort((a, c) => a.p.distanceTo(A.p) - c.p.distanceTo(A.p));
    this.V = [A, ...rest, L.find(p => p.gk)!].map((p, i) => ({ r: { p, k: this.kids[p.id], nr: p.id }, i, x: p.home[0] * .8, z: p.home[1], rx: sin(p.head) * .3, rz: cos(p.head) * .3, head: p.head, um: 0, s: 1, da: false, los: 0 })); const [a, c] = this.V; if (a.r.p.p.distanceTo(c.r.p.p) > 7.5) c.i = 4; c.s = this.bei(a.r, c.r.p.p.x, 0, c.r.p.p.z)[0] < 0 ? -1 : 1;
  }
  private steh(v: Verlierer) { this.geh(v.r, v.r.p.p.x, v.r.p.p.z, v.head, 0); }
  /** gemächlich zum Ziel, in weichem Bogen um die Jubelnden */
  private trott(v: Verlierer, dt: number, tempo: number) {
    const p = v.r.p, dx = v.x - p.p.x, dz = v.z - p.p.z, d = Math.hypot(dx, dz) || 1, gx = p.p.x - this.blick.x, gz = p.p.z - this.blick.z, g = Math.hypot(gx, gz) || 1; if (v.da) return this.geh(v.r, v.x, v.z, v.head, .6, 1.2);
    if (d < .5 || g < 4 && Math.hypot(v.x - this.blick.x, v.z - this.blick.z) < 3 && v.los > 1) { v.da = true; v.x = p.p.x + v.rx * .3; v.z = p.p.z + v.rz * .3; v.head = Math.atan2(v.rx, v.rz); return; } // da, oder der Platz ist belegt: stehen bleiben
    if (!v.los) v.um = dx * gz - dz * gx > 0 ? 1 : -1; v.los += dt; const n = 1 - ss(g, 2.2, 4.4), e = 1 - Math.exp(-dt * 2.4); let x = dx / d + (gx / g * 1.1 + gz / g * v.um * .9) * n, z = dz / d + (gz / g * 1.1 - gx / g * v.um * .9) * n; const l = Math.max(1, Math.hypot(x, z)); x /= l; z /= l;
    v.rx = lerp(v.rx, x, e); v.rz = lerp(v.rz, z, e); const q = Math.hypot(v.rx, v.rz); if (q > .3) v.head = Math.atan2(v.rx, v.rz); this.geh(v.r, p.p.x + v.rx * 1.6, p.p.z + v.rz * 1.6, v.head, tempo * Math.min(1, q) * ss(v.los, -.3, .8), 3);
  }
  private verlierer(dt: number) {
    const t = this.t * .6, [A, C] = this.V, weich = PITCH.boden !== 'pflaster', H = new Map<Verlierer, Haltung>(), trost = C.i === 1, dAC = Math.hypot(A.r.p.p.x - C.r.p.p.x, A.r.p.p.z - C.r.p.p.z), heim = this.arm > (trost ? dAC < .8 ? 3.1 : 3.9 : 2.7);
    for (const v of this.V) { const a = this.arm - (v.r.nr % 4) * .09, n = v.r.nr; let art: Art;
      if (v.i === 0) { art = a < .3 ? 'warum' : 'haengt'; if (heim) this.trott(v, dt, 1.15); else this.steh(v); }
      else if (v.i === 1) { art = a < 1.15 ? 'kopf' : 'haengt'; // zum anderen hin und an seiner Seite mit zurück
        if (a < 1) this.steh(v); else { const h = A.head, x = A.r.p.p.x + cos(h) * v.s * .5, z = A.r.p.p.z - sin(h) * v.s * .5, d = Math.hypot(x - v.r.p.p.x, z - v.r.p.p.z); this.geh(v.r, x, z, d > .8 ? Math.atan2(x - v.r.p.p.x, z - v.r.p.p.z) : h, 2.7, 2.6); } }
      else if (v.i === 2) { art = a < .25 ? 'warum' : a < 1.2 ? 'abwinken' : a < 2 || v.da ? 'huefte' : 'haengt'; if (a < 1.7) this.steh(v); else this.trott(v, dt, 1.3); }
      else if (v.i === 4) { art = a < 1.3 ? 'kopf' : v.da ? 'huefte' : 'haengt'; if (a < 1.5) this.steh(v); else this.trott(v, dt, 1.2); }
      else { art = a < 2.6 ? 'stuetz' : a < 4 ? 'warum' : 'huefte'; this.steh(v); }
      let h = haltung(art, t, n); if (v.i === 0) h = blende(h, haltung(weich ? 'knien' : 'stuetz', t, n), ss(a, .3, .85) * (1 - ss(a, 2.1, 2.95))); const s = ss(v.r.p.speed, .2, 1.1); h.roll *= .5; h.seit *= 1 - s; if (art === 'haengt') { const u = cos(v.r.k.phase * PI * 2) * .1 * s; h.h[1][2] += u; h.h[-1][2] -= u; } H.set(v, h); }
    if (trost) { const w = ss(this.arm, 1.6, 2.1) * (1 - ss(dAC, .6, .95)), q = H.get(C)!, kn = A.r.k.pose?.knie ?? 0; this.um(C.r, A.r, -C.s as 1, lerp(1.13, .86, kn), w, q, .7); q.neig = lerp(q.neig, .12 + .3 * kn, w); q.blick = lerp(q.blick, -C.s * .35, w); q.nick = lerp(q.nick, .22, w); const h = H.get(A)!; h.nick = lerp(h.nick, .28, w * .8); }
    this.V.forEach(v => this.H.set(v.r.p.id, H.get(v)!));
  }
  private elfer(m: Match) { const P = m.pen!; if (P.phase !== 'fertig' || P.t < .2) return; const team = P.ok ? P.team : 1 - P.team; for (const p of m.pl) { if (p.diveT >= 0) continue; const dran = p === P.shooter || p === P.keeper; this.H.set(p.id, p.team === team ? haltung(dran ? P.t < .75 ? 'schrei' : 'faust' : p.id % 2 ? 'freude' : 'klatschen', this.t, p.id) : haltung(dran ? 'kopf' : p.id % 2 ? 'haengt' : 'kopf', this.t, p.id)); } }
}
