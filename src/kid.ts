// Kinderfigur: Skelett und Animation komplett aus Code, das Aussehen kommt aus figur.ts (Beine per IK, damit nichts rutscht).
import * as THREE from 'three';
import type { Drei, Haltung } from './jubel';
import { paint, flatShadow, kontur } from './paint';
import { body, malGesicht, Look } from './figur';
import { RUHE, type Duell } from './duell'; import { kurve, hecht, type Hecht } from './hecht'; import { HOCH, WURF_T, aufstehen, type WurfArt } from './tormann';
export type { Look };

const JOINT: [number, number, number, number][] = [ // Elternteil, Position in Modellkoordinaten
  [-1, 0, .70, 0], [0, 0, .80, 0], [1, 0, .95, 0], [2, 0, 1.11, 0], [3, 0, 1.17, .005],
  [2, -.158, 1.055, 0], [5, -.172, .87, 0], [2, .158, 1.055, 0], [7, .172, .87, 0],
  [0, -.072, .67, 0], [9, -.072, .37, 0], [10, -.072, .07, 0], [0, .072, .67, 0], [12, .072, .37, 0], [13, .072, .07, 0],
];
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0);
const lerp = THREE.MathUtils.lerp, ss = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;

const tmpQ = [0, 0, 0, 1], tmpI = new THREE.Quaternion();
// Schwungbein beim Laufen: Ferse zieht zum Po, Knie treibt nach vorn, Unterschenkel pendelt aus (z in halben Schritten plus Versatz)
const SU = [0, .2, .42, .64, .84, 1], SZ = [-1, -1.02, -.3, .5, 1.12, 1], SD = [0, -.05, -.02, .04, .03, 0], SY = [.14, .39, .43, .32, .16, .07], SP = [.75, 1.1, 1.05, .6, .0, -.18];
export type TrittArt = 'schuss' | 'pass' | 'chip' | 'spitz';
/** Trittbahnen: Zeit, Weg nach vorn (null = Ball), Höhe, seitlich, Fußspitze; tr = Zeitpunkt des Treffers */
const TRITT: Record<TrittArt, { tr: number; te: number; t: number[]; f: (number | null)[]; y: number[]; x: number[]; p: number[]; am: number; auf: number }> = {
  schuss: { tr: .15, te: .52, t: [0, .045, .095, .15, .2, .27, .37, .52], f: [-.12, -.33, -.42, null, .47, .58, .44, .24], y: [.16, .36, .45, .1, .24, .34, .2, .07], x: [.09, .12, .12, .05, .0, -.05, -.03, .06], p: [.5, .9, 1.15, .8, .65, .4, .2, 0], am: 1, auf: 0 },
  pass: { tr: .1, te: .42, t: [0, .05, .1, .15, .24, .42], f: [-.1, -.28, null, .4, .44, .2], y: [.12, .19, .1, .14, .2, .08], x: [.09, .12, .05, .02, .02, .07], p: [.2, .1, 0, -.1, -.1, 0], am: .4, auf: 1.15 },
  chip: { tr: .1, te: .46, t: [0, .05, .1, .15, .24, .46], f: [-.1, -.34, null, .4, .46, .2], y: [.14, .3, .08, .24, .36, .08], x: [.09, .11, .05, .02, .02, .07], p: [.4, .8, .3, -.1, -.25, 0], am: .6, auf: .2 },
  spitz: { tr: .1, te: .36, t: [0, .05, .1, .17, .36], f: [0, .1, .55, .56, .15], y: [.12, .16, .1, .1, .08], x: [.08, .08, .02, .02, .07], p: [.1, .1, .15, .1, 0], am: .35, auf: .3 } };
const FEDER = ['neig', 'roll', 'dreh', 'nick', 'blick', 'tief', 'seit', 'knie', 'luft'] as const, NULL = () => ({ neig: 0, roll: 0, dreh: 0, nick: 0, blick: 0, tief: 0, seit: 0, knie: 0, luft: 0 });
export class Kid {
  root = new THREE.Group(); bones: THREE.Bone[] = []; phase = 0; kickT = -1; kickSide = 1; kickPow = 1; cheer = 0; sad = 0; slide = 0; dive = 0; diveY = 0; hold = 0; fall = 0; air = 0; airT = 0; airY = 0; trick = 0; trickT = 0; trickSide = 1; fooled = 0; private TK = 0; private FO = 0; /* trick: 1 = Übersteiger, trickT 0..1; fooled: 1 = ausgespielt */ private AH = 0; private AB = 0; private AV = 0; /* air: 1 Kopfball, 2 Volley, 3 Fallrückzieher; airT: 0..1 bis Treffer, 1..2 danach */ private S = 0; private D = 0; private Hh = 0; private Fl = 0; private At = 0; t = Math.random() * 9;
  private alt = Array.from({ length: 10 }, Q);
  /** Ball in Körperkoordinaten; touch = Dribbeltakt 0..1 (bei 1 trifft der Fuß), -1 = kein Ball am Fuß */
  ball = V(); touch = -1; touchT = .4; fang = 0; brust = 0; bereit = 0; nick = 0; art: TrittArt = 'schuss'; kickA = 0; private Fa = 0; private faS = 1; private Br = 0; private Be = 0; private Ni = 0; private dx = 0; private dz = 1; private ruht = 0; private Ru = 0; private Bt = 0; private duty = .5; private um = false;
  /** Beide Hände greifen etwas: Mitte bei Höhe griffY und griffZ vor dem Körper (Modellkoordinaten), halbe Breite griffW */
  /** Körpergröße, 1 = normal; ball, griff und airY sind Modellmaße */
  /** Jubel: Haltung des Oberkörpers, cheer = wie stark sie wirkt */
  pose: Haltung | null = null; private weich = NULL(); private wv = NULL(); private hv = { [-1]: V(), 1: V() } as Record<-1 | 1, THREE.Vector3>; private hwelt: Record<-1 | 1, number> = { [-1]: 0, 1: 0 }; private haende = { [-1]: V(), 1: V() } as Record<-1 | 1, THREE.Vector3>;
  mass = 1; setMass(v: number) { this.mass = v; this.root.scale.setScalar(v); }
  /** Torwart: tor = Grundstellung, diveT = Sekunden seit dem Absprung, diveY = Höhe des Balls beim Hechten */
  tor = 0; diveT = -1; private To = 0; private hS = 0; private hT = 0; private hY = 1; private auf = 0; private hW = 0; private x0 = V();
  /** Torwart mit Ball: hold = in den Händen, wurf = läuft gerade, wurfT = Sekunden, zeigen = freier Arm schickt die anderen los */
  wurf: WurfArt | null = null; wurfT = 0; zeigen = 0; private haT = 0; private haY = 1; private Zg = 0; private Wu = 0; private Wk: WurfArt = 'kurz';
  /** Zweikampf: Gegner am Körper, Gerangel um den Ball, Stolpern danach */ duell: Duell = { ...RUHE }; private Zw = 0; private Zb = 0; private St = 0; private zx = 1; private zz = 0; private zr = 0; private zp = 0; private za = 1; private zs = 1; private zg = 0; private sX = 0; private sZ = 1; private sT = 0;
  griffX = 0; griff = 0; griffY = 1; griffZ = .3; griffW = .15; private Gr = 0;
  lean = V(); footDown = false; private run = 0;
  private restLocal: THREE.Vector3[] = [];
  /** linie = mit Tuschelinie (nur für die Spieler, spart bei den Zuschauern Rechenzeit) */
  typ: number; linie?: THREE.Object3D;
  constructor(look: Look, linie = false) {
    this.typ = look.typ ?? 0;
    for (const [p, x, y, z] of JOINT) {
      const b = new THREE.Bone(); const o = p < 0 ? [0, 0, 0] : JOINT[p].slice(1);
      b.position.set(x - o[0], y - o[1], z - o[2]); this.restLocal.push(b.position.clone());
      if (p >= 0) this.bones[p].add(b); this.bones.push(b);
    }
    const geo = body(look), m = new THREE.SkinnedMesh(geo, paint({ rough: .16, face: malGesicht(look) })), s = new THREE.SkinnedMesh(geo, flatShadow());
    m.add(this.bones[0]); this.root.add(m, s); this.root.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(this.bones); m.bind(sk); s.bind(sk); m.frustumCulled = s.frustumCulled = false;
    if (linie) { const k = new THREE.SkinnedMesh(geo, kontur()); k.bind(sk); k.frustumCulled = false; this.root.add(this.linie = k); }
  }
  /** Grafikspeicher freigeben */
  weg() { this.root.traverse(q => { if (q instanceof THREE.SkinnedMesh) { const m = q.material as THREE.ShaderMaterial; m.uniforms.face?.value?.dispose(); q.skeleton.dispose(); q.geometry.dispose(); m.dispose(); } }); }
  /** side 0 = der Fuß, der gerade passt; t = schon vergangene Zeit im Ausholen, a = Richtung zum Körper */
  kick(side: number, pow: number, art: TrittArt = 'schuss', t = 0, a = 0) {
    this.kickT = t; this.kickPow = pow; this.art = art; this.kickA = a; this.um = false; const q = this.phase;
    this.kickSide = side || (art === 'pass' && Math.abs(a) > .3 ? -Math.sign(a) : Math.abs(this.ball.x) > .13 ? Math.sign(this.ball.x) : q > .32 && q < .82 ? -1 : 1);
  }
  /** Zeit vom Ausholen bis zum Treffer */
  static trefft(art: TrittArt) { return TRITT[art].tr; }

