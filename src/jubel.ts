// Torjubel und Siegerjubel: die Kinder laufen zusammen, klatschen ab, umarmen sich oder stecken die Köpfe im Kreis zusammen. Danach ein Gruß Arm in Arm. Niemand hüpft auf der Stelle.
import * as THREE from 'three';
import { PITCH } from './paint';
import type { Match, Player } from './match';
import type { Kid } from './kid';
export type Drei = [number, number, number];
/** Haltung des Oberkörpers in Modellkoordinaten; h = Ziel der Hände (y nach oben, z nach vorn), tief = in die Knie, zieh = wie schnell die Hände folgen */
export interface Haltung { h: Record<-1 | 1, Drei>; neig: number; roll: number; dreh: number; nick: number; blick: number; tief: number; zieh: number }
export type Art = 'freude' | 'faust' | 'klatschen' | 'winken' | 'flieger' | 'breit';
const { lerp, clamp, smoothstep: ss } = THREE.MathUtils, PI = Math.PI, sin = Math.sin;
export function haltung(a: Art, t: number, n = 0): Haltung {
  const w = sin(t * 2.3 + n * 1.7), H: Haltung = { h: { [-1]: [-.36, 1.43, .04], 1: [.36, 1.43, .04] }, neig: -.06, roll: w * .05, dreh: 0, nick: -.14, blick: 0, tief: .02 + .015 * sin(t * 4.6 + n * 1.7), zieh: 12 };
  if (a === 'freude') { const q = sin(t * 4.6 + n) * .035; H.h = { [-1]: [-.36 + w * .04, 1.43 + q, .04], 1: [.36 + w * .04, 1.43 - q, .04] }; }
  else if (a === 'faust') { const u = (t * 1.05 + n * .37) % 1, z = ss(u, 0, .3) * (1 - ss(u, .42, .62)), s = n % 2 ? -1 : 1; H.h = { [-s]: [-s * .2, .97, .2], [s]: [s * .2, lerp(1.5, 1.08, z), lerp(.12, .24, z)] } as Haltung['h']; H.tief = .015 + z * .055; H.neig = z * .16 - .05; H.nick = z * .1 - .1; H.dreh = s * z * .12; H.zieh = 20; }
  else if (a === 'klatschen') { const o = .035 + .13 * Math.abs(sin(t * 5.4 + n)); H.h = { [-1]: [-o, 1.13, .31], 1: [o, 1.13, .31] }; H.zieh = 26; }
  else if (a === 'winken') { const s = n % 2 ? -1 : 1; H.h = { [-s]: [-s * .24, .82, .06], [s]: [s * (.3 + sin(t * 5.6) * .09), 1.45, .1] } as Haltung['h']; H.roll = -s * .06; H.nick = -.06; }
  else if (a === 'flieger') { const q = sin(t * 3.1) * .17; H.h = { [-1]: [-.5, 1.06 - q * .9, -.02], 1: [.5, 1.06 + q * .9, -.02] }; H.roll = q; H.neig = .12; H.nick = -.08; H.tief = .02; }
  else { H.h = { [-1]: [-.4, 1.2, .22], 1: [.4, 1.2, .22] }; H.neig = .05; H.roll = 0; }
  return H;
}
/** Reihum, für Siegerehrung und Schlussbild */
export const reihum = (t: number, n: number): Art => (['freude', 'klatschen', 'faust', 'winken'] as const)[(Math.floor(t / 2.8 + n * .4) + n) % 4];
const mische = (a: Drei, b: Drei, w: number): Drei => [lerp(a[0], b[0], w), lerp(a[1], b[1], w), lerp(a[2], b[2], w)];
type Treffen = 'abklatschen' | 'umarmen' | 'kreis';
interface Rolle { p: Player; k: Kid; nr: number }

