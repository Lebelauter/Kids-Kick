// Elfmeterschießen: alle Schüsse aufs rechte Tor. Mensch (Team 0) zielt selbst und steht bei gegnerischen Schüssen im Tor.
import * as KO from './koennen';
import { MathUtils } from 'three';
import { BALL_R, TREFF, G, rand, type Match, type Player, type Seat } from './match';
import { PITCH } from './paint';
const { clamp, lerp, smoothstep } = MathUtils, SPOT = 7, ROUNDS = 5, DIVE = .3, LAUF = .95; // Anlauf in Sekunden
/** Anlauf im Bogen: Start schräg hinter dem Ball, Standbein links daneben (Meter ab Elfmeterpunkt) */
const A0 = [-2.95, -1.5], A1 = [-1.5, -1.15], A2 = [-.42, -.16], bogen = (f: number, i: number) => A0[i] * (1 - f) ** 2 + 2 * A1[i] * f * (1 - f) + A2[i] * f * f;
export class Shootout {
  res: number[][] = [[], []]; team = rand() < .5 ? 0 : 1; phase: 'los' | 'ziel' | 'lauf' | 'flug' | 'fertig' = 'los'; t = 0; over = false;
  shooter!: Player; keeper!: Player; aim = { z: 0, y: .9 }; target = { z: 0, y: .9 }; pow = .5; ok = false; wait = 0; cut = 0; // cut zählt hoch: Kamera springt
  private saved = false; private dv = { t: -1, z: 0, y: 0, z0: 0 }; private plan = { at: 9, z: 0, y: 0 }; private last = 0; private kx = 0; private hit = false; private tanz = 0; private nachT = 9;
  constructor(private m: Match, stand?: { res: number[][]; team: number } | null) {
    if (stand) { this.res = stand.res.map(r => [...r]); this.team = stand.team; } this.next(1.7); if (stand) { this.over = this.fertig(); if (this.over) { this.phase = 'fertig'; this.t = 0; } }
  }
  /** Steht der Sieger fest? */
  private fertig() { const [a, b] = this.goals, n = this.res.map(r => r.length), rest = n.map(v => Math.max(0, ROUNDS - v)); return Math.max(...n) > ROUNDS ? n[0] === n[1] && a !== b : a > b + rest[1] || b > a + rest[0]; }
  private ecke = { x: 0, z: 0, t: 9 };                                           // zuletzt gehaltene Richtung; Daumen gehen oft gleichzeitig hoch
  sa: Seat | undefined; sk: Seat | undefined;                                    // wer schießt, wer hält (Mensch oder leer)
  get mine() { return !!this.sa; }                                               // ein Mensch schießt
  get guard() { return !!this.sk && !this.sa; }                                  // ein Mensch hält gegen die KI: Blick von hinter dem Tor
  get duell() { return !!this.sk && !!this.sa; }                                 // zwei Menschen: ein Bild für beide, daher ohne Zielkreuz
  get goals() { return this.res.map(r => r.reduce((a, b) => a + b, 0)); }
  get spot() { return PITCH.x - SPOT; }
  /** Streuung des Schusses in Metern, wächst mit der Kraft */
  spread(pow: number) { return (.05 + pow * pow * .3 + Math.max(0, pow - .82) * 2.2) * (1 - this.shooter.k[KO.S] * .12); }
  /** nächster Schütze; die Feldspieler zuerst, dann der Torwart */
  private next(wait: number) {
    const m = this.m, b = m.ball, i = this.res[this.team].length, wer = (t: number) => { const c = m.crew(t); return c[i % (c.length || 1)] as Seat | undefined; }; this.sa = wer(this.team); this.sk = wer(1 - this.team); this.phase = 'los'; this.t = 0; this.wait = wait; this.saved = this.ok = this.hit = false; this.dv.t = -1; this.plan.at = 9; this.aim = { z: 0, y: .9 }; this.cut++; this.ecke = { x: 0, z: 0, t: 9 };
    this.shooter = m.pl[this.team * 4 + 3 - i % 4]; this.keeper = m.pl[(1 - this.team) * 4]; let q = 0;
    for (const p of m.pl) {
      Object.assign(p, { stam: 1, stun: 0, fall: 0, slide: -1, poke: -1, dive: 0, diveT: -1, diveY: 0, kick: null, dash: 0, charge: 0, air: null, trick: null, fooled: 0, call: 0, accX: 0, accZ: 0 }); p.v.set(0, 0, 0); p.head = Math.PI / 2;
      if (p === this.shooter) p.p.set(this.spot - .75, 0, -.3); else if (p === this.keeper) { p.p.set(PITCH.x - .35, 0, 0); p.head = -Math.PI / 2; } else { p.p.set(PITCH.x - 15.8, 0, (q - 2.5) * 1.15); q++; } p.prev.copy(p.p);
    }
    this.kx = this.keeper.p.x; m.owner = m.target = null; if (this.sa) this.sa.ctl = this.shooter; if (this.sk) this.sk.ctl = this.keeper; for (const s of m.seats) if (s !== this.sa && s !== this.sk && (s.ctl === this.shooter || s.ctl === this.keeper)) s.ctl = m.pl.find(p => p.team === s.team && !p.gk && p !== this.shooter)!; // wer gerade zuschaut, steuert ein anderes Kind
    b.p.set(this.spot, BALL_R, 0); b.prev.copy(b.p); b.v.set(0, 0, 0); b.curl = b.in = 0;
    this.shooter.head = Math.atan2(b.p.x - this.shooter.p.x, b.p.z - this.shooter.p.z);
  }
  /** Schuss auslösen (Mensch beim Loslassen, KI nach Bedenkzeit); im Duell zählt die Stick-Richtung in diesem Moment */
  shoot(pow: number) { if (this.phase !== 'ziel') return; this.pow = pow; if (this.duell) { const { x, z } = this.ecke, k = Math.hypot(x, z) / (Math.max(Math.abs(x), Math.abs(z)) || 1); this.aim = { z: x * k * 1.72, y: clamp(.9 - z * k * .7, .2, 1.6) }; } const s = this.spread(pow), g = () => (rand() + rand() - 1) * s; this.target = { z: this.aim.z + g(), y: Math.max(.12, this.aim.y + g() * .7 + Math.max(0, pow - .82) * 4.5) }; this.phase = 'lauf'; this.t = 0; }
  step(dt: number) {
    const m = this.m, b = m.ball, S = this.shooter, K = this.keeper, st = this.sa?.stick ?? { x: 0, z: 0 }, sk = this.sk?.stick ?? st, L = this.duell ? -1 : 1; this.t += dt; b.prev.copy(b.p); for (const p of m.pl) { p.prev.copy(p.p); p.v.set(0, 0, 0); if (p.diveT >= 0) p.diveT = Math.min(p.diveT + dt, this.phase === 'fertig' && this.t > .9 ? 2 : .7); }
    if (this.phase === 'los') { // Ball liegt: rückwärts zum Anlaufpunkt gehen, den Blick auf dem Ball
      const f = smoothstep(clamp((this.t - .1) / Math.max(.6, this.wait - .15), 0, 1), 0, 1), x = this.spot + lerp(-.75, A0[0], f), z = lerp(-.3, A0[1], f); S.v.set((x - S.p.x) / dt, 0, (z - S.p.z) / dt); S.p.x = x; S.p.z = z; S.head = Math.atan2(b.p.x - x, b.p.z - z);
    }
    if (!this.sk && this.dv.t < 0 && (this.phase === 'ziel' || this.phase === 'lauf')) { // KI-Torwart tänzelt auf der Linie und steht beim Schuss in der Mitte
      this.tanz += dt; const z = this.phase === 'ziel' ? Math.sin(this.tanz * 2.3) * .3 : K.p.z * Math.exp(-dt * 5); const v = clamp((z - K.p.z) / dt, -1.1, 1.1); K.v.z = v; K.p.z += v * dt;
    }
    if (this.phase === 'los' && this.t > this.wait) {
      this.phase = 'ziel'; this.t = 0; this.wait = this.mine ? 12 : .5 + rand() * .7;
      if (!this.mine) { const a = m.lv(S.team).aim; this.aim = { z: (rand() < .5 ? -1 : 1) * lerp(.7, 1.72, rand()), y: rand() < .55 ? .2 + rand() * .5 : .8 + rand() * .75 }; this.aim.z += (rand() - .5) * a * 1.6; if (rand() < a * .3) rand() < .6 ? this.aim.z = Math.sign(this.aim.z) * 2.5 : this.aim.y = 2.7; } // auch mal daneben
    } else if (this.phase === 'ziel') {
      if (this.duell) { const e = this.ecke; e.t += dt; if (Math.hypot(st.x, st.z) > .4 || e.t > .25) { e.x = st.x; e.z = st.z; if (st.x || st.z) e.t = 0; } if (this.t > this.wait && !st.x && !st.z) { e.x = Math.floor(rand() * 3) - 1; e.z = rand() - .5; } }
      if (this.mine && !this.duell) { this.aim.z = clamp(this.aim.z + st.x * dt * 2.7, -2.2, 2.2); this.aim.y = clamp(this.aim.y - st.z * dt * 2.1, .15, 2); }
      if (this.t > this.wait) this.shoot(this.mine ? .45 : lerp(.2, .55, rand()) + (.3 - m.lv(S.team).aim) * 1.8);
    } else if (this.phase === 'lauf') {
      const g = (t: number) => clamp(t / LAUF, 0, 1) ** 1.45, f = g(this.t), x = this.spot + bogen(f, 0), z = bogen(f, 1); if (f < 1) S.v.set((x - S.p.x) / dt, 0, (z - S.p.z) / dt).clampLength(0, 5.2); S.p.x = x; S.p.z = z;
      const f2 = Math.min(1, f + .04), lx = bogen(f2, 0) - bogen(f2 - .04, 0), lz = bogen(f2, 1) - bogen(f2 - .04, 1), ziel = Math.atan2(SPOT, this.target.z); S.head = lerp(Math.atan2(lx, lz), ziel, smoothstep(f, .72, 1)); if (this.t >= LAUF + .01 - TREFF.schuss && !this.hit) { this.hit = true; m.emit('kick', undefined, { who: S, pow: this.pow }); }
      if (this.t >= LAUF + .01) this.strike();
    } else if ((this.phase === 'flug' || this.phase === 'fertig') && this.nachT < 1.2) { // Schwung mitnehmen: zwei, drei Schritte auslaufen
      this.nachT += dt; const v = 3.3 * Math.exp(-this.nachT * 3) * (1 - smoothstep(this.nachT, .8, 1.2)); S.v.set(Math.sin(S.head) * v, 0, Math.cos(S.head) * v); S.p.x += S.v.x * dt; S.p.z += S.v.z * dt;
    }
    if (this.sk && this.phase !== 'fertig') { // Mensch im Tor: vorher tänzeln, ab dem Schuss hechten
      if (this.dv.t < 0 && this.phase !== 'flug') { const z = clamp(K.p.z - sk.x * L * 1.6 * dt, -.45, .45); K.v.z = (z - K.p.z) / dt; K.p.z = z; }
      if (this.phase === 'flug' && this.dv.t < 0 && Math.hypot(sk.x, sk.z) > .45) this.jump();
      if (this.dv.t >= 0 && this.dv.t < .12 && Math.hypot(sk.x, sk.z) > .45) { const l = Math.max(1, Math.hypot(sk.x, sk.z) / .95); this.dv.z = clamp(-sk.x * L / l * 1.95, -1.75, 1.75); this.dv.y = sk.z < -.35 ? 1.45 : sk.z > .35 ? .22 : .75; K.dive = Math.sign(this.dv.z) || 1; K.diveY = this.dv.y; }
    } else if (this.phase === 'flug' && !this.sk && this.dv.t < 0 && this.t > this.plan.at) { this.dv = { t: 0, z: this.plan.z, y: this.plan.y, z0: K.p.z }; if (Math.abs(this.dv.z) > .6) { K.diveT = 0; K.dive = Math.sign(this.dv.z); K.diveY = clamp(this.dv.y, .15, 1.45); } }
    if (this.dv.t >= 0) { this.dv.t += dt; const f = smoothstep(this.dv.t / DIVE, -.25, 1), big = Math.abs(this.dv.z) > .6, z1 = big ? this.dv.z - Math.sign(this.dv.z) * .95 : this.dv.z, z = lerp(this.dv.z0, z1, clamp(f, 0, 1)); if (!big) K.v.z = clamp((z - K.p.z) / dt, -4, 4); K.p.z = z; }
    m.physics(dt);
    if (this.phase === 'flug') {
      if (!this.saved && b.in === 0 && Math.abs(b.p.x - this.kx) < .3 && this.touches()) { this.saved = true; m.stats.save[K.team]++; m.emit('save', b.p, { who: K }); b.v.set(-(2.5 + rand() * 3), 1.2 + rand() * 2, (Math.sign(b.p.z - K.p.z) || 1) * (3 + rand() * 4)); b.p.x = Math.min(b.p.x, this.kx - .2); return this.done(false); }
      if (b.in) return this.done(true); if (this.t > 1.5 || Math.abs(b.p.x) > PITCH.x + .6 || this.t > .3 && b.v.x < -.5 && b.p.x < PITCH.x - 1.6) this.done(false);
    } else if (this.phase === 'fertig' && this.t > (this.over ? 1.5 : 1.9)) { if (this.over) { m.mode = 'end'; m.modeT = 0; m.emit('end'); } else { this.team = 1 - this.team; this.next(1.35); } }
  }
  private jump() { const K = this.keeper; this.dv = { t: 0, z: 0, y: .75, z0: K.p.z }; K.diveT = 0; }
  private strike() {
    const b = this.m.ball, v = lerp(12.5, 22, this.pow), dx = PITCH.x - b.p.x, T = dx / v, q = 1.027; b.v.set(v * q, (this.target.y - b.p.y) / T + G / 2 * T, this.target.z / T * q); this.phase = 'flug'; this.t = this.nachT = 0; this.m.stats.shot[this.team]++; this.m.emit('pass', b.p, { pow: 1 + this.pow, v: b.v.clone() });
    if (this.sk) return; const L = this.m.lv(this.keeper.team), side = Math.sign(this.target.z), mid = Math.abs(this.target.z) < .6; // KI-Torwart: rät, liest langsame Schüsse und merkt sich die Lieblingsecke
    const right = rand() < L.save * .62 + this.keeper.k[KO.A] * .025 + (side === this.last && !mid ? .14 : 0) + smoothstep(T, .44, .56) * .5, e = () => (rand() - .5) * .95; this.last = mid ? 0 : side; this.plan.at = .02 + rand() * .07;
    if (right) { this.plan.z = clamp(this.target.z + e(), -1.5, 1.5); this.plan.y = clamp(this.target.y + e(), .15, 1.3); } else { this.plan.z = (mid ? (rand() < .5 ? -1 : 1) : -side) * (1.1 + rand() * .5); this.plan.y = .3 + rand() * .9; }
  }
  /** berührt der Ball Körper oder Hände? */
  private touches() {
    const b = this.m.ball.p, K = this.keeper, d = this.dv; let r = this.duell ? .33 : this.sk ? clamp(.44 - (this.m.level.save - .5) * .45, .33, .44) : .36 - this.pow * .06; r += K.k[KO.A] * .008 + (K.stark === KO.A ? .015 : 0); if (d.t < 0 || Math.abs(d.z) <= .6) return Math.abs(b.z - K.p.z) < r + .06 && b.y < 1.75;
    const f = clamp(smoothstep(d.t / DIVE, -.25, 1), 0, 1), s = Math.sign(d.z), hz = K.p.z + s * lerp(.3, 1.02, f), hy = lerp(.9, d.y, f), sy = lerp(.8, Math.max(.3, d.y * .8), f), u = clamp(((b.z - K.p.z) * (hz - K.p.z) + (b.y - sy) * (hy - sy)) / Math.max(.01, (hz - K.p.z) ** 2 + (hy - sy) ** 2), 0, 1);
    return Math.hypot(b.z - lerp(K.p.z, hz, u), b.y - lerp(sy, hy, u)) < r;
  }
  private done(ok: boolean) {
    this.ok = ok; this.phase = 'fertig'; this.t = 0; this.res[this.team].push(+ok); this.over = this.fertig(); this.m.emit('elfer', this.m.ball.p, { ok, who: this.shooter });
  }
}