  /** speed = m/s nach vorn, ax/az = Beschleunigung in Blickrichtungs-Koordinaten */
  update(dt: number, speed: number, ax = 0, az = 0, look = 0, lx = 0, lz = 1) {
    const b = this.bones, B0 = this.t += dt;
    this.run = lerp(this.run, clamp(speed / 1.2, 0, 1), 1 - Math.exp(-dt * 14));
    const r = this.run, sp = clamp(speed / 8, 0, 1);
    let cad = 1.45 + speed * .175; const duty = lerp(.62, .3, clamp(speed / 5, 0, 1)) - .06 * clamp((speed - 5) / 3, 0, 1);
    this.duty = duty; { const e = 1 - Math.exp(-dt * 26), n = Math.hypot(lx, lz) || 1; if (speed > .3) { this.dx = lerp(this.dx, lx / n, e); this.dz = lerp(this.dz, lz / n, e); } }
    if (this.touch >= 0 && speed > 1) { // Schritt so takten, dass beim nächsten Kontakt ein Fuß vorn am Ball ist
      const rest = Math.max(.05, (1 - this.touch) * this.touchT); let e = (.97 - this.phase - cad * rest) % .5; if (e > .25) e -= .5; if (e < -.25) e += .5; cad += clamp(e / rest, -cad * .22, cad * .22);
    }
    const stride = speed / cad, old = this.phase; this.phase = (this.phase + cad * dt * (speed > .15 ? 1 : 0)) % 1;
    this.footDown = Math.floor(old * 2) !== Math.floor(this.phase * 2) && speed > 1;
    this.lean.x = lerp(this.lean.x, clamp(ax * .017, -.34, .34), 1 - Math.exp(-dt * 9));
    this.lean.z = lerp(this.lean.z, clamp(az * .016, -.3, .28), 1 - Math.exp(-dt * 9));

    let K = 0, kt = 0; const Z = TRITT[this.art];
    if (this.kickT >= 0) { this.kickT += dt; kt = this.kickT; K = ss(kt, 0, .04) * (1 - ss(kt, Z.te - .17, Z.te)); if (kt > Z.te) { this.kickT = -1; K = 0; } }
    if (K > 0 && !this.um && kt > Z.tr + .1) { this.um = true; if (speed > 1) this.phase = (duty + .06 + (this.kickSide < 0 ? .5 : 0)) % 1; } // danach läuft das Standbein weiter
    const kp = ss(kt, Z.tr * .6, Z.tr + .06), kd = this.kickSide, am = Z.am * (this.art === 'schuss' ? .75 + .35 * this.kickPow : 1), hol = ss(kt, 0, Z.tr * .6) * (1 - ss(kt, Z.tr * .6, Z.tr * 1.1)), KB = K * am; // kp: 0 = ausgeholt, 1 = durchgeschwungen
    const ph = this.phase * Math.PI * 2, c = this.pose ? this.cheer : 0, hop = 0;

    // Grätsche, Hechtsprung, Ball halten, Sturz: weich eingeblendet
    const ez = (a: number, t: number, s: number) => lerp(a, t, 1 - Math.exp(-dt * s));
    this.S = ez(this.S, this.slide, this.slide ? 26 : 9); this.To = ez(this.To, this.tor, 8);
    { // Hechtsprung und Aufstehen haben feste Zeitkurven
      if (this.dive && (!this.hS || this.auf > 0)) { this.hS = Math.sign(this.dive); this.auf = 0; this.hY = this.diveY; this.x0.copy(this.root.position); } if (this.dive) { this.hS = Math.sign(this.dive); this.hT = this.diveT; this.hY = ez(this.hY, this.diveY, 25); }
      else if (this.hS) { this.auf += dt / (speed > 1.5 ? .45 : HOCH); if (this.auf >= 1) { this.hS = this.auf = 0; } }
      this.hW = this.hS ? this.dive ? ez(this.hW, 1, 45) : 1 - ss(this.auf, .72, 1) : 0; this.D = this.hS * this.hW; } this.Hh = ez(this.Hh, this.hold, 14); this.Fl = ez(this.Fl, this.fall, this.fall ? 20 : 7);
    const HE: Hecht = hecht(this.hT, this.hY), au = this.auf; if (au > 0) Object.assign(HE, aufstehen(HE, au));
    const To = this.To, S = this.S, D = this.D, aD = Math.abs(D), Hh = this.Hh, Fl = this.Fl, low = Math.max(S, Fl);
    this.AH = ez(this.AH, this.air === 1 ? 1 : 0, 18); this.AB = ez(this.AB, this.air === 3 ? 1 : 0, this.air === 3 ? 24 : 6); this.AV = ez(this.AV, this.air === 2 ? 1 : 0, 16); if (this.air) this.At = this.airT;
    const AH = this.AH, AB = this.AB, AV = this.AV, at = this.At, up = at < 1 ? Math.sin(at * Math.PI / 2) : Math.cos(Math.min(1, (at - 1) * 1.5) * Math.PI / 2), snap = ss(at, .72, 1.12), hipY = at < 1 ? lerp(.62, Math.max(.72, this.airY - .62), up) : lerp(.17, Math.max(.72, this.airY - .62), Math.max(0, up));
    this.TK = ez(this.TK, this.trick, this.trick ? 30 : 12); this.FO = ez(this.FO, this.fooled, this.fooled ? 16 : 7); const TK = this.TK, FO = this.FO, tt = this.trickT, ts = this.trickSide, fake = Math.sin(clamp(tt / .7, 0, 1) * Math.PI), wob = Math.sin(B0 * 15);
    this.Be = ez(this.Be, this.bereit, 7); this.Br = ez(this.Br, this.brust, 12); this.Ni = ez(this.Ni, this.nick, 6); if (this.fang && this.Fa < .1) this.faS = Math.abs(this.ball.x) > .06 ? Math.sign(this.ball.x) : this.phase > .32 && this.phase < .82 ? -1 : 1; this.Fa = ez(this.Fa, this.fang, this.fang ? 20 : 9);
    this.ruht = this.touch >= 0 && speed < .5 ? this.ruht + dt : 0; this.Ru = ez(this.Ru, this.ruht > .7 && K === 0 ? 1 : 0, 9); const Be = this.Be, bremst = clamp((-az - 9) / 22, 0, 1) * r, wieg = Math.sin(B0 * .9) * (1 - r) * (1 - K);
    const seit = clamp(Math.atan2(this.dx, Math.max(this.dz, .3)), -.9, .9) * .55 * r, WX = wieg * .022;
    // Torwart mit Ball: haT = Sekunden seit dem Fangen; tief gefangen geht er in die Hocke, hoch gefangen streckt und hebt er sich, der Aufprall federt nach
    if (this.hold && !this.haT) this.haY = this.ball.y; this.haT = this.hold ? this.haT + dt : 0; if (this.wurf) this.Wk = this.wurf; this.Wu = this.wurf ? ss(this.wurfT, 0, .1) * (1 - ss(this.wurfT, WURF_T[this.wurf].ende - .3, WURF_T[this.wurf].ende)) : ez(this.Wu, 0, 14); this.Zg = ez(this.Zg, this.hold && !this.wurf ? this.zeigen : 0, 12);
    const wt = this.wurfT, wk = this.Wk, W = this.Wu * (1 - aD), wl = WURF_T[wk].los, voll = 1 - r * .8, steht = (1 - aD) * (1 - W), stoss = Hh * steht * Math.exp(-this.haT * 9) * Math.sin(Math.min(this.haT * 20, Math.PI)), tief = Hh * steht * clamp(.72 - this.ball.y, 0, .57) + W * (wk === 'kurz' ? .42 * ss(wt, .02, .26) * (1 - ss(wt, wl + .06, .72)) : 0), hoch = Math.max(this.Gr * To * ss(this.griffY, 1.3, 1.7), Hh * steht * ss(this.ball.y, 1.2, 1.6)) * .15 + W * (wk === 'weit' ? .05 * ss(wt, .3, wl) * (1 - ss(wt, wl, wl + .15)) : 0);
    // Becken: am tiefsten mitten im Bodenkontakt, am höchsten in der Flugphase
    const bob = -Math.cos((this.phase - duty / 2) * Math.PI * 4) * lerp(.014, .032, clamp(speed / 5, 0, 1)) * r - bremst * .06 - Be * .035 * (1 - r * .6) + Be * (1 - r) * Math.abs(Math.sin(B0 * 5)) * .012 - To * (.085 + .018 * Math.sin(B0 * 7.5)) - this.Gr * To * clamp(.85 - this.griffY, 0, .7) * .42;
    b[0].position.set(WX, .70 - .05 * r - .03 * sp + bob - .012 * (1 - r) - .055 * KB * (1 - ss(kt, Z.tr, Z.tr + .12)) + .05 * KB * this.kickPow * ss(kt, Z.tr + .02, Z.tr + .14) + hop, 0);
    b[0].rotation.set(.1 * r + .1 * sp + this.lean.z * .6 - .22 * KB * kp + .08 * Be, Math.cos(ph) * .2 * r * (1 - K) + seit + KB * kd * lerp(.6, -.55, kp), -this.lean.x + Math.sin(ph) * .045 * r - wieg * .03 + KB * kd * .16, 'YXZ');
    b[0].position.y += hoch - tief * .5; b[0].rotation.x += tief * .75 - stoss * .16;
    b[0].position.y = lerp(lerp(b[0].position.y, .17, low), HE.hy, aD); b[0].position.x = lerp(b[0].position.x, this.hS * HE.hx, aD); b[0].rotation.x += To * .2 + this.Gr * To * clamp(.85 - this.griffY, 0, .7) * .5;
    b[0].rotation.x = lerp(lerp(b[0].rotation.x, -.75, S), .9, Fl * (1 - S)); b[0].rotation.y = lerp(b[0].rotation.y, .35, S); b[0].rotation.z = lerp(b[0].rotation.z, -this.hS * HE.roll, aD);
    if (AH > .01) { b[0].position.y += AH * Math.max(0, this.airY - 1.42) * Math.max(0, up); b[0].rotation.x = lerp(b[0].rotation.x, lerp(-.22, .2, snap), AH); }
    if (AV > .01) { b[0].rotation.z = lerp(b[0].rotation.z, .42 * ss(this.airY, .4, 1), AV); }
    if (AB > .01) { b[0].position.y = lerp(b[0].position.y, hipY, AB); b[0].rotation.x = lerp(b[0].rotation.x, at < 1 ? lerp(-.2, -1.5, ss(at, .05, .8)) : -1.5, AB); b[0].rotation.y = lerp(b[0].rotation.y, 0, AB); b[0].rotation.z = lerp(b[0].rotation.z, 0, AB); }
    if (TK > .01) { b[0].position.y -= .07 * TK * fake; b[0].position.x += ts * .09 * TK * fake; b[0].rotation.z -= ts * .24 * TK * fake; b[0].rotation.y += ts * .4 * TK * fake; }
    if (FO > .01) { b[0].position.y -= .1 * FO; b[0].rotation.x = lerp(b[0].rotation.x, -.24, FO); b[0].rotation.z += wob * .2 * FO; }
    // Zweikampf: tief stehen und sich mit der Schulter gegen den anderen lehnen; einer schiebt, der andere gibt nach
    { const Z = this.duell, e = 1 - Math.exp(-dt * 12); if (Z.w > 0) { if (this.Zw < .04) { this.zx = Z.x; this.zz = Z.z; this.zr = Z.rolle; } this.zx = lerp(this.zx, Z.x, e); this.zz = lerp(this.zz, Z.z, e); this.zr = lerp(this.zr, Z.rolle, e); if (Math.abs(this.zx) > .2) this.za = Math.sign(this.zx); if (!this.Zb || this.Zb < .05) this.zs = Math.abs(this.ball.x) > .05 ? Math.sign(this.ball.x) : -this.za; }
      this.Zw = ez(this.Zw, Z.w * (1 - .4 * Fl), Z.w > this.Zw ? 11 : 7); this.Zb = ez(this.Zb, Z.block, Z.block ? 24 : 12); this.zp = ez(this.zp, Z.druck, 16); if (Z.stolp && this.St < .05) { this.sX = Z.sx; this.sZ = Z.sz; this.sT = 0; } this.sT += dt; this.St = ez(this.St, Z.stolp, Z.stolp ? 24 : 6.5); this.zg = ez(this.zg, Z.w > 0 ? ss(1.05 - Z.d, 0, .3) : 0, 10); }
    const Zw = this.Zw * (1 - S) * (1 - Fl), Zb = this.Zb, St = this.St * (1 - S) * (1 - Fl) * (1 - this.FO), zx = this.zx, zz = this.zz, zr = this.zr, za = this.za, lehn = Zw * (.13 + .07 * this.zp + .09 * Zb), SPI = this.art === 'spitz' ? K : 0, vorn = Math.max(0, zz) * Zw, wx = clamp(zx * 1.5 + za * .45 * vorn, -1, 1);
    if (Zw > .01) { b[0].position.y -= Zw * (.055 + .055 * Zb); b[0].position.x += zx * (.02 + .03 * this.zp) * Zw; b[0].rotation.z -= wx * lehn; b[0].rotation.x += Math.min(zz, .25) * lehn + .06 * Zw * (1 - vorn); b[0].rotation.y -= wx * (zr > 0 ? .34 : .24) * Zw * (1 - .5 * r); } // von vorn: Schulter statt Kopf voran
    if (St > .01) { const nach = Math.exp(-this.sT * 2.2); b[0].position.y -= .12 * St; b[0].rotation.x += this.sZ * .62 * St * nach; b[0].rotation.z -= this.sX * .5 * St * nach; b[0].rotation.y += Math.sin(this.sT * 13) * .16 * St; }
    if (SPI > .01) { b[0].position.y -= .075 * SPI * kp; b[0].rotation.x += .16 * SPI * kp; }
    // Oberkörper dreht gegen
    const br = Math.sin(B0 * 2.1) * .02 * (1 - r);
    b[1].rotation.set(.06 * r + .1 * sp + br + this.lean.z * .3 + .06 * Be - .16 * this.Br + KB * (.1 - .3 * hol + .2 * kp), -Math.cos(ph) * .2 * r * (1 - K) - seit * .45 - KB * kd * lerp(.55, -.35, kp), this.lean.x * .35);
    b[2].rotation.set(.05 * r + .06 * sp - br - .14 * this.Br + KB * (-.2 * hol + .2 * kp), -Math.cos(ph) * .22 * r * (1 - K) - seit * .45 - KB * kd * lerp(.5, -.3, kp), this.lean.x * .2);
    if (Zw > .01) { b[1].rotation.z -= wx * lehn * .55; b[2].rotation.z -= wx * lehn * .3; b[1].rotation.y -= wx * .2 * Zw; b[1].rotation.x += Zw * (.1 + .12 * Zb) * (1 - .75 * vorn) + Math.min(zz, .2) * lehn * .3; b[2].rotation.x += Zw * .07 * (1 - vorn); }
    if (St > .01) { const g = Math.sin(this.sT * 15) * Math.exp(-this.sT * 3); b[1].rotation.x += St * (.2 * this.sZ - .2 * g); b[1].rotation.z -= St * (this.sX * .2 - .1 * g); b[2].rotation.z += St * .14 * g; }
    if (stoss > .01) { b[1].rotation.x += stoss * .3; b[2].rotation.x += stoss * .25; }
    if (W > .01) { // Abwurf: ausdrehen, dann zieht die Hüfte den Rumpf herum
      const aus = ss(wt, 0, wl * .65), durch = ss(wt, wl * .68, wl + .1), dreh = W * voll * (wk === 'kurz' ? lerp(.3 * aus, -.28, durch) : wk === 'weit' ? lerp(.62 * aus, -.5, durch) : 0), beug = W * (wk === 'kurz' ? .12 : wk === 'weit' ? lerp(-.2 * aus, .3, durch) * (1 - .5 * ss(wt, wl + .1, WURF_T.weit.ende)) : lerp(.1 * aus, -.06, durch));
      b[0].rotation.y += dreh * .45; b[1].rotation.y += dreh * .55; b[2].rotation.y += dreh * .5; b[1].rotation.x += beug * .6; b[2].rotation.x += beug * .6; if (wk === 'weit') b[1].rotation.z += W * lerp(.16 * aus, -.12, durch); }
    { // Kopf bleibt ruhig: gleicht die Neigung des Rumpfs aus und schaut zum Ball
      const rumpf = b[0].rotation.x * (1 - low) * (1 - AB) + b[1].rotation.x + b[2].rotation.x, nx = this.Ni + .22 * K; b[3].rotation.set(-rumpf * .36 + nx * .4, look * .4 + Math.cos(ph) * .1 * r * (1 - K), this.lean.x * .3); b[4].rotation.set(-rumpf * .38 + nx * .6, look * .5 + Math.cos(ph) * .1 * r * (1 - K), this.lean.x * .35 - wieg * .03); }
    if (vorn > .01) { b[3].rotation.z += wx * .16 * vorn; b[4].rotation.z += wx * .2 * vorn; b[4].rotation.x -= .08 * vorn; } // Kopf weicht dem anderen aus
    if (AH > .01) { b[1].rotation.x = lerp(b[1].rotation.x, lerp(-.38, .4, snap), AH); b[2].rotation.x = lerp(b[2].rotation.x, lerp(-.25, .3, snap), AH); b[4].rotation.x = lerp(b[4].rotation.x, lerp(-.3, .25, snap), AH); }
    if (AB > .01) { b[1].rotation.x = lerp(b[1].rotation.x, lerp(0, .3, snap), AB); b[4].rotation.x = lerp(b[4].rotation.x, .45, AB); }
    if (TK > .01) { b[2].rotation.z -= ts * .3 * TK * fake; b[4].rotation.z += ts * .25 * TK * fake; } if (FO > .01) { b[1].rotation.x += .2 * FO; b[2].rotation.z -= wob * .22 * FO; }
    if (aD > .01) { const st = ss(this.hT, .08, .28) * (1 - ss(this.hT, .45, .65)); b[1].rotation.z -= this.hS * .16 * st * aD; b[2].rotation.z -= this.hS * .14 * st * aD; b[1].rotation.x = lerp(b[1].rotation.x, -.1 * st + .12, aD); b[2].rotation.x = lerp(b[2].rotation.x, -.06 * st, aD); b[4].rotation.z += this.hS * .3 * aD * (HE.roll / 1.5); b[4].rotation.x = lerp(b[4].rotation.x, -.12, aD); }
    if (c > .01) { // Jubel: jede Größe folgt ihrem Ziel wie an einer gedämpften Feder und schwingt ein wenig nach
      const P = this.weich, Z = this.pose!, g = c * (1 - r * .45), neu = this.cheer < .06; for (const k of FEDER) { const w = k === 'luft' || k === 'knie' ? 0 : 11; if (neu || !w) { P[k] = neu ? Z[k] : lerp(P[k], Z[k], 1 - Math.exp(-dt * 38)); this.wv[k] = 0; } else for (let i = 0; i < 2; i++) { const h = Math.min(dt, .05) / 2; this.wv[k] += ((Z[k] - P[k]) * w * w - this.wv[k] * 1.25 * w) * h; P[k] += this.wv[k] * h; } }
      b[0].position.y = lerp(b[0].position.y - P.tief * g, .355, P.knie * c) + P.luft * c; b[0].position.x += P.seit * c * (1 - r); b[0].rotation.x += P.neig * .35 * g; b[1].rotation.x += P.neig * .35 * g; b[2].rotation.x += P.neig * .3 * g; b[0].rotation.y += P.dreh * .3 * c; b[1].rotation.y += P.dreh * .35 * c; b[2].rotation.y += P.dreh * .35 * c; b[0].rotation.z += (P.roll * .35 - P.seit * .9) * c; b[1].rotation.z += (P.roll * .35 + P.seit * .7) * c; b[2].rotation.z += (P.roll * .3 + P.seit * .5) * c; b[3].rotation.x += (P.nick * .4 - P.neig * .3) * c; b[4].rotation.x += (P.nick * .6 - P.neig * .3) * c; b[3].rotation.y += (P.blick - P.dreh) * .45 * c; b[4].rotation.y += (P.blick - P.dreh) * .55 * c; b[3].rotation.z -= P.roll * .3 * c; b[4].rotation.z -= P.roll * .3 * c; }
    // Arme
    for (const s of [-1, 1]) {
      const A = b[s < 0 ? 5 : 7], F = b[s < 0 ? 6 : 8], sw = Math.cos(ph) * s;
      let x = sw * lerp(.5, 1.05, sp) * r + .15 * r + .1 * (1 - r) + wieg * s * .05, z = s * (.17 + .08 * r + .1 * sp), e = -(.34 - .16 * r + r * lerp(.8, 1.4, sp) - sw * .38 * r); if (this.touch >= 0) z += s * .13 * r; z = lerp(z, s * .42, Be * (1 - r * .7)); e = lerp(e, -.95, Be * (1 - r * .7)); x = lerp(x, -.25, Be * (1 - r * .7)); z = lerp(z, s * 1.15, this.Br); z += s * bremst * .5; x = lerp(x, -.3 + Math.sin(B0 * 7.5 + s * .6) * .06, To); z = lerp(z, s * .82, To); e = lerp(e, -.62, To);
      const kx = s === kd ? lerp(-.75, .95, kp) : lerp(.95, -1.05, kp), KA = Math.min(1, K * (am > .55 ? 1 : .75));
      if (Zw > .01) { const fern = s !== za, k = Zw * (fern ? .8 : .5) * (1 - .4 * r); x = lerp(x, fern ? -.15 - .25 * this.zp : -.4, k); z = lerp(z, s * (fern ? .95 + .12 * this.zp : .8), k); e = lerp(e, fern ? -.75 : -1.2, k); }
      if (St > .01) { x = lerp(x, -.3 + Math.sin(this.sT * 16 + s * 1.3) * Math.exp(-this.sT * 3.2), St); z = lerp(z, s * (1.05 + .25 * Math.cos(this.sT * 16 + s)), St); e = lerp(e, -.85, St); }
      x = lerp(x, kx, KA); z = lerp(z, s * lerp(1.15, s === kd ? .75 : .45, kp) * Math.min(1, .45 + am * .6), KA); e = lerp(e, s === kd ? -.5 : lerp(-.25, -.8, kp), KA);
      x = lerp(x, s < 0 ? .9 : -.3, S); z = lerp(z, s * (s < 0 ? .55 : 1.1), S); e = lerp(e, -.2, S);
      x = lerp(x, -1.5, Fl * (1 - S)); z = lerp(z, s * .35, Fl * (1 - S)); e = lerp(e, -.1, Fl);
      x = lerp(x, lerp(-1, .7, snap), AH); z = lerp(z, s * 1.15, AH); e = lerp(e, -.9, AH); z = lerp(z, s * 1.25, AV); x = lerp(x, .35, AB); z = lerp(z, s * (at > 1.2 ? .7 : 1.35), AB); e = lerp(e, -.25, AB);
      z = lerp(z, s * 1.05, TK * .8); e = lerp(e, -.6, TK * .8); x = lerp(x, -.3 + wob * s * .7, FO); z = lerp(z, s * 1.35, FO); e = lerp(e, -.35, FO);
      x = lerp(x, -2.3, this.sad); z = lerp(z, s * .5, this.sad); e = lerp(e, -2.1, this.sad);
      A.rotation.set(x, 0, z, 'ZXY'); F.rotation.set(e, 0, 0); A.scale.y = 1;
    }
    { // der nahe Arm hält den Gegner auf Abstand: mit Ball der Unterarm quer, ohne Ball die Hand an seinem Rücken
      const w = Zw * (1 - .45 * r) * (1 - St) * this.zg; if (w > .02) { const L = clamp(this.duell.d / this.mass - .19, .24, .5); this.greifen(w, s => V().set(zx * L + s * .07 * Math.abs(zz), (zr > 0 ? .88 : .97) - Zw * .06 + .03 * this.zp, zz * L + .05), 1.05, za); } }
    this.Gr = ez(this.Gr, this.griff, this.griff ? 22 : 9); if (this.Gr > .01 && Hh < .9) this.greifen(this.Gr, s => V().set(this.griffX + s * this.griffW, this.griffY + hop, this.griffZ), 1.55);
    if (c > .01) { const P = this.pose!, neu = this.cheer < .06, q = Q(), o = V(), w = P.zieh; for (const i of [0, 1, 2]) { o.add(b[i].position.clone().applyQuaternion(q)); q.multiply(b[i].quaternion); }
      for (const s of [-1, 1] as const) { const H = this.haende[s], v = this.hv[s], z = V().set(...P.h[s] as Drei); this.hwelt[s] = neu ? P.welt[s] : lerp(this.hwelt[s], P.welt[s], 1 - Math.exp(-dt * (w > 40 ? 60 : 16))); if (neu || w > 40) { H.lerp(z, neu ? 1 : 1 - Math.exp(-dt * w)); v.set(0, 0, 0); } else for (let i = 0; i < 2; i++) { const h = Math.min(dt, .05) / 2; v.addScaledVector(z.clone().sub(H), w * w * h).multiplyScalar(Math.exp(-1.2 * w * h)); H.addScaledVector(v, h); } }
      if (this.Gr < .5) this.greifen(c, s => { const H = this.haende[s as 1], p = H.clone(); p.y -= .95; return p.applyQuaternion(q).add(o).lerp(H, this.hwelt[s as 1]); }, 1.22); }
    if (Hh > .01 && (this.hold || aD > .5) || W > .01) this.halten(Hh, W, aD, hop);
    if (aD > .01 && !this.hold) { // beide Hände zum Ball, die obere führt; beim Aufstehen stützt die untere
      const g = this.hS, ro = HE.roll, stz = ss(au, 0, .25), n = V().set(-g * Math.cos(ro), Math.sin(ro), 0); this.greifen(aD, s => { const unten = s === g, p = V().set(g * HE.handX, HE.handY, .12).addScaledVector(n, unten ? -.085 : .085); return au > 0 && !unten ? p.lerp(V().set(-g * .2, .55, .25), stz) : p; }, 1.12); }
    // Beine
    for (const s of [-1, 1]) {
      const p = (this.phase + (s < 0 ? 0 : .5)) % 1, half = Math.min(duty * stride / 2, .42);
      let z: number, y: number, pit: number, aus = .3 * (1 - r); const vor = Math.max(0, this.dz), hub = lerp(.3, 1, ss(speed, .8, 7)) * lerp(.55, 1, vor);
      if (p < duty) { const u = p / duty; z = lerp(half, -half, u); y = .07 + ss(u, .55, 1) * .07 * r; pit = lerp(-.18, 0, ss(u, 0, .25)) + ss(u, .55, 1) * .75; }
      else { const u = (p - duty) / (1 - duty); z = kurve(SU, SZ, u) * half + kurve(SU, SD, u) * (.5 + sp); y = .07 + (kurve(SU, SY, u) - .07) * lerp(hub, 1, u < .15 ? 1 - u / .15 : u > .9 ? (u - .9) * 10 : 0); pit = kurve(SU, SP, u) * lerp(.6, 1, hub); }
      pit *= lerp(.35, 1, vor); const breit = s * (lerp(.112, .055, r) + To * .075 + Zw * .045 + Math.abs(this.dx) * .055 * r + Be * .05), tgt = V().set(breit + z * this.dx * r, lerp(.07, y, r), lerp(s * .035 * (1 - Be), z * this.dz + .02, r)); pit *= r;
      // Dribbeln: der vordere Fuß schiebt den Ball an, im Stand ruht die Sohle auf ihm
      if (this.touch >= 0 && K === 0) { const T = this.touchT, w = Math.max(ss(this.touch, 1 - .13 / T, 1), 1 - ss(this.touch, 0, .1 / T)) * (p > .72 || p < .1 ? 1 : 0) * ss(speed, .8, 2) * .85; if (w > 0) { tgt.lerp(V().set(clamp(this.ball.x, -.26, .26) + s * .04, .1, clamp(this.ball.z - .29, .1, .5)), w); pit = lerp(pit, .3, w); aus = -.25 * w; }
        if (this.Ru > .01 && s === 1) { tgt.lerp(V().set(clamp(this.ball.x, -.2, .2) + .02, .355, clamp(this.ball.z - .05, .1, .42)), this.Ru); pit = lerp(pit, .12, this.Ru); } }
      if (Zb > .01 && K < .5) { // Gerangel: ein Fuß drückt gegen den Ball, das andere Bein stemmt sich hinten ein
        const j = Math.max(0, Math.sin(this.t * 19 + (zr > 0 ? 0 : 2))); if (s === this.zs) { tgt.lerp(V().set(clamp(this.ball.x, -.3, .3), .1 + .05 * j, clamp(this.ball.z - .2 - .05 * j, .06, .5)), Zb); pit = lerp(pit, .15, Zb); aus = lerp(aus, .8, Zb); } else { tgt.lerp(V().set(s * .17 - zx * .06, .08, -.24 - .03 * this.zp), Zb); pit = lerp(pit, .45, Zb); aus = lerp(aus, .5, Zb); } }
      if (St > .01) { // hastige kleine Ausfallschritte in Stoßrichtung
        const q = this.sT * 17 + (s > 0 ? 0 : Math.PI), h = Math.max(0, Math.sin(q)), w = Math.exp(-this.sT * 1.4); tgt.lerp(V().set(s * .13 + this.sX * (.16 - .2 * Math.cos(q)) * w, .07 + .14 * h * w, this.sZ * (.12 - .26 * Math.cos(q)) * w), St * (1 - .55 * r)); pit = lerp(pit, .35 * h, St * (1 - r)); }
      // Annahme: Fuß geht dem Ball entgegen und gibt nach
      if (this.Fa > .01 && s === this.faS && K === 0) { const d = Math.hypot(this.ball.x, this.ball.z) || 1, l = clamp(d - .22, .12, .42); tgt.lerp(V().set(clamp(this.ball.x / d * l, -.3, .3) + s * .03, clamp(this.ball.y - .03, .1, .45), Math.max(.05, this.ball.z / d * l)), this.Fa); pit = lerp(pit, -.15, this.Fa); aus = .95 * this.Fa; }
      if (K > 0) {
        if (s === kd) { // Schussbein: Oberschenkel zieht, Unterschenkel schnappt nach, im Treffmoment ist der Fuß am Ball
          const ab = this.art === 'pass' ? .2 : this.art === 'chip' ? .27 : .25, tf = clamp(this.ball.z - ab, .12, .42), F = kurve(Z.t, Z.f.map(v => v ?? tf), kt), ho = (W > .01 && wk === 'abstoss' ? .2 * ss(kt, .07, Z.tr) * (1 - ss(kt, .3, .42)) : 0) + (this.art === 'schuss' ? ss(kt, .16, .26) * (1 - ss(kt, .27, .42)) * .36 * this.kickPow : 0), A = clamp(this.kickA, -1, 1), bx = clamp(this.ball.x, -.2, .2) * (1 - ss(kt, Z.tr, Z.tr + .12));
          tgt.lerp(V().set(bx + s * kurve(Z.t, Z.x, kt) + Math.sin(A) * F, kurve(Z.t, Z.y, kt) + ho, Math.cos(A) * F), K); pit = lerp(pit, kurve(Z.t, Z.p, kt), K); aus = Z.auf * K * ss(kt, .02, .07) * (1 - ss(kt, Z.te - .2, Z.te - .05)) - A * s * .5 * K;
        } else { // Standbein pflanzt neben dem Ball und bleibt stehen, der Körper geht darüber hinweg
          const z1 = clamp(this.ball.z - .22, .1, .3) - speed * Math.max(0, kt - .03), zz = Math.max(-.4, z1), kw = K * (1 - ss(kt, Z.tr + .1, Z.tr + .22)); tgt.lerp(V().set(s * .1, .07 + ss(-zz, .12, .4) * .08, zz), kw); pit = lerp(pit, ss(-zz, .12, .4) * .7, kw); }
      }
      if (W > .01 && wk !== 'abstoss' && r < .9) { // Ausfallschritt: das andere Bein geht vor, das hintere drückt nach
        const vorn = s === -1, u = vorn ? ss(wt, .06, wl * .62) : 0, z1 = vorn ? lerp(0, wk === 'kurz' ? .3 : .3, u) : -.17, lift = vorn ? Math.sin(clamp((wt - .06) / (wl * .56), 0, 1) * Math.PI) * .13 : 0, heb = vorn ? 0 : ss(wt, wl - .05, wl + .12) * (wk === 'weit' ? .1 : .05); tgt.lerp(V().set(s * .12, .07 + lift + heb, z1), W * voll); pit = lerp(pit, vorn ? -.2 * (1 - u) : .25 + heb * 5, W * voll); }
      if (hoch > .01) { tgt.y += hoch * .55; pit += hoch * 4; }
      if (TK > .01) { // der Fuß kreist außen um den Ball herum, das andere Bein steht
        if (s === ts) { const u = ss(tt, .02, .72), an = lerp(-2.7, 1.5, u) , cx = Math.cos(an) * .27, cz = Math.sin(an) * .22; tgt.lerp(V().set(s * (.05 + cx), .13 + Math.sin(u * Math.PI) * .2, .47 + cz), TK); pit = lerp(pit, .35, TK); } else { tgt.lerp(V().set(s * .13, .07, .02), TK * .85); pit = lerp(pit, 0, TK); } }
      if (FO > .01) { tgt.lerp(V().set(s * .2, .07 + Math.max(0, wob * s) * .1, s * .13), FO); pit = lerp(pit, -.2, FO); }
      if (S > .01) { tgt.lerp(s === 1 ? V().set(.06, .12, .6) : V().set(-.16, .08, .26), S); pit = lerp(pit, s === 1 ? -.7 : .5, S); }
      if (Fl > .01) { tgt.lerp(V().set(s * .12, .12, -.5), Fl * (1 - S)); pit = lerp(pit, 1.4, Fl); }
      if (AH > .01) { tgt.lerp(V().set(s * .09, .1 + Math.max(0, up) * Math.max(0, this.airY - 1.42) + (s > 0 ? .12 : 0) * up, lerp(-.3, .06, snap) * up), AH); pit = lerp(pit, .8 * Math.max(0, up), AH); }
      if (AV > .01 && s === 1 && K > 0) tgt.lerp(V().set(.3, lerp(.35, this.airY, ss(at, .55, 1)) * (at > 1 ? .9 : 1), lerp(-.42, .42, ss(at, .6, 1.15))), AV * K);
      if (AB > .01) { // Schere: erst das freie Bein hoch, dann schlägt das Schussbein über den Kopf
        const hy = b[0].position.y, q = s === 1 ? ss(at, .62, 1) : ss(at, .1, .55), dn = s === 1 ? ss(at, 1.05, 1.4) : ss(at, .6, 1.1), low1 = V().set(s * .08, Math.max(.07, hy - .5), .22), hi = V().set(s * .07, hy + .57, s === 1 ? lerp(.1, -.22, ss(at, .9, 1.25)) : .16), end = V().set(s * .11, Math.max(.09, hy + (at > 1.4 ? -.08 : .05)), .54);
        tgt.lerp(low1.lerp(hi, q).lerp(end, dn), AB); pit = lerp(pit, .5, AB); }
      if (aD > .01) { // das ferne Bein drückt vom Boden ab, das nahe macht den Seitschritt und zieht dann an
        const g = this.hS, q = Q().setFromEuler(b[0].rotation), W = (x: number, y: number, z: number) => V().set(x, y, z).applyQuaternion(q).add(b[0].position), ht = this.hT, land = ss(ht, .42, .62), nah = s === g, luft = nah ? W(g * .09, lerp(-.4, -.44, land), lerp(.2, .24, land)) : W(-g * .08, lerp(-.585, -.5, land), lerp(-.1, .04, land));
        const wo = this.root.position, ry = this.root.rotation.y, mx = ((wo.x - this.x0.x) * Math.cos(ry) - (wo.z - this.x0.z) * Math.sin(ry)) / this.mass, boden = nah ? V().set(g * (.17 + .2 * ss(ht, 0, .09)) - mx, .07 + .07 * Math.sin(clamp(ht / .09, 0, 1) * Math.PI), .04) : V().set(-g * .17 - mx, .07 + .06 * ss(ht, .1, .2), 0);
        const t2 = boden.lerp(luft, nah ? ss(ht, .1, .22) : ss(ht, .15, .27)); t2.y = Math.max(t2.y, .06); if (au > 0) t2.lerp(V().set(s * .15 + g * HE.hx * .6 * (1 - ss(au, .5, 1)), .07, nah ? .1 : -.12), ss(au, .1 + (nah ? 0 : .14), .5 + (nah ? 0 : .14)));
        tgt.lerp(t2, aD); pit = lerp(pit, nah ? .25 : lerp(.2, .95, ss(ht, .06, .18)) * (1 - land * .4), aD * (1 - ss(au, .1, .5))); }
      if (c > .01) { // Jubel: das freie Bein entlastet, im Sprung und auf dem Arm hängen die Unterschenkel nach hinten, auf den Knien liegen sie flach
        const P = this.weich, u = clamp(-s * P.seit * 16, 0, 1) * (1 - r) * (1 - P.knie) * c, l = clamp(P.luft * 5, 0, 1) * c; tgt.y += .03 * u; tgt.z += .05 * u; pit += .45 * u; if (l > 0) { tgt.lerp(V().set(s * .12, .16 + P.luft * .9, -.17 - s * .04), l); pit = lerp(pit, 1, l); } if (P.knie > .01) { tgt.lerp(V().set(s * .13, .06, -.27), P.knie * c); pit = lerp(pit, 1.4, P.knie * c); } }
      this.leg(s, tgt, pit, aus);
    }
    // Kein Gelenk dreht schneller, als ein Kind es könnte: fängt Sprünge zwischen zwei Bewegungen ab
    const lim = dt * (K > 0 ? 62 : c > .5 ? this.pose!.zieh > 40 ? 33 : 20 : 34); for (let i = 5; i < 15; i++) { const q = b[i].quaternion, a = this.alt[i - 5], w = a.angleTo(q); if (dt > 0 && w > lim) q.copy(a.slerp(q, lim / w)); a.copy(q); }
  }
  /** Pose für das Replay sichern bzw. zwischen zwei Aufnahmen überblenden (64 Zahlen pro Kind) */
  save(o: Float32Array, i: number) { const r = this.root, h = this.bones[0].position; o[i] = r.position.x + Math.cos(r.rotation.y) * h.x * this.mass; o[i + 1] = r.position.z - Math.sin(r.rotation.y) * h.x * this.mass; o[i + 2] = Math.sin(r.rotation.y); o[i + 3] = Math.cos(r.rotation.y); o[i + 4] = h.y; this.bones.forEach((b, k) => b.quaternion.toArray(o as any, i + 5 + k * 4)); }
  load(a: Float32Array, b: Float32Array, i: number, t: number) { const L = (k: number) => lerp(a[i + k], b[i + k], t); this.bones[5].scale.y = this.bones[7].scale.y = 1; this.root.position.set(L(0), 0, L(1)); this.root.rotation.y = Math.atan2(L(2), L(3)); this.bones[0].position.set(0, L(4), 0); this.bones.forEach((q, k) => { const j = i + 5 + k * 4; THREE.Quaternion.slerpFlat(tmpQ, 0, a as any, j, b as any, j, t); q.quaternion.fromArray(tmpQ); }); }
  sit() { // für Zuschauer auf der Bank
    const b = this.bones; b[0].position.set(0, .5, 0); b[0].rotation.set(-.1, 0, 0); b[1].rotation.set(.12, 0, 0);
    for (const s of [-1, 1]) { b[s < 0 ? 5 : 7].rotation.set(-.55, 0, s * .12); b[s < 0 ? 6 : 8].rotation.set(-.7, 0, 0); this.leg(s, V().set(s * .1, .07, .36), 0); }
  }
  /** Arme so beugen, dass die Hände den Gegenstand seitlich fassen; über dem Kopf strecken sie sich ein wenig */
  greifen(w: number, ziel: (s: number) => THREE.Vector3, max: number, nur = 0) {
    const b = this.bones, q = Q(), o = V(); for (const i of [0, 1, 2]) { o.add(b[i].position.clone().applyQuaternion(q)); q.multiply(b[i].quaternion); } const inv = q.clone().invert(), U0 = .185, L0 = .205;
    for (const s of nur ? [nur] : [-1, 1]) {
      const A = b[s < 0 ? 5 : 7], F = b[s < 0 ? 6 : 8], S = A.position.clone().applyQuaternion(q).add(o), d = ziel(s).sub(S), D = d.length(), k = clamp(D / ((U0 + L0) * .985), 1, max), u = U0 * k, l = L0 * k, L = clamp(D, .08, u + l - .002); d.normalize();
      const pol = V().set(s * .75, -.8, -.25).applyQuaternion(max < 1.5 ? q : tmpI), f = pol.addScaledVector(d, -pol.dot(d)).normalize(), a = Math.acos(clamp((u * u + L * L - l * l) / (2 * u * L), -1, 1)), e = d.clone().multiplyScalar(Math.cos(a)).addScaledVector(f, Math.sin(a)), h = d.clone().multiplyScalar(L).addScaledVector(e, -u).normalize();
      const AB = V().set(0, -1, 0), qa = Q().setFromUnitVectors(AB, e.applyQuaternion(inv)), qf = Q().setFromUnitVectors(AB, h.applyQuaternion(inv).applyQuaternion(qa.clone().invert()));
      A.quaternion.slerp(qa, w); F.quaternion.slerp(qf, w); A.scale.y = lerp(1, k, w);
    }
  }
  /** Arme um den Ball: beim Fangen von beiden Seiten, dann eine Hand darunter und eine darüber; beim Werfen führt die rechte, die linke hält die Waage */
  private halten(H: number, W: number, aD: number, hop: number) {
    const B = this.ball, t = this.wurfT, k = this.Wk, los = WURF_T[k].los, eng = Math.max(ss(this.haT, .12, .4), W > 0 ? 1 : 0), im = W > .01 && this.wurf !== null, frei = im && t >= los, arm = im && k !== 'abstoss';
    const P = (x: number, y: number, z: number) => V().set(x, y + hop, z);
    if (!im) { if (H > .01 && this.hold) this.greifen(H, s => { const p = P(B.x + s * lerp(.135, s > 0 ? .1 : .075, eng), B.y + lerp(-.01, s > 0 ? -.1 : .035, eng), B.z + lerp(-.02, s > 0 ? .035 : .115, eng)); if (s < 0 && this.Zg > .01) p.lerp(P(-.27 + Math.sin(this.t * 6) * .05, 1.13 + Math.sin(this.t * 9) * .04, .38), this.Zg); return p; }, aD > .5 ? 1.12 : 1.25); return; }
    const l = ss(t, .02, .12); this.greifen(Math.max(W, frei ? W : H), s => {
      const am = P(B.x + s * (s > 0 ? .1 : .075), B.y + (s > 0 ? -.1 : .035), B.z + (s > 0 ? .035 : .115)); if (!arm) return frei || t > .24 ? P(s * lerp(.2, .42, ss(t, .24, .4)), lerp(.8, s > 0 ? .86 : 1.04, ss(t, .24, .4)), lerp(.36, s > 0 ? -.3 : .32, ss(t, .24, .44))) : P(B.x + s * .13, B.y - .05, B.z);
      if (s < 0) { const u = ss(t, los * .6, los + .12); return am.lerp(k === 'kurz' ? P(lerp(-.36, -.42, u), lerp(.72, .8, u), lerp(.2, -.2, u)) : P(lerp(-.16, -.27, u), lerp(1.2, .78, u), lerp(.42, -.06, u)), l); }
      if (!frei) return am.lerp(k === 'kurz' ? P(B.x, B.y + .02, B.z - .13) : P(B.x + .02, B.y - .05, B.z - .13), l);
      const u = ss(t, los, los + .2); return k === 'kurz' ? P(lerp(.17, .02, u), lerp(.24, 1.08, u), lerp(.36, .42, Math.sin(u * Math.PI)) * (1 - u * .1)) : P(lerp(.17, -.14, u), lerp(1.4, .62, u), lerp(.3, .26, u) + Math.sin(u * Math.PI) * .14); }, 1.25);
  }
  leg(s: number, tgt: THREE.Vector3, pitch: number, aus = 0) {
    const hip = this.bones[0], T = this.bones[s < 0 ? 9 : 12], S = this.bones[s < 0 ? 10 : 13], F = this.bones[s < 0 ? 11 : 14];
    const hq = Q().setFromEuler(hip.rotation), o = this.restLocal[s < 0 ? 9 : 12].clone().applyQuaternion(hq).add(hip.position);
    const aD = Math.abs(this.D), yaw = Q().setFromAxisAngle(new THREE.Vector3(0, 1, 0), hip.rotation.y * .4 + s * aus * .45).slerp(hq, Math.max(aD, this.AB)), pole = V().set(s * .08, 0, 1).applyQuaternion(yaw);
    const d = tgt.clone().sub(o), L = clamp(d.length(), .12, .597), u = d.normalize(), a = Math.acos(L / .6);
    const f = pole.clone().addScaledVector(u, -pole.dot(u)).normalize();
    const td = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(f, Math.sin(a)), sd = u.clone().multiplyScalar(L).addScaledVector(td, -.3).normalize();
    const side = V().crossVectors(u, f).negate().normalize();
    const face = (dir: THREE.Vector3) => { const y = dir.clone().negate(), z = V().crossVectors(side, y); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, y, z)); };
    const tq = face(td), sq = face(sd), fq = yaw.multiply(Q().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s * aus * .55)).multiply(Q().setFromAxisAngle(X, pitch));
    T.quaternion.copy(hq.invert().multiply(tq)); S.quaternion.copy(tq.invert().multiply(sq)); F.quaternion.copy(sq.invert().multiply(fq));
  }
}
