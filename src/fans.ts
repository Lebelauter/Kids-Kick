// Zuschauer am Rand: dieselben Figuren wie die Spieler. Jeder hat eigene Launen: schaut dem Ball nach, fiebert mit, springt auf und jubelt, klatscht oder schlägt die Hände über dem Kopf zusammen.
import * as THREE from 'three';
import type { Kid } from './kid';
import { paint } from './paint';
export type Laune = 'schauen' | 'spannung' | 'jubel' | 'applaus' | 'schade';
type Drei = [number, number, number];
interface Fan { k: Kid; nr: number; ry: number; /** Bank am Boden: kann aufstehen; sonst baumeln die Beine */ steht: boolean; /** drückt diesem Team die Daumen */ fuer: number; laune: Laune; rest: number; folge: [Laune, number][]; ab: number; t: number; seit: number; geste: number; gt: number; nachbar: number;
  st: number; vor: number; hop: number; roll: number; blick: number; nick: number; kl: number; a: Record<-1 | 1, THREE.Vector3>; fahne: THREE.Object3D | null; schirm: THREE.Vector3 | null }
const { lerp, clamp, smoothstep: ss } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), PI = Math.PI;
const zuf = (a: number, b: number) => a + Math.random() * (b - a);
function fahne(farbe: string, streif: string) {
  const g = new THREE.PlaneGeometry(.46, .3, 6, 3).translate(.24, .5, 0).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3), A = new THREE.Color(farbe), B = new THREE.Color(streif); for (let i = 0; i < p.count; i++) { const k = i - i % 3, q = Math.abs((p.getY(k) + p.getY(k + 1) + p.getY(k + 2)) / 3 - .5) < .05 ? B : A; c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const st = new THREE.CylinderGeometry(.011, .011, .8, 6).translate(0, .27, 0), sc = new Float32Array(st.attributes.position.count * 3), H = new THREE.Color('#8a5f3c'); for (let i = 0; i < sc.length; i += 3) sc.set([H.r, H.g, H.b], i); st.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const o = new THREE.Group(), m = paint({ double: true, noShade: true }); o.add(new THREE.Mesh(g, m), new THREE.Mesh(st, m)); o.userData.tuch = g; o.userData.x = Float32Array.from({ length: p.count }, (_, i) => p.getX(i)); return o;
}
export class Publikum {
  private alle = new WeakMap<Kid, Fan>(); private da: Fan[] = []; private liste: Kid[] | null = null; private t = 0;
  private neu(k: Kid, nr: number, L: Kid[]): Fan {
    const p = k.root.position, y = k.root.userData.y ?? 0; let f = this.alle.get(k); if (f) return f; const nah = L.filter(q => q !== k && Math.hypot(q.root.position.x - p.x, q.root.position.z - p.z) < 1.7).sort((a, b) => a.root.position.distanceTo(p) - b.root.position.distanceTo(p))[0];
    f = { k, nr, ry: k.root.rotation.y, steht: y < .27, fuer: nr % 5 === 3 ? 1 : 0, laune: 'schauen', rest: 0, folge: [], ab: 0, t: zuf(0, 9), seit: 9, geste: nr % 6, gt: zuf(1, 5), nachbar: nah ? wrap(Math.atan2(nah.root.position.x - p.x, nah.root.position.z - p.z) - k.root.rotation.y) : 0, st: 0, vor: .1, hop: 0, roll: 0, blick: 0, nick: 0, kl: 0, a: { [-1]: V(-.12, -.27, .3), 1: V(.12, -.27, .3) }, fahne: null, schirm: null };
    if (nr % 3 === 1) { const [a, b] = k.root.userData.farbe ?? (f.fuer ? ['#e9512f', '#fff0d6'] : ['#1f9c93', '#fff2cc']); f.fahne = fahne(a, b); k.root.add(f.fahne); } this.alle.set(k, f); return f;
  }
  /** Etwas ist passiert. tor und parade: für Team t; knapp: Team t hat gerade vergeben; schoen: Kunststück; ruhig: zurück zum Zuschauen */
  reagiere(was: 'tor' | 'parade' | 'knapp' | 'schoen' | 'ende' | 'ruhig', t = 0) {
    for (const f of this.da) { const mein = f.fuer === t; if (was !== 'tor' && was !== 'ende' && was !== 'ruhig' && (f.laune === 'jubel' || f.folge.some(q => q[0] === 'jubel'))) continue; f.ab = zuf(.03, was === 'tor' ? .3 : .45);
      f.folge = was === 'ruhig' ? [] : was === 'tor' ? mein ? [['jubel', zuf(4.6, 6.4)], ['applaus', zuf(1.4, 2.6)]] : [['schade', zuf(3, 4.4)]] : was === 'ende' ? mein ? [['jubel', 9], ['applaus', 6]] : [['schade', 2.6], ['applaus', 5]] : was === 'parade' ? mein ? [['applaus', zuf(1.8, 2.6)]] : [['schade', zuf(1.2, 1.9)]] : was === 'knapp' ? mein ? [['schade', zuf(1.4, 2.1)]] : [['spannung', 1.2]] : [['applaus', zuf(1.3, 2.2)]]; if (was === 'ruhig') { f.laune = 'schauen'; f.rest = 0; } }
  }
  /** spannung 0..1: Ball kurz vor einem Tor; mitte = worauf die Kamera schaut (weit entfernte Zuschauer stehen still) */
  update(fans: Kid[], dt: number, ball: THREE.Vector3, spannung: number, mitte: number, linie: boolean) {
    if (fans !== this.liste) { this.liste = fans; this.da = fans.map((k, i) => this.neu(k, i, fans)); } this.t += dt;
    for (const f of this.da) { if (f.k.linie) f.k.linie.visible = linie; this.stimmung(f, dt, spannung); if (dt > 0 && Math.abs(f.k.root.position.x - mitte) < 26) this.pose(f, dt, ball); }
  }
  private stimmung(f: Fan, dt: number, sp: number) {
    f.t += dt; f.seit += dt; f.rest -= dt; if (f.folge.length && (f.ab -= dt) <= 0) { const [l, d] = f.folge.shift()!; f.ab = d; if (l !== f.laune) f.seit = 0; f.laune = l; f.rest = d; } else if (f.rest <= 0) { const l = sp > .35 + (f.nr % 3) * .12 ? 'spannung' : 'schauen'; if (l !== f.laune) { f.laune = l; f.seit = 0; f.rest = zuf(.4, .9); } }
    if ((f.gt -= dt) < 0) { const G = f.fahne ? [0, 2, 5, 6] : [0, 1, 2, 3, 4, 5]; f.geste = G[Math.random() * G.length | 0]; if (f.geste === 2 && !f.nachbar) f.geste = 5; f.gt = f.geste === 3 || f.geste === 4 ? zuf(1.4, 2.4) : zuf(3, 7); }
  }
  private pose(f: Fan, dt: number, ball: THREE.Vector3) {
    const k = f.k, b = k.bones, w = k.root.position, t = f.t, n = f.nr, L = f.laune, ez = (a: number, z: number, s: number) => lerp(a, z, 1 - Math.exp(-dt * s));
    let st = 0, vor = 0, hop = 0, roll = 0, kl = 0, blick = clamp(wrap(Math.atan2(ball.x - w.x, ball.z - w.z) - f.ry), -1.2, 1.2), nick = .04, schw = 0, zieh = 11, kopfZ = 0; const A: Record<-1 | 1, Drei> = { [-1]: [-.12, -.26, .3], 1: [.12, -.26, .3] };
    if (L === 'schauen') { schw = 1; zieh = 6; const g = f.geste;
      if (g === 1) { vor = .42; A[-1] = [-.055, .13, .2]; A[1] = [.055, .13, .2]; nick = -.1; schw = .3; }
      else if (g === 2) { const u = Math.sin(t * 2.6); blick = lerp(blick, f.nachbar, ss(Math.sin(t * .9 + n), -.3, .3)); nick = .05 + .06 * Math.sin(t * 5.2); A[1] = f.nachbar > 0 ? [.24 + u * .05, .02 + u * .06, .27] : [.1, -.26, .3]; A[-1] = f.nachbar < 0 ? [-.24 + u * .05, .02 - u * .06, .27] : [-.12, -.26, .3]; }
      else if (g === 3) { const s = blick > 0 ? 1 : -1; A[s as 1] = [s * .1 + Math.sin(blick) * .34, .15 + Math.sin(t * 7) * .015, Math.max(.12, Math.cos(blick) * .36)]; vor = .1; }
      else if (g === 4) { A[-1] = [-.1, .27, .25]; A[1] = [.1, .27, .25]; vor = .16 + .06 * Math.sin(t * 6); nick = -.12; }
      else if (g === 5) { vor = -.16; A[-1] = [-.27, -.33, -.13]; A[1] = [.27, -.33, -.13]; schw = 1.4; roll = Math.sin(t * .8 + n) * .04; }
      else if (g === 6) { A[1] = [.3 + Math.sin(t * 2.4) * .06, .1, .25]; }
      else vor = .08; }
    else if (L === 'spannung') { vor = .36 + .03 * Math.sin(t * 9); A[-1] = [-.05, .02 + .012 * Math.sin(t * 13), .25]; A[1] = [.05, .02 + .012 * Math.sin(t * 13), .25]; nick = -.08; hop = .02 * Math.abs(Math.sin(t * 7)); if (n % 3 === 2) { A[-1] = [-.13, -.2, .33]; A[1] = [.13, -.2, .33]; } }
    else if (L === 'jubel') { st = 1; const art = (n + Math.floor(f.seit / 1.7)) % 4, u = f.seit * 6.6 + n; nick = -.16; blick *= .5;
      if (art === 0 || f.seit < .7) { hop = .22 * Math.abs(Math.sin(u)); const q = Math.sin(u * 2); A[-1] = [-.29 - q * .05, .46, .06]; A[1] = [.29 - q * .05, .46, .06]; vor = -.1; }
      else if (art === 1) { hop = .09 * Math.abs(Math.sin(u)); A[1] = [.2, .2 + .28 * Math.abs(Math.sin(u)), .16]; A[-1] = [-.17, -.02, .22]; roll = -.07; }
      else if (art === 2) { hop = .07 * Math.abs(Math.sin(u)); kl = 1; A[-1] = [-.03, .16, .3]; A[1] = [.03, .16, .3]; }
      else { const q = Math.sin(u * .62); roll = q * .17; hop = .04 * Math.abs(Math.cos(u * .62)); A[-1] = [-.24 - q * .1, .44, .04]; A[1] = [.24 - q * .1, .44, .04]; kopfZ = -q * .12; }
      zieh = 16; }
    else if (L === 'applaus') { kl = 1; vor = .06; st = f.st > .5 && f.rest > .5 ? 1 : 0; A[-1] = [-.03, .04, .29]; A[1] = [.03, .04, .29]; nick = .02 + .05 * Math.sin(t * 4.4); hop = .012 * Math.abs(Math.sin(t * 9)); }
    else { const u = Math.min(1, f.seit * 3); nick = .1 + .18 * u; blick = blick * (1 - u) + Math.sin(f.seit * 5.4) * .3 * Math.exp(-Math.max(0, f.seit - .6) * .9); vor = .26 * u; if (n % 3 === 0 || f.seit < .5) { A[-1] = [-.19, .36, .08]; A[1] = [.19, .36, .08]; } else if (n % 3 === 1) { A[-1] = [-.36, -.06, .2]; A[1] = [.36, -.06, .2]; } else { A[-1] = [-.07, .2, .2]; A[1] = [.07, .2, .2]; vor = .4 * u; } }
    if (f.fahne) { if (L === 'jubel') A[1] = [.3 + Math.sin(f.seit * 7) * .1, .44, .1]; else if (L !== 'schade' && !(L === 'schauen' && f.geste !== 6)) { A[1] = [.27, .12, .24]; if (kl) { kl = 0; A[1][0] += Math.sin(t * 9) * .09; } } else A[1] = [.25, -.2, .27]; }
    if (!f.steht) { st = 0; hop *= .42; } f.st = clamp(f.st + clamp(st - f.st, -dt * 2.6, dt * 4.4), 0, 1); f.vor = ez(f.vor, vor, 8); f.hop = ez(f.hop, hop, 30); f.roll = ez(f.roll, roll, 10); f.blick = ez(f.blick, blick, 7); f.nick = ez(f.nick, nick, 9); f.kl = ez(f.kl, kl, 12); for (const s of [-1, 1] as const) f.a[s].lerp(V(...A[s]), 1 - Math.exp(-dt * zieh));
    // Aufstehen: Gewicht nach vorn über die Füße, dann strecken
    const u = f.st, hoch = ss(u, .28, 1), auf = Math.sin(u * PI), stehHop = f.steht ? ss(u, .85, 1) * f.hop : 0, atem = Math.sin(t * 2.1) * .014, bl = f.blick, wieg = Math.sin(t * .7 + n * 2) * .012;
    b[0].position.set(wieg, lerp(.5, .69, hoch) + (f.steht ? stehHop : f.hop), .4 * ss(u, 0, .8)); b[0].rotation.set(lerp(-.1, 0, u) + f.vor * .4 + auf * .45, bl * .08, f.roll * .5, 'YXZ'); b[1].rotation.set(.12 * (1 - u) + f.vor * .4 + auf * .15 + atem, bl * .12, f.roll * .35); b[2].rotation.set(f.vor * .3 - atem, bl * .14, f.roll * .3);
    const neig = b[0].rotation.x + b[1].rotation.x + b[2].rotation.x; b[3].rotation.set(-neig * .36 + f.nick * .4, bl * .28, -f.roll * .4 + kopfZ * .5); b[4].rotation.set(-neig * .38 + f.nick * .6, bl * .36, -f.roll * .5 + kopfZ + Math.sin(t * .6 + n) * .03);
    const q = new THREE.Quaternion(), o = V(); for (const i of [0, 1, 2]) { o.add(b[i].position.clone().applyQuaternion(q)); q.multiply(b[i].quaternion); }
    const offen = f.kl * Math.abs(Math.sin(t * (10.4 + n % 4 * .7))), hand = (s: number) => { const p = f.a[s as 1].clone(); p.x += s * (.02 * f.kl + .15 * offen); p.y += s * .012 * f.kl; return p.applyQuaternion(q).add(o); };
    k.greifen(1, hand, 1.3);
    for (const s of [-1, 1]) { const g = schw * (1 - u), wipp = Math.max(0, Math.sin(t * 5.5 + n)) * (f.geste === 0 && s > 0 ? 1 : 0) * g; if (f.steht) k.leg(s, V(s * lerp(.1, .125, u), .07 + stehHop * .85 + wipp * .004, lerp(.36, .4 - s * .02, u)), clamp(stehHop * 5, 0, .8) - wipp * .22, .3 * u);
      else { const d = Math.sin(t * (L === 'jubel' ? 11 : 1.9) + (s > 0 ? PI : 0) + n) * (L === 'jubel' ? 1.5 : g); k.leg(s, V(s * .1, .07 + Math.max(0, d) * .05 + f.hop, .33 + d * .07), -d * .2); } }
    if (f.fahne) { const p = hand(1), sch = Math.sin(t * (L === 'jubel' ? 7 : 2.4)); f.fahne.position.copy(p).add(V(0, -.05, .02)); f.fahne.rotation.set(L === 'schade' ? .9 : .12, 0, -.2 - sch * (L === 'jubel' ? .45 : .1)); const tu = f.fahne.userData.tuch as THREE.BufferGeometry, P = tu.attributes.position, X = f.fahne.userData.x as Float32Array; for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(t * 9 - X[i] * 13) * .05 * X[i] * 2); P.needsUpdate = true; }
    const sch = k.root.userData.schirm as THREE.Object3D | undefined; if (sch) { f.schirm ??= sch.position.clone(); sch.position.set(f.schirm.x + b[0].position.x, f.schirm.y + b[0].position.y - .5, f.schirm.z + b[0].position.z); }
  }
}