export class Jubel {
  /** um diesen Punkt dreht sich alles; die Kamera schaut dorthin */
  mitte = new THREE.Vector3(); treffen: Treffen = 'abklatschen'; /** es hat geklatscht: für den Ton */ patsch = 0; private folge = Math.random() * 3 | 0; private war = ''; private R: Rolle[] = []; private H = new Map<number, Haltung>(); private t = 0; private alt = 0;
  constructor(private kids: Kid[]) {}
  haltung(id: number) { return this.H.get(id) ?? null; }
  /** Platz für die Kamera davor; im Hof steht dort sonst die Mauer */
  static abstand(hoch: boolean, alle = false) { return hoch ? alle ? 8.6 : 5.9 : 4.3; }
  /** jedes Bild vor m.step: setzt die Ziele der Kinder (Player.fest) und ihre Haltung */
  tick(m: Match, dt: number, hoch: boolean) {
    this.H.clear(); this.patsch = 0; this.t += dt; const d = m.mode;
    if (d !== 'net' && d !== 'banner' && d !== 'end') { if (this.war) { this.war = ''; for (const p of m.pl) p.fest = null; } if (d === 'pen') this.elfer(m); return; }
    const team = d === 'end' ? m.final[0] >= m.final[1] ? 0 : 1 : m.scorer;
    if (d === 'net') { if (this.war !== 'net') { this.war = 'net'; this.los(m, team, false, hoch); } return this.netz(m); }
    if (this.war !== d) { if (d === 'end' || this.war !== 'net') this.los(m, team, d === 'end', hoch); this.war = d; this.stell(m, team); this.alt = 0; }
    const u = m.modeT; if (d === 'end') this.sieg(u); else this.tor(u); this.alt = u;
  }
  private los(m: Match, team: number, ende: boolean, hoch: boolean) {
    const b = m.ball.p, L = m.pl.filter(p => p.team === team), feld = L.filter(p => !p.gk), S = m.shooter?.team === team && !m.shooter.gk && !ende ? m.shooter : [...feld].sort((a, c) => a.p.distanceTo(b) - c.p.distanceTo(b))[0], A = feld.filter(p => p !== S).sort((a, c) => a.p.distanceTo(S.p) - c.p.distanceTo(S.p));
    this.R = [S, ...A, L.find(p => p.gk)!].map((p, nr) => ({ p, k: this.kids[p.id], nr })); this.treffen = (['abklatschen', 'umarmen', 'kreis'] as const)[this.folge++ % 3];
    this.mitte.set(ende ? 0 : clamp(S.p.x * .8, 4.5 - PITCH.x, PITCH.x - 4.5), 0, clamp(ende ? 0 : S.p.z, 3.6 - PITCH.z, PITCH.z - .3 - Jubel.abstand(hoch)));
  }
  private netz(m: Match) { // während der Ball im Netz zappelt: losjubeln und zueinander laufen
    const M = this.mitte; this.R.forEach(({ p, nr }) => { if (p.gk) { p.fest = { x: p.p.x, z: p.p.z, head: p.head, v: 0 }; this.H.set(p.id, haltung('faust', this.t, nr)); return; } const w = Math.atan2(p.p.z - M.z, p.p.x - M.x), r = nr ? 2.6 : 1.6; p.fest = { x: M.x + Math.cos(w) * r, z: M.z + sin(w) * r, head: Math.atan2(-Math.cos(w), -sin(w)), v: 4.4 }; this.H.set(p.id, haltung(nr ? 'freude' : 'faust', this.t, nr)); });
  }
  private setz(p: Player, x: number, z: number, head: number) { p.p.set(x, 0, z); p.prev.copy(p.p); p.v.set(0, 0, 0); p.head = head; p.stun = p.fall = 0; p.slide = p.poke = p.diveT = p.auf = -1; p.dive = 0; p.air = p.kick = p.trick = null; }
  /** Schnitt der Kamera: alle stehen passend, Gegner sind aus dem Bild vorn verschwunden */
  private stell(m: Match, team: number) {
    const M = this.mitte, ende = this.war === 'end';
    for (const { p, nr } of this.R) { if (p.gk && !ende) continue; const [x, z] = ende ? [[-2.9, -.2], [1.5, .2], [2.9, -1], [-3.1, -.9]][nr] : [[-4.4, -.9], [3.9, .3], [3.1, -1.7]][nr]; this.setz(p, clamp(M.x + x, -PITCH.x + .5, PITCH.x - .5), M.z + z, x < 0 ? PI / 2 : -PI / 2); }
    if (ende) { m.owner = m.target = null; m.ball.p.set(M.x + 1.45, .11, M.z + .5); m.ball.prev.copy(m.ball.p); m.ball.v.set(0, 0, 0); } let n = 0; for (const p of m.pl) if (p.team !== team && Math.abs(p.p.x - M.x) < 4.4 && p.p.z > M.z - 2) { const s = n % 2 ? 1 : -1; this.setz(p, clamp(M.x + s * (2 + (n >> 1) * 1.1), -PITCH.x + .8, PITCH.x - .8), Math.max(M.z - 2.9 - n * .2, .5 - PITCH.z), s * .9); n++; }
  }
  private geh(r: Rolle, x: number, z: number, head: number, v = 4) { r.p.fest = { x: this.mitte.x + x, z: this.mitte.z + z, head, v }; }
  /** Weltpunkt in Körperkoordinaten */
  private bei(r: Rolle, x: number, y: number, z: number): Drei { const p = r.p, f = sin(p.head), c = Math.cos(p.head), dx = x - p.p.x, dz = z - p.p.z, s = r.k.mass; return [(dx * c - dz * f) / s, y / s, (dx * f + dz * c) / s]; }
  /** Hand s holt aus und trifft zur Zeit tc die Hand des anderen */
  private patschen(a: Rolle, b: Rolle, s: -1 | 1, tc: number, u: number, H: Haltung[], hoch = 1.36) {
    if (u < tc - .5 || u > tc + .45) return; const x = (a.p.p.x + b.p.p.x) / 2, z = (a.p.p.z + b.p.p.z) / 2, y = hoch * (a.k.mass + b.k.mass) / 2, aus = ss(u, tc - .5, tc - .16), hin = ss(u, tc - .15, tc), weg = ss(u, tc + .07, tc + .42);
    [a, b].forEach((r, i) => { const h = H[i], ruhe = h.h[s]; let q = mische(ruhe, [s * .26, hoch + .02, -.06], aus); q = mische(q, this.bei(r, x, y, z), hin); h.h[s] = mische(q, ruhe, weg); h.zieh = 70; h.neig += .1 * hin * (1 - weg) - .06 * aus * (1 - hin); h.dreh += s * .16 * aus * (1 - hin); h.nick = -.05; });
    if (this.alt < tc && u >= tc) this.patsch = 1;
  }
  /** Arme um den anderen: ein Arm über die Schulter, einer um die Seite, dazu Klopfen auf den Rücken */
  private arme(r: Rolle, o: Rolle, w: number, H: Haltung, s: -1 | 1, u: number) {
    const q = this.bei(r, o.p.p.x, 0, o.p.p.z), kl = Math.max(0, sin(u * 8.5 + r.nr)) * .045; H.h[s] = mische(H.h[s], [q[0] + s * .13, 1.2, q[2] + .1 - kl], w); H.h[-s as 1] = mische(H.h[-s as 1], [q[0] - s * .17, .96, q[2] + .07], w); H.neig = lerp(H.neig, .1, w); H.nick = lerp(H.nick, .06, w); H.roll = lerp(H.roll, sin(u * 2) * .045, w); H.tief = lerp(H.tief, .02, w); H.zieh = 14;
  }
  /** Arm in Arm nebeneinander, Blick zur Kamera; links und rechts außen winken */
  private reihe(L: Rolle[], w: number, u: number, H: Haltung[]) {
    if (w <= 0) return; L.forEach((r, i) => { const h = H[i], wo = (s: -1 | 1, o: Rolle | undefined): Drei => { if (!o) return i % 2 ? [s * (.3 + sin(u * 5.4) * .08), 1.45, .1] : haltung('faust', u, s > 0 ? 0 : 1).h[s]; const q = this.bei(r, o.p.p.x, 0, o.p.p.z); return [q[0] * .72, 1.13, -.1]; };
      h.h[1] = mische(h.h[1], wo(1, L[i + 1]), w); h.h[-1] = mische(h.h[-1], wo(-1, L[i - 1]), w); h.roll = lerp(h.roll, sin(u * 2.1) * .06, w); h.neig = lerp(h.neig, -.03, w); h.nick = lerp(h.nick, -.05, w); h.dreh *= 1 - w; });
  }
  /** Zwei (und ein Dritter) treffen sich zur Zeit t0 bei x0 */
  private paar(a: Rolle, b: Rolle, art: Treffen, x0: number, z0: number, t0: number, u: number, bis: number): Haltung[] {
    const v = u - t0, H = [haltung(v < -.35 ? a.nr ? 'freude' : 'flieger' : 'breit', u, a.nr), haltung(v < -.5 ? 'freude' : 'breit', u, b.nr)], eng = art === 'umarmen';
    this.geh(a, x0 - (eng ? .2 : .36), z0 + (eng ? .08 : 0), PI / 2 - .12, v < -.6 ? 4.6 : 3.4); this.geh(b, x0 + (eng ? .2 : .36), z0 - (eng ? .08 : 0), -PI / 2 + .12, v < -.6 ? 4.2 : 3.2);
    if (eng) { const w = ss(v, -.12, .22) * (1 - ss(u, bis - .3, bis)); this.arme(a, b, w, H[0], 1, u); this.arme(b, a, w, H[1], 1, u); }
    else { if (v > -.35) { H[0] = haltung('freude', u, a.nr); H[1] = haltung('freude', u, b.nr); for (const h of H) { h.h = { [-1]: [-.24, 1.12, .24], 1: [.24, 1.12, .24] }; h.neig = 0; } } this.patschen(a, b, 1, t0 + .15, u, H); this.patschen(a, b, -1, t0 + .72, u, H); }
    return H;
  }
  private tor(u: number) {
    const [S, A, B, K] = this.R, t0 = 1.7, v = u - t0, E = 3.55, zu = ss(u, E, E + .4); let H: Haltung[]; K.p.fest = { x: K.p.p.x, z: K.p.p.z, head: K.p.team ? -PI / 2 : PI / 2, v: 0 }; this.H.set(K.p.id, haltung(u % 5 < 2.5 ? 'faust' : 'klatschen', u, 3));
    if (this.treffen === 'kreis') {
      H = [S, A, B].map((r, i) => { const w = [PI, 0, -PI / 2 - .0][i], x = i < 2 ? Math.cos(w) * .4 : 0, z = i < 2 ? .16 : -.5; this.geh(r, x, z, Math.atan2(-x, -.08 - z), v < -.5 ? 4.4 : 3.2); return haltung(v < -.4 ? i ? 'freude' : 'flieger' : 'breit', u, i); });
      const w = ss(v, -.1, .3) * (1 - ss(v, 1.3, 1.5)), hoch = ss(v, 1.35, 1.6) * (1 - zu); [S, A, B].forEach((r, i) => { const h = H[i], o = [S, A, B].filter(q => q !== r).map(q => this.bei(r, q.p.p.x, 0, q.p.p.z)).sort((a, b) => a[0] - b[0]); for (const s of [-1, 1] as const) { const q = o[s < 0 ? 0 : 1]; h.h[s] = mische(h.h[s], [q[0] * .8 + s * .1, 1.13, q[2] * .85], w); h.h[s] = mische(h.h[s], [s * .16, 1.5, .16], hoch); } h.neig = lerp(h.neig, .2 + .05 * sin(u * 5), w); h.nick = lerp(h.nick, .16, w); h.roll = lerp(h.roll, sin(u * 2.4) * .05, w); h.tief = lerp(h.tief, .045 + .02 * sin(u * 5), w); h.neig = lerp(h.neig, -.1, hoch); h.nick = lerp(h.nick, -.2, hoch); });
    } else {
      H = this.paar(S, A, this.treffen, 0, 0, t0, u, E); const eng = this.treffen === 'umarmen'; let h = haltung(v < .1 ? 'freude' : 'breit', u, 2);
      if (eng) { this.geh(B, 0, -.5, 0, 3.4); const w = ss(v, .45, .8) * (1 - ss(u, E - .3, E)), a = this.bei(B, A.p.p.x, 0, A.p.p.z), s = this.bei(B, S.p.p.x, 0, S.p.p.z), q = a[0] > s[0] ? [s, a] : [a, s]; h.h[-1] = mische(h.h[-1], [q[0][0] - .06, 1.16, q[0][2] + .02], w); h.h[1] = mische(h.h[1], [q[1][0] + .06, 1.16, q[1][2] + .02], w); h.neig = lerp(h.neig, .16, w); h.nick = lerp(h.nick, .1, w); }
      else { const auf = v > .95; this.geh(B, .02, auf ? -.64 : -.95, auf ? -.53 : 0, 3.4); h = haltung(auf ? 'freude' : 'klatschen', u, 2); if (auf) { S.p.fest!.head = PI - .53; H[0].h[1] = [.24, 1.1, .24]; h.h = { [-1]: [-.24, 1.12, .24], 1: [.24, 1.12, .24] }; h.neig = 0; H[1] = haltung('klatschen', u, 1); A.p.fest!.head = -.9; } const P = [H[0], h]; this.patschen(S, B, 1, t0 + 1.5, u, P); }
      H.push(h);
    }
    if (u > E) [S, B, A].forEach((r, i) => this.geh(r, (i - 1) * .52, i === 1 ? -.12 : 0, 0, 2.4)); this.reihe([S, B, A], ss(u, E + .25, E + .7), u, [H[0], H[2], H[1]]); [S, A, B].forEach((r, i) => this.H.set(r.p.id, H[i]));
  }
  private sieg(u: number) { // Schlusspfiff: zwei Paare, danach stehen alle vier Arm in Arm
    const [S, A, B, K] = this.R, E = 2.9, i = this.treffen === 'umarmen' ? 1 : 0, H = [...this.paar(S, A, i ? 'abklatschen' : 'umarmen', -.75, .15, 1.15, u, E), ...this.paar(K, B, i ? 'umarmen' : 'abklatschen', .85, -.3, 1.4, u, E)], L = [S, A, K, B];
    if (u > E) L.forEach((r, i) => this.geh(r, (i - 1.5) * .54, -.1, 0, 2.2)); this.reihe(L, ss(u, E + .35, E + .9), u, H); L.forEach((r, i) => this.H.set(r.p.id, H[i]));
  }
  private elfer(m: Match) { const P = m.pen!; if (P.phase !== 'fertig' || P.t < .25) return; const team = P.ok ? P.team : 1 - P.team; for (const p of m.pl) if (p.team === team && p.diveT < 0) this.H.set(p.id, haltung(p === P.shooter || p === P.keeper ? 'faust' : p.id % 2 ? 'freude' : 'klatschen', this.t, p.id)); }
}
