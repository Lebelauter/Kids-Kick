// Replay: nimmt laufend die letzten Sekunden auf und spielt das Tor auf dem Camcorder ab, mit 1/5-Zeitlupe rund um den Schuss.
import * as THREE from 'three';
import type { Kid } from './kid'; import type { Goal, Net } from './goal'; import type { Match, Ev } from './match'; import { PITCH } from './paint';
const { lerp, clamp, smoothstep } = THREE.MathUtils, KEEP = 7, N = 65;
interface Shot { t: number; k: Float32Array; b: THREE.Vector3; q: THREE.Quaternion; net: Net | null }
export class Replay {
  private buf: Shot[] = []; private evs: { t: number; e: Ev }[] = []; t = 0; t0 = 0; t1 = 1; shot = 0; goal = 0; side = 1; speed = 1; paused = false; cut = 0; private ei = 0; private rewound = false; private fx = 0; private fy = 0; private fz = 0; private wob = 0; who = 0;
  constructor(private kids: Kid[], private goals: Goal[], private ball: THREE.Object3D, private ballSh: THREE.Object3D) {}
  clear() { this.buf.length = this.evs.length = 0; }
  record(m: Match, ib: THREE.Vector3) {
    const last = this.buf[this.buf.length - 1]; if (last && m.clock - last.t < .012) return; const old = last && m.clock - this.buf[0].t > KEEP ? this.buf.shift()! : null;
    const s: Shot = old ?? { t: 0, k: new Float32Array(this.kids.length * N), b: new THREE.Vector3(), q: new THREE.Quaternion(), net: null }; s.t = m.clock; this.kids.forEach((k, i) => k.save(s.k, i * N)); s.b.copy(ib); s.q.copy(this.ball.quaternion); s.net = m.ball.in ? this.goals[m.ball.in > 0 ? 1 : 0].save() : null; this.buf.push(s);
  }
  event(t: number, e: Ev) { this.evs.push({ t, e }); while (this.evs.length && this.evs[0].t < t - KEEP) this.evs.shift(); }
  start(m: Match) {
    if (this.buf.length < 30) return false; const b = this.buf, end = b[b.length - 1].t; this.side = m.goalSide; this.goal = b.find(s => s.net)?.t ?? end - .5; this.shot = m.shotClock > this.goal - 2 && m.shotClock > b[0].t ? m.shotClock : this.goal - .7; this.who = m.shooter?.id ?? m.ctl.id;
    this.t0 = Math.max(b[0].t, this.shot - 1.5); this.t1 = Math.min(end, this.goal + .42); this.again(); return this.t1 > this.t0 + .3;
  }
  again() { this.t = this.t0; this.ei = this.evs.findIndex(e => e.t >= this.t); this.cut = 0; this.rewound = false; this.paused = false; this.speed = 1; this.label = '1x'; this.fx = NaN; this.apply(); }
  /** true = Replay zu Ende */
  update(dt: number, fx: (e: Ev) => void) {
    const d = this.t - this.shot, hot = this.cut === 0 ? d > -.3 && d < .22 : this.t > this.goal - .16; const want = hot ? .2 : this.cut ? .5 : 1; this.speed = this.speed > want ? lerp(this.speed, want, 1 - Math.exp(-dt * 16)) : lerp(this.speed, want, 1 - Math.exp(-dt * 8)); this.label = hot ? '1/5x' : this.cut ? '1/2x' : '1x';
    if (!this.paused) this.t += dt * this.speed;
    while (this.ei >= 0 && this.ei < this.evs.length && this.evs[this.ei].t <= this.t) fx(this.evs[this.ei++].e);
    if (this.cut === 0 && !this.rewound && this.t > Math.min(this.shot + .3, this.goal + .1)) { this.rewound = true; this.cut = 1; this.t = Math.max(this.t0, Math.min(this.t, this.goal - .55)); this.ei = this.evs.findIndex(e => e.t >= this.t); this.fx = NaN; this.speed = .5; }
    if (this.t >= this.t1) { this.t = this.t1; this.apply(); return true; } this.apply(); return false;
  }
  label = '1x';
  private apply() {
    const b = this.buf; let i = 1; while (i < b.length - 1 && b[i].t < this.t) i++; const A = b[i - 1], B = b[i], f = clamp((this.t - A.t) / Math.max(1e-4, B.t - A.t), 0, 1);
    this.kids.forEach((k, j) => k.load(A.k, B.k, j * N, f)); this.ball.position.lerpVectors(A.b, B.b, f); this.ball.quaternion.slerpQuaternions(A.q, B.q, f); this.ballSh.position.copy(this.ball.position);
    this.goals.forEach(g => { g.load(g.side === this.side ? A.net : null); g.rebuild(); });
  }
  camera(cam: THREE.PerspectiveCamera, dt: number, out: THREE.Vector3) {
    this.wob += dt; const p = this.ball.position, s = this.side, w = this.wob, k = this.kids[this.who].root.position, a = clamp((this.t - this.shot) / .3, 0, 1), first = Number.isNaN(this.fx), e = first ? 1 : 1 - Math.exp(-dt * 7);
    const tx = this.cut ? lerp(p.x, s * PITCH.x, .35) : lerp(k.x * .55 + p.x * .45, p.x, a * .5), ty = this.cut ? Math.max(.8, p.y * .5 + .5) : Math.max(.85, p.y * .45 + .5), tz = this.cut ? p.z * .6 : lerp(k.z, p.z, .4);
    if (first) { this.fx = tx; this.fy = ty; this.fz = tz; } this.fx = lerp(this.fx, tx, e); this.fy = lerp(this.fy, ty, e); this.fz = lerp(this.fz, tz, e);
    out.set(this.fx + Math.sin(w * 1.3) * .035, this.fy + Math.sin(w * 1.9) * .025, this.fz);
    if (this.cut) { cam.position.set(s * (PITCH.x + 4.6), 2.1 + Math.sin(w * 1.1) * .03, 3.6 + this.fz * .3); cam.fov = 38; } else { cam.position.set(this.fx - s * 1.6 + Math.sin(w * .9) * .05, 1.35 + Math.sin(w * 1.4) * .03, this.fz + lerp(6.4, 5.4, smoothstep(this.t, this.shot - .6, this.shot))); cam.fov = cam.aspect < 1 ? 42 : 32; const lim = PITCH.wz - .2; if (PITCH.yard && cam.position.z > lim) { const d0 = cam.position.z - this.fz, d1 = Math.max(2.6, lim - this.fz); cam.position.z = this.fz + d1; cam.fov = Math.min(68, 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * d0 / d1) * 180 / Math.PI); } }
  }
}
