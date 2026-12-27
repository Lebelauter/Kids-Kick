// Aussehen der Kinder: Körper, Gesicht (gemalte Textur) und Frisuren aus Strähnen. Die Bewegung steckt in kid.ts.
import * as THREE from 'three';

export const B = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, armL: 5, foreL: 6, armR: 7, foreR: 8, thighL: 9, shinL: 10, footL: 11, thighR: 12, shinR: 13, footR: 14 };
type W = [number, number][]; type RGB = [number, number, number]; type V3 = THREE.Vector3;
interface Ring { p: [number, number, number]; r: number; rz?: number; w: W; c: RGB }
export const hex = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const mal = (c: RGB, f: number): RGB => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const helle = (c: RGB) => c[0] * .3 + c[1] * .59 + c[2] * .11;

export type Stil = 'wild' | 'zopf' | 'afro' | 'bob' | 'kurz' | 'lang' | 'zoepfe' | 'kappe' | 'locken' | 'wellen' | 'tief' | 'dutt' | 'iro' | 'stoppel' | 'pilz' | 'muetze';
export interface Look { typ?: number; /** Abweichungen vom Gesicht des Typs */ gs?: Partial<Gesicht>; /** Körperbau, 1 = normal */ breit?: number; kopf?: number; skin: string; hair: string; style: Stil; muster?: number; nr?: number; nrFarbe?: string; extra?: number; zweit?: string; shirt: string; trim: string; shorts: string; socks: string; shoes: string }
export const BUNT = '#e2703b'; // dieser Schuh bekommt Türkis und Gelb dazu

/** Gesichter der zehn Kinder: Augen, Mund (0 lacht, 1 lächelt, 2 grinst), Wimpern, Sprossen, Brauen, Kopfgröße */
export interface Gesicht { iris: string; auge: number; mund: number; wimper: boolean; spross: number; braue: number; kopf: number }
const GESICHT: Gesicht[] = [
  { iris: '#4a2a1c', auge: 1, mund: 0, wimper: false, spross: 0, braue: 1.1, kopf: 1.02 },
  { iris: '#7a4c1e', auge: 1.06, mund: 2, wimper: true, spross: .3, braue: 1.05, kopf: 1.06 },
  { iris: '#77706a', auge: 1.04, mund: 1, wimper: false, spross: .3, braue: .95, kopf: 1.08 },
  { iris: '#5d3320', auge: .95, mund: 0, wimper: true, spross: .15, braue: .85, kopf: .94 },
  { iris: '#33211d', auge: 1.12, mund: 0, wimper: true, spross: 0, braue: 1.05, kopf: 1.1 },
  { iris: '#5f3f20', auge: .97, mund: 0, wimper: false, spross: .12, braue: 1.05, kopf: 1 },
  { iris: '#4d2a1b', auge: .95, mund: 1, wimper: false, spross: 0, braue: 1.2, kopf: 1 },
  { iris: '#5b3a22', auge: 1.02, mund: 0, wimper: true, spross: .55, braue: .95, kopf: 1.02 },
  { iris: '#2f1f1c', auge: .88, mund: 1, wimper: false, spross: 0, braue: 1.15, kopf: .92 },
  { iris: '#4b2b20', auge: 1.1, mund: 1, wimper: true, spross: .75, braue: .95, kopf: 1.08 },
];
const gesicht = (l: Look): Gesicht => ({ ...(GESICHT[l.typ ?? 0] ?? GESICHT[0]), ...l.gs });

// ---------- Kopfform: Einheitskugel → Kopf (Kinn bei y = 1,167)
const HC = [0, 1.343, .012], HR = [.150, .176, .150], KINN = 1.167;
function kopf(v: V3, k = 1, o = new THREE.Vector3()) {
  let { x, y, z } = v; x *= 1 + .05 * Math.exp(-(((y + .35) / .3) ** 2)); if (y < -.5) { const f = 1 + (y + .5) * .32; x *= f; z *= 1 + (y + .5) * .1; } if (z > 0) z *= .95;
  return o.set(HC[0] + x * HR[0] * k, HC[1] + y * HR[1] * k, HC[2] + z * HR[2] * k);
}
/** Punkt auf der Einheitskugel: a = Himmelsrichtung (π/2 vorn), t = Winkel vom Scheitel */
const ku = (a: number, t: number) => new THREE.Vector3(Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t));

class Builder {
  pos: number[] = []; col: number[] = []; si: number[] = []; sw: number[] = []; idx: number[] = []; uv: number[] = []; art: number[] = [];
  strich = 1; // Stärke der Tuschelinie
  vert(x: number, y: number, z: number, c: RGB, w: W, u = 0, v = 0, bild = 0) {
    this.pos.push(x, y, z); this.col.push(...c); this.uv.push(u, v); this.art.push(bild, this.strich);
    for (let i = 0; i < 4; i++) { this.si.push(w[i]?.[0] ?? 0); this.sw.push(w[i]?.[1] ?? 0); }
    return this.pos.length / 3 - 1;
  }
  netz(s: number, n: number, reihen: number) { for (let j = 0; j < reihen; j++) for (let i = 0; i < n; i++) { const a = s + j * n + i, b = s + j * n + (i + 1) % n; this.idx.push(a, b, a + n, b, b + n, a + n); } }
  tube(rings: Ring[], seg = 12) {
    const s = this.pos.length / 3;
    for (const r of rings) for (let i = 0; i < seg; i++) {
      const a = i / seg * Math.PI * 2;
      this.vert(r.p[0] + Math.cos(a) * r.r, r.p[1], r.p[2] + Math.sin(a) * (r.rz ?? r.r), r.c, r.w);
    }
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) {
      const a = s + j * seg + i, b = s + j * seg + (i + 1) % seg;
      if (rings[j].p[1] >= rings[j + 1].p[1]) this.idx.push(a, b, a + seg, b, b + seg, a + seg);
      else this.idx.push(a, a + seg, b, b, a + seg, b + seg);
    }
  }
  blob(c: [number, number, number], r: [number, number, number], bone: number, col: RGB | ((v: V3) => RGB), fn?: (v: V3) => void, nu = 14, nv = 10) {
    const s = this.pos.length / 3, v = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
      const t = j / nv * Math.PI, a = i / nu * Math.PI * 2;
      v.set(Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)); const f = typeof col === 'function' ? col(v) : col; fn?.(v);
      this.vert(c[0] + v.x * r[0], c[1] + v.y * r[1], c[2] + v.z * r[2], f, [[bone, 1]]);
    }
    this.netz(s, nu, nv);
  }
  /** Schlauch entlang einer Bahn, flach auf dem Kopf liegend */
  bahn(p: V3[], w: (s: number) => number, flach: number, c: (s: number, q: V3) => RGB, seg = 6, bone = B.head, mitte?: V3) {
    const s0 = this.pos.length / 3, T = new THREE.Vector3(), U = new THREE.Vector3(), S = new THREE.Vector3(), M = mitte ?? new THREE.Vector3(HC[0], HC[1] - .02, HC[2]), n = p.length - 1;
    p.forEach((q, j) => {
      T.subVectors(p[Math.min(n, j + 1)], p[Math.max(0, j - 1)]).normalize(); U.subVectors(q, M).normalize(); S.crossVectors(U, T); if (S.lengthSq() < 1e-4) S.set(1, 0, 0); S.normalize(); U.crossVectors(T, S).normalize();
      const s = j / n, b = w(s), f = c(s, q);
      for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, x = Math.cos(a) * b, y = Math.sin(a) * b * flach; this.vert(q.x + S.x * x + U.x * y, q.y + S.y * x + U.y * y, q.z + S.z * x + U.z * y, f, [[bone, 1]]); }
    });
    this.netz(s0, seg, n);
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    f('position', this.pos, 3); f('color', this.col, 3); f('uv', this.uv, 2); f('art', this.art, 2); f('skinWeight', this.sw, 4); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setIndex(this.idx); g.computeVertexNormals(); return g;
  }
}

// Ziffern für die Rückennummer, 3 × 5 Felder
const ZEILE = [['111', '101', '101', '101', '111'], ['010', '110', '010', '010', '111'], ['111', '001', '111', '100', '111'], ['111', '001', '111', '001', '111'], ['101', '101', '111', '001', '001'], ['111', '100', '111', '001', '111'], ['111', '100', '111', '101', '111'], ['111', '001', '010', '010', '010'], ['111', '101', '111', '101', '111'], ['111', '101', '111', '001', '111']];

/** Das Gesicht wird gemalt; Einheit Zentimeter, Mitte des Kopfes = 0, y nach unten */
export function malGesicht(l: Look) {
  const S = 384, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!, G = gesicht(l), sk = hex(l.skin), ha = hex(l.hair);
  const css = (q: RGB, a = 1) => `rgba(${q.map(v => Math.round(Math.min(1, v) * 255)).join()},${a})`;
  g.fillStyle = l.skin; g.fillRect(0, 0, S, S); g.translate(S / 2, S / 2); g.scale(S / 30, S / 35.2); g.lineCap = g.lineJoin = 'round';
  const fleck = (x: number, y: number, r: number, q: RGB, a: number) => { const v = g.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, css(q, a)); v.addColorStop(1, css(q, 0)); g.fillStyle = v; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const oval = (x: number, y: number, a: number, b: number, f: string) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
  const rot: RGB = [Math.min(1, sk[0] * 1.02), sk[1] * .58, sk[2] * .5], tief: RGB = [sk[0] * .72, sk[1] * .52, sk[2] * .46], tinte = css(mix([.2, .1, .08], ha, .25));
  fleck(0, -11, 10.5, tief, .6); // Schatten unter dem Pony
  fleck(0, 16.5, 7, tief, .3);
  for (const s of [-1, 1]) { fleck(s * 8.3, 6.6, 4.4, rot, .5); fleck(s * 5.8, 1.6, 4.8, tief, .1); }
  // Sprossen
  const n = Math.max(G.spross, l.extra === 3 ? 1 : 0); if (n) for (let i = 0; i < 46 * n; i++) { const q = (k: number) => { const z = Math.sin(i * 12.9898 + k * 78.233) * 43758.5; return z - Math.floor(z); }, s = i % 2 ? 1 : -1; oval(s * (1.6 + q(1) * 8), 4.9 + q(2) * 3.6 - Math.abs(q(1) - .3), .2 + q(3) * .16, .2 + q(3) * .13, css([sk[0] * .74, sk[1] * .5, sk[2] * .36], .5 + .35 * n)); }
  for (const s of [-1, 1]) {
    const x = s * 5.9, y = 1.6, a = 3.0 * G.auge, b = 3.35 * G.auge;
    g.save(); g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fillStyle = '#fffaf2'; g.fill(); g.clip();
    const v = g.createLinearGradient(0, y - b, 0, y); v.addColorStop(0, 'rgba(90,60,70,.45)'); v.addColorStop(1, 'rgba(90,60,70,0)'); g.fillStyle = v; g.fillRect(x - a, y - b, a * 2, b);
    const ix = x - s * .35, iy = y + .1, ir = 2.25 * G.auge, q = hex(G.iris); oval(ix, iy, ir, ir, css(mal(q, .55))); oval(ix, iy, ir * .87, ir * .87, G.iris); oval(ix, iy + ir * .4, ir * .62, ir * .42, css(mal(q, 1.55), .8)); oval(ix, iy, ir * .56, ir * .56, '#120b0c'); g.restore();
    oval(ix + .75, iy - .95, .68 * G.auge, .72 * G.auge, '#fff'); oval(ix - .8, iy + 1, .28, .28, 'rgba(255,255,255,.75)');
    g.strokeStyle = tinte; g.lineWidth = G.wimper ? .8 : .6; g.beginPath(); g.ellipse(x, y, a, b, 0, Math.PI * 1.06, Math.PI * 1.94); g.stroke();
    g.lineWidth = .22; g.strokeStyle = css(tief, .8); g.beginPath(); g.ellipse(x, y + .1, a, b, 0, Math.PI * .15, Math.PI * .85); g.stroke(); g.lineWidth = .28; g.beginPath(); g.ellipse(x, y - .3, a * 1.02, b * 1.22, 0, Math.PI * 1.22, Math.PI * 1.78); g.stroke();
    if (G.wimper) { g.fillStyle = tinte; for (const [d, h] of [[.35, 1.5], [.95, .75]]) { g.beginPath(); g.moveTo(x + s * a * .72, y - b * .72 + d * .5); g.lineTo(x + s * (a + 1.15), y - b * .72 - h * .55 + d); g.lineTo(x + s * a * .97, y - b * .1 - .5 + d * .2); g.fill(); } }
    // Braue: vorn rund, außen spitz
    const h = G.braue, Y = -4.5; g.fillStyle = css(mal(ha, helle(ha) > .5 ? .62 : .85)); g.beginPath(); g.moveTo(s * 3.1, Y + .5); g.quadraticCurveTo(s * 2.7, Y - .6 * h, s * 3.7, Y - .8 * h); g.quadraticCurveTo(s * 6.8, Y - 1.9 * h, s * 9.4, Y + .9); g.quadraticCurveTo(s * 6.6, Y - .1, s * 3.1, Y + .5); g.fill();
  }
  // Mund
  const mund = '#6d271f'; if (G.mund === 1) { g.strokeStyle = mund; g.lineWidth = .5; g.beginPath(); g.moveTo(-4.4, 10.5); g.quadraticCurveTo(0, 13.3, 4.4, 10.5); g.stroke(); g.lineWidth = .4; g.beginPath(); g.moveTo(-4.9, 10.9); g.lineTo(-4.2, 10.1); g.moveTo(4.9, 10.9); g.lineTo(4.2, 10.1); g.stroke(); fleck(0, 13.6, 2.2, rot, .4); }
  else {
    const b = G.mund ? 4.7 : 4.9, u = G.mund ? 16.2 : 17.2, form = () => { g.beginPath(); g.moveTo(-b, 9.9); g.quadraticCurveTo(0, 11.9, b, 9.9); g.quadraticCurveTo(b * .62, u - .6, 0, u - 2.3); g.quadraticCurveTo(-b * .62, u - .6, -b, 9.9); g.closePath(); };
    form(); g.fillStyle = G.mund ? '#fffdf6' : '#78241f'; g.fill(); g.save(); g.clip(); if (!G.mund) { oval(0, 15.4, 2.9, 2, '#dd6f60'); g.strokeStyle = '#fffdf6'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-b, 9.7); g.quadraticCurveTo(0, 11.7, b, 9.7); g.stroke(); } else { g.strokeStyle = 'rgba(120,90,90,.35)'; g.lineWidth = .18; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 1.15, 9); g.lineTo(i * 1.05, 16); g.stroke(); } } g.restore();
    form(); g.strokeStyle = mund; g.lineWidth = .42; g.stroke(); g.beginPath(); for (const s of [-1, 1]) { g.moveTo(s * (b + .5), 10.4); g.lineTo(s * (b - .2), 9.5); } g.stroke();
  }
  if (l.extra === 5 && G.mund !== 1) { g.fillStyle = '#5a1c1a'; g.beginPath(); g.moveTo(.1, 10.4); g.lineTo(1.75, 10.35); g.lineTo(1.6, 13); g.lineTo(.2, 13); g.fill(); } // Zahnlücke
  if (l.extra === 4) { g.save(); g.translate(-8, 6.2); g.rotate(-.5); g.fillStyle = '#e9b98c'; g.strokeStyle = 'rgba(120,70,50,.55)'; g.lineWidth = .25; g.beginPath(); g.roundRect(-2.7, -.95, 5.4, 1.9, .9); g.fill(); g.stroke(); g.fillStyle = '#f7dcc0'; g.fillRect(-.9, -.8, 1.8, 1.6); g.restore(); } // Pflaster
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

const OBEN = new THREE.Vector3(0, 1, 0);
function haare(g: Builder, l: Look) {
  const ha = hex(l.hair), r = (i: number) => { const z = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return z - Math.floor(z); };
  let nr = 0; const glanz = (q: V3, m: number): RGB => { const h = Math.exp(-(((q.y - 1.462) / .02) ** 2)) * (q.z > -.06 ? 1 : .5); const c = mal(ha, m * (.86 + .14 * Math.min(1, Math.max(0, (q.y - 1.2) / .25)))); return [Math.min(1, c[0] * (1 + .35 * h) + .1 * h), Math.min(1, c[1] * (1 + .32 * h) + .07 * h), Math.min(1, c[2] * (1 + .25 * h) + .045 * h)]; };
  /** Haaransatz: Winkel vom Scheitel je Richtung */
  const ansatz = (vorn: number, seite: number, hinten: number) => (a: number) => { const f = Math.sin(a), e = Math.abs(f) ** 1.3; return f > 0 ? seite + (vorn - seite) * e : seite + (hinten - seite) * e; };
  const haube = (k: number, G: (a: number) => number, c = (q: V3) => glanz(q, .92)) => { const s = g.pos.length / 3, nu = 28, nv = 9, q = new THREE.Vector3(); for (let j = 0; j <= nv + 1; j++) for (let i = 0; i < nu; i++) { const a = i / nu * Math.PI * 2, t = Math.min(1, j / nv) * G(a); kopf(ku(a, t), j > nv ? .94 : k, q); g.vert(q.x, q.y, q.z, c(q), [[B.head, 1]]); } g.netz(s, nu, nv + 1); };
  const spitz = (w: number) => (s: number) => w * Math.min(1, .55 + s * 2.2) * Math.sqrt(Math.max(.0004, 1 - s ** 2.6));
  interface O { k0?: number; k1?: number; bauch?: number; ab?: [number, number, number]; flach?: number; n?: number; welle?: number }
  /** Strähne auf dem Kopf von Kugelpunkt u nach v; ab = Versatz der Spitze */
  const s1 = (u: V3, v: V3, w: number, o: O = {}) => { const n = o.n ?? 6, m = .84 + r(nr++) * .36, win = u.angleTo(v), si = Math.sin(win) || 1, p: V3[] = []; for (let j = 0; j <= n; j++) { const s = j / n, d = u.clone().multiplyScalar(Math.sin((1 - s) * win) / si).addScaledVector(v, Math.sin(s * win) / si).applyAxisAngle(OBEN, (o.welle ?? 0) * Math.sin(s * 5.6)), k = (o.k0 ?? 1.03) + ((o.k1 ?? 1.08) - (o.k0 ?? 1.03)) * s + (o.bauch ?? .05) * Math.sin(s * Math.PI), q = kopf(d, k); if (o.ab) { const e = s * s * s; q.x += o.ab[0] * e; q.y += o.ab[1] * e; q.z += o.ab[2] * e; } p.push(q); } g.bahn(p, spitz(w), o.flach ?? .42, (_, q) => glanz(q, m)); };
  /** Freie Strähne durch Stützpunkte */
  const frei = (p: [number, number, number][], w: number, flach = .5, n = 7, form = spitz(w)) => { const m = .84 + r(nr++) * .36, k = new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q))); g.bahn(k.getPoints(n), form, flach, (_, q) => glanz(q, m)); };
  const gummi = (p: [number, number, number], R: number, dir: [number, number, number], c: RGB) => { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()), s = g.pos.length / 3, v = new THREE.Vector3(), M = 12, N = 6; for (let i = 0; i <= M; i++) for (let j = 0; j < N; j++) { const a = -i / M * Math.PI * 2, b = j / N * Math.PI * 2, x = R + Math.cos(b) * R * .3; v.set(Math.cos(a) * x, Math.sin(b) * R * .42, Math.sin(a) * x).applyQuaternion(q); g.vert(p[0] + v.x, p[1] + v.y, p[2] + v.z, c, [[B.head, 1]]); } g.netz(s, N, M); };
  const P2 = Math.PI / 2, gold = hex('#f0b429');
  const wirbel = (h: number) => { frei([[.03, 1.5, -.02], [.045, 1.545 + h * .3, -.03], [.03, 1.565 + h, -.02]], .024, .6, 6); frei([[.05, 1.5, -.02], [.09, 1.55, -.02], [.145, 1.54 + h * .5, 0]], .024, .6, 6); };
  const st = l.style, scheitel = ku(P2 - 1.2, .3);
  if (st === 'wild' || st === 'kurz') {
    const k = st === 'kurz', G = ansatz(k ? 1.0 : 1.02, 1.42, k ? 2.0 : 2.12); haube(k ? 1.06 : 1.1, G);
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i + .5) / 9 * Math.PI; s1(ku(a, .5), ku(a + (r(i) - .5) * .25, (k ? 1.98 : 2.1) + r(i + 9) * .14), .042, { k1: k ? 1.02 : 1.08, ab: k ? undefined : [Math.cos(a) * .012, 0, Math.sin(a) * .012] }); }
    for (let i = 0; i < 8; i++) { const a = Math.PI * .97 + i / 7 * Math.PI * 1.06; s1(ku(a, .25), ku(a + .12, 1.35 + r(i + 20) * .2), .046, { bauch: k ? .06 : .1, k1: k ? 1.09 : 1.17, ab: k ? undefined : [Math.cos(a) * .034, .012, Math.sin(a) * .034] }); }
    // Schläfen vor und über den Ohren
    for (const s of [0, Math.PI]) { const d = s ? -1 : 1; for (let i = 0; i < 2; i++) s1(ku(s + d * .1, .5), ku(s + d * (.42 - i * .3), 1.42 + (i ? -.08 : .1)), .036, { k1: k ? 1.05 : 1.08 + i * .1, ab: k ? undefined : [Math.cos(s) * (.004 + i * .034), i * .012, 0] }); }
    // Pony: Fächer von der Seite des Wirbels aus
    if (k) for (let i = 0; i < 7; i++) { const f = i / 6, a = .55 + f * 2.05; s1(scheitel, ku(a + .06, 1.1 + [.14, .1, .2, .08, .18, .1, .2][i]), .04, { bauch: .07, k1: 1.07, ab: [-.006, 0, .006] }); }
    else [[.5, 1.36, .044], [.86, 1.2, .046], [1.16, 1.06, .04], [1.52, 1.23, .052], [1.92, 1.12, .046], [2.26, 1.3, .05], [2.62, 1.34, .044]].forEach(([a, t, w], i) => s1(scheitel, ku(a + .08, t), w, { bauch: .13, k1: 1.09, ab: [i < 2 ? .012 : -.018, .004, .012], flach: .5 }));
    if (k) frei([[.02, 1.5, -.02], [.03, 1.54, -.03], [.015, 1.562, -.02]], .014, .6, 5); else { wirbel(.03); frei([[-.02, 1.5, .03], [-.075, 1.558, .03], [-.14, 1.585, .02]], .036, .6, 6); frei([[-.08, 1.47, 0], [-.15, 1.505, .01], [-.21, 1.505, .01]], .036, .6, 6); frei([[.08, 1.47, .02], [.15, 1.49, .02], [.205, 1.455, .02]], .034, .6, 6); }
  } else if (st === 'wellen') {
    haube(1.1, ansatz(.78, 1.42, 2.15));
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i + .5) / 9 * Math.PI, c = Math.cos(a), z = Math.sin(a); s1(ku(a, .7), ku(a + .1, 2.05 + r(i) * .15), .046, { k1: 1.12, ab: [c * .034, .016, z * .034], flach: .6, n: 8, welle: -.16 }); }
    for (let i = 0; i < 9; i++) { const a = Math.PI * .95 + i / 8 * Math.PI * 1.1, c = Math.cos(a), z = Math.sin(a); s1(ku(a - .1, .25), ku(a + .2, 1.38 + r(i + 5) * .15), .052, { bauch: .12, k1: 1.2, ab: [c * .034, .02, z * .034], flach: .6, n: 8, welle: .2 }); }
    for (const [a, t, w, dx, dy, we] of [[.98, 1.18, .046, .026, .006, -.22], [.66, 1.32, .048, .03, .01, -.2], [.28, 1.44, .044, .042, .02, -.16], [1.62, 1.26, .05, .016, .004, .3], [1.94, 1.3, .054, -.024, .006, .26], [2.36, 1.32, .052, -.034, .01, .22], [2.8, 1.46, .046, -.044, .022, .16]]) s1(ku(P2 - .32, .32), ku(a, t), w, { bauch: .2, k1: 1.12, ab: [dx, dy, .02], flach: .66, n: 9, welle: we });
    wirbel(.015); frei([[-.04, 1.5, .02], [-.085, 1.55, .02], [-.13, 1.545, .01]], .03, .7, 5);
  } else if (st === 'locken' || st === 'afro') {
    const af = st === 'afro', G = ansatz(1.0, 1.4, 2.15); haube(af ? 1.2 : 1.1, G);
    if (af) for (let i = 0; i < 58; i++) { const h = 1 - i / 58 * 1.62, a = i * 2.39996, t = Math.acos(h); if (t > G(a) + .05) continue; const q = kopf(ku(a, t), 1.2), f = .9 + r(i) * .22, R = .036 + r(i + 3) * .008; g.blob([q.x, q.y, q.z], [R, R, R], B.head, v => glanz(new THREE.Vector3(q.x + v.x * R, q.y + v.y * R, q.z), f), undefined, 8, 6); }
    else for (let i = 0; i < 76; i++) { // Locken: Haken, die sich zur Spitze hin eindrehen und dünner werden
      const h = .985 - i / 76 * 1.55, a = i * 2.39996, t = Math.acos(h); if (t > G(a) + .05) continue; const o = kopf(ku(a, t), 1.08), d = r(i) > .5 ? 1 : -1, R = .036 + r(i + 7) * .014, n = ku(a, t), e = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(d), u = new THREE.Vector3().crossVectors(n, e).normalize(); if (u.y > 0) u.negate();
      const p: [number, number, number][] = []; for (let j = 0; j <= 6; j++) { const f = j / 6, w = f * 4.1 - .5, x = Math.sin(w) * R * (1 - f * .35), y = (1 - Math.cos(w)) * R * .95, z = .004 + Math.sin(f * 2.6) * .024 + f * .008; p.push([o.x + e.x * x + u.x * y + n.x * z, o.y + e.y * x + u.y * y + n.y * z, o.z + e.z * x + u.z * y + n.z * z]); }
      const w0 = .0235 + r(i + 2) * .006; frei(p, w0, .7, 10, f => w0 * Math.min(1, .5 + f * 3) * Math.max(.03, 1 - f ** 1.7)); }
    if (!af) wirbel(.012);
  } else if (st === 'zopf' || st === 'tief') {
    const hoch = st === 'zopf', G = ansatz(1.0, 1.42, 2.15), kn = hoch ? ku(-P2, .62) : ku(-P2, 1.72); haube(1.07, G);
    for (let i = 0; i < 13; i++) { const A = P2 + .5 + i / 12 * (Math.PI * 2 - 1); s1(ku(A, G(A) - .02), kn, .036, { k0: 1.03, k1: 1.09, bauch: .05, flach: .35, n: 6 }); }
    for (let i = 0; i < 4; i++) s1(ku(P2 - .9 + i * .1, .2 + i * .12), hoch ? kn : ku(-P2 - .8 + i * .5, 1.5), .045, { bauch: .07, flach: .35 });
    // Pony zur Seite
    [[-.72, 1.26], [-.36, 1.08], [.0, 1.1], [.36, 1.22], [.72, 1.18], [1.06, 1.36]].forEach(([f, t]) => s1(ku(P2 - .75, .42), ku(P2 + f, t), .046, { bauch: .1, k1: 1.07, ab: [f < -.5 ? .008 : -.018, 0, .008] }));
    for (const s of [-1, 1]) frei([[s * .125, 1.43, .075], [s * .152, 1.35, .065], [s * .15, 1.27, .068], [s * .137, 1.2 + (hoch ? 0 : -.005), .078]], .013, .6, 7);
    const q = kopf(kn, 1.14), c = l.extra === 2 ? hex(l.zweit ?? l.trim) : hoch ? gold : hex(l.hair).map(v => v * .7) as RGB;
    if (hoch) { gummi([q.x, q.y + .008, q.z - .008], .03, [0, .6, -1], c); for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, x = Math.cos(a), d = Math.sin(a), y = r(i) * .06; frei([[x * .008, q.y + .005, q.z], [x * .036, q.y + .055 + d * .018, q.z - .065 - d * .01], [x * .058, q.y - .03 + d * .025, q.z - .125 - d * .03], [x * .05, q.y - .16 - y, q.z - .125 - d * .03], [x * .075 + .01, q.y - .25 - y, q.z - .13 - d * .035 - (i % 3) * .025]], .03, .75, 10); } }
    else { gummi([q.x, q.y - .004, q.z - .008], .028, [0, -.35, -1], c); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); frei([[x * .008, q.y, q.z - .005], [x * .045, q.y - .01 + y * .03, q.z - .05], [x * .058, q.y - .055 + y * .03, q.z - .085], [x * .04 + (i % 2 ? .02 : -.02), q.y - .105 + y * .025, q.z - .07 - (i % 3) * .015]], .028, .8, 7); } }
  } else if (st === 'zoepfe') {
    haube(1.06, ansatz(.95, 1.42, 2.3));
    for (const s of [-1, 1]) { // Mittelscheitel, alles nach außen gekämmt
      for (let i = 0; i < 8; i++) { const f = i / 7, start = f < .5 ? ku(P2, .72 - f * 1.3) : ku(-P2, (f - .5) * 2.2), en = ku(s > 0 ? .62 - f * 1.35 : Math.PI - .62 + f * 1.35, 1.32 + f * .62); s1(start, en, .046, { bauch: .06, k1: 1.06, flach: .4 }); }
      s1(ku(P2, .8), ku(P2 - s * .5, 1.2), .03, { bauch: .06, k1: 1.07 }); s1(ku(P2, .74), ku(P2 - s * .86, 1.36), .034, { bauch: .08, k1: 1.08 });
      frei([[s * .13, 1.43, .06], [s * .163, 1.36, .05], [s * .172, 1.29, .045]], .011, .6, 5);
      const pz = [[.142, 1.262, -.03], [.163, 1.228, -.022], [.18, 1.194, -.012], [.194, 1.16, -.002], [.205, 1.127, .008], [.213, 1.096, .016]]; pz.forEach(([x, y, z], i) => { for (const d of [-1, 1]) { const R = .026 - i * .0015, f = .86 + (i % 2) * .16; g.blob([s * (x + d * .011), y + d * .008, z + .004 * d], [R * .82, R, R * .85], B.head, v => glanz(new THREE.Vector3(x, y + v.y * R, z), f + v.y * .12), v => { v.applyAxisAngle(new THREE.Vector3(0, 0, 1), s * d * .75); }, 8, 6); } });
      gummi([s * .219, 1.068, .022], .014, [s * .25, -1, .2], l.extra === 2 ? hex(l.zweit ?? l.trim) : gold); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .009; frei([[s * .219 + x * .4, 1.072, .022], [s * .23 + x * 1.7, 1.035, .026], [s * .228 + x * 1.4, .995 + (i % 2) * .01, .03]], .013, .8, 5); }
    }
  } else if (st === 'kappe') { // Kappe verkehrt herum, vorn schaut der Pony heraus
    const zw = hex(l.zweit ?? l.shirt), kf = Math.abs(helle(zw) - helle(ha)) < .3 ? hex(l.shirt) : zw, fa = (q: V3) => mal(kf, .92 + (q.y - 1.4) * .5); haube(1.03, ansatz(1.05, 1.42, 2.1)); for (let i = 0; i < 7; i++) { const a = P2 - .95 + i / 6 * 1.9; s1(ku(a, .8), ku(a + .1, 1.22 + (i % 2) * .08), .032, { bauch: .03, k1: 1.07, ab: [-.008, 0, .006] }); }
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i + .5) / 9 * Math.PI; s1(ku(a, 1.3), ku(a, 2.1 + r(i) * .12), .04, { k1: 1.07 }); } for (const s of [0, Math.PI]) s1(ku(s, 1.1), ku(s + (s ? -.3 : .3), 1.52), .032, { k1: 1.07 });
    haube(1.16, () => 1.14, fa); g.blob([0, 1.415, -.2], [.1, .01, .1], B.head, mal(kf, .78), v => { v.y -= Math.abs(v.x) * 1.4; }, 16, 6); g.blob([0, 1.545, .012], [.015, .01, .015], B.head, mal(kf, .78), undefined, 8, 5);
  } else if (st === 'stoppel') { // ganz kurz geschoren
    const G = ansatz(.96, 1.4, 2.02), hk = hex(l.skin); haube(1.035, G, q => mix(glanz(q, .95), hk, .16)); for (let i = 0; i < 9; i++) { const a = P2 - 1 + i / 8 * 2; s1(ku(a, .7), ku(a, 1.0 + (i % 2) * .04), .03, { k0: 1.03, k1: 1.04, bauch: .01, flach: .3 }); }
  } else if (st === 'iro') { // Streifen in der Mitte, Seiten kurz
    const hk = hex(l.skin); haube(1.03, ansatz(1.0, 1.4, 2.02), q => mix(glanz(q, .8), hk, .35)); for (let i = 0; i < 13; i++) for (const d of [-1, 1]) { const f = i / 12, t = 1.02 - f * 2.6, n = t > 0 ? ku(P2, t) : ku(-P2, -t), o = kopf(n, 1.0), h = .075 + Math.sin(f * 2.6 + .35) * .055 + r(i + 5) * .018, x = d * .014; frei([[x, o.y, o.z], [x * 1.5, o.y + n.y * h * .55, o.z + n.z * h * .5 - .006], [x * .5, o.y + n.y * h, o.z + n.z * h - .03]], .034, .6, 6); }
  } else if (st === 'dutt') { // Knoten oben auf dem Kopf
    const G = ansatz(1.0, 1.42, 2.15), kn = ku(-P2, .3); haube(1.06, G); for (let i = 0; i < 15; i++) { const A = i / 15 * Math.PI * 2; s1(ku(A, G(A) - .02), kn, .037, { k0: 1.03, k1: 1.08, bauch: .04, flach: .35 }); } const q = kopf(kn, 1.2); for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, c = Math.cos(a), z = Math.sin(a); frei([[q.x + c * .012, q.y - .005, q.z + z * .012], [q.x + c * .058, q.y + .012, q.z + z * .058], [q.x + c * .05, q.y + .062, q.z + z * .05], [q.x + c * .004, q.y + .078, q.z + z * .004]], .026, .75, 8); }
    gummi([q.x, q.y - .012, q.z], .036, [0, 1, -.25], l.extra === 2 ? hex(l.zweit ?? l.trim) : hex(l.trim)); for (const s of [-1, 1]) frei([[s * .125, 1.43, .075], [s * .152, 1.35, .065], [s * .148, 1.25, .07]], .012, .6, 7); [[-.6, 1.2], [-.2, 1.05], [.2, 1.08], [.6, 1.22]].forEach(([f, t]) => s1(ku(P2, .5), ku(P2 + f, t), .036, { bauch: .06, k1: 1.06 }));
  } else if (st === 'pilz') { // rund geschnitten
    haube(1.08, ansatz(1.0, 1.36, 1.8)); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, f = Math.sin(a), t = f > 0 ? 1.4 - .24 * f : 1.4 - .42 * f; s1(ku(a, .16), ku(a + .05, t + (i % 2) * .03), .054, { bauch: .13, k1: 1.13, flach: .5 }); }
  } else if (st === 'muetze') { // Strickmütze mit Bommel
    const w = hex(l.zweit ?? l.trim), m = Math.abs(helle(w) - helle(ha)) < .25 ? hex(l.shirt) : w, b2 = hex(l.shirt); haube(1.03, ansatz(1.05, 1.42, 2.1)); for (let i = 0; i < 7; i++) { const a = P2 - .95 + i / 6 * 1.9; s1(ku(a, .8), ku(a + .1, 1.2 + (i % 2) * .08), .032, { bauch: .03, k1: 1.07 }); } for (let i = 0; i < 11; i++) { const a = Math.PI * .97 + i / 10 * Math.PI * 1.06; s1(ku(a, 1.2), ku(a, 1.85 + r(i) * .15), .04, { k1: 1.09 }); }
    haube(1.17, a => 1.12 + Math.max(0, -Math.sin(a)) * .3, q => mal(m, .88 + (q.y - 1.35) * .7)); { const s = g.pos.length / 3, M = 28, v = new THREE.Vector3(); [[.96, 1.17], [.97, 1.235], [1.14, 1.245], [1.17, 1.15]].forEach(([t, f], j) => { for (let i = 0; i < M; i++) { const a = i / M * Math.PI * 2; kopf(ku(a, t + Math.max(0, -Math.sin(a)) * .3), f, v); g.vert(v.x, v.y, v.z, mal(b2, i % 2 ? .92 : 1.05), [[B.head, 1]]); } }); g.netz(s, M, 3); } g.blob([0, 1.58, -.01], [.045, .042, .045], B.head, v => mal(b2, .95 + v.y * .15), undefined, 10, 8);
  } else { // Bob und lang: offene Haare, unten nach außen gedreht
    const lg = st === 'lang', u = lg ? 1.125 : 1.168, G = ansatz(.98, 1.38, 2.0); haube(1.07, G);
    const N = 15; for (let i = 0; i < N; i++) { // rundherum, vorn seitlich hinter dem Gesicht beginnend
      const a = P2 + 1.12 + i / (N - 1) * (Math.PI * 2 - 2.24), c = Math.cos(a), z = Math.sin(a), vorn = z > .2 ? .012 : 0, y = u + (i % 2) * .014 + (z > .1 ? .012 : 0), o = kopf(ku(a, .35), 1.05), m = kopf(ku(a, .95), 1.13), n = kopf(ku(a, 1.5), 1.17), e = lg ? .02 : .016;
      frei([[o.x, o.y, o.z], [m.x, m.y, m.z], [n.x, n.y, n.z], [c * .172, 1.25, .008 + z * .16 + vorn], [c * (.172 + e * (1 + i % 2)), y, .004 + z * (.162 + e * (1 + i % 2)) + vorn]], .047, .42, 10, s => .047 * Math.min(1, .6 + s * 1.4) * Math.sqrt(Math.max(.0004, 1 - s ** 5)));
    }
    if (lg) [[-.95, 1.36], [-.6, 1.16], [-.2, .98], [.18, 1.1], [.55, 1.2], [.92, 1.34]].forEach(([f, t]) => s1(ku(P2 - .62, .42), ku(P2 + f, t), .05, { bauch: .1, k1: 1.09, ab: [f < -.3 ? .012 : -.02, 0, .008] }));
    else for (let i = 0; i < 8; i++) { const f = i / 7, a = P2 - .92 + f * 1.84; s1(ku(P2 - .5 + f, .4), ku(a, 1.16 + (i % 2) * .08 + Math.abs(f - .5) * .16), .038, { bauch: .07, k1: 1.09, ab: [(f - .6) * -.012, 0, .004] }); }
    for (const s of [-1, 1]) if (!lg || s > 0) frei([[s * .12, 1.45, .07], [s * .163, 1.37, .06], [s * .178, 1.28, .05], [s * (lg ? .19 : .168), lg ? 1.16 : 1.19, .06]], .026, .5, 7); else frei([[-.12, 1.45, .07], [-.158, 1.4, .055], [-.172, 1.35, .04]], .024, .5, 5); frei([[.02, 1.5, 0], [.04, 1.545, .02], [.09, 1.55, .04]], .01, .6, 5);
  }
}

export function body(l: Look) {
  const g = new Builder(), sk = hex(l.skin), sh = hex(l.shirt), tr = hex(l.trim), so = hex(l.shorts), sc = hex(l.socks), hs = hex(l.shoes), G = gesicht(l);
  const H: W = [[B.hips, 1]], C: W = [[B.chest, 1]], N: W = [[B.neck, 1]];
  // Trikot, unten locker
  const rumpf: Ring[] = [
    { p: [0, 1.135, .002], r: .05, rz: .047, w: C, c: tr }, { p: [0, 1.117, .002], r: .067, rz: .06, w: C, c: tr }, { p: [0, 1.10, -.002], r: .104, rz: .072, w: C, c: sh },
    { p: [0, 1.06, -.004], r: .138, rz: .085, w: C, c: sh }, { p: [0, .97, 0], r: .139, rz: .094, w: C, c: sh }, { p: [0, .87, 0], r: .131, rz: .092, w: [[B.spine, .6], [B.chest, .4]], c: sh },
    { p: [0, .77, 0], r: .136, rz: .098, w: [[B.spine, .6], [B.hips, .4]], c: sh }, { p: [0, .665, 0], r: .155, rz: .12, w: H, c: sh }, { p: [0, .645, 0], r: .157, rz: .122, w: H, c: mal(sh, .84) }, { p: [0, .65, 0], r: .1, rz: .07, w: H, c: mal(sh, .5) },
  ]; let s0 = 0, s1 = 0;
  const auf = (y: number) => { let i = 2; while (i < 6 && rumpf[i + 1].p[1] > y) i++; const a = rumpf[i], b = rumpf[i + 1], f = (a.p[1] - y) / (a.p[1] - b.p[1]), w = new Map<number, number>(); for (const [k, v] of a.w) w.set(k, v * (1 - f)); for (const [k, v] of b.w) w.set(k, (w.get(k) ?? 0) + v * f); return { r: a.r + (b.r - a.r) * f, rz: a.rz! + (b.rz! - a.rz!) * f, z: a.p[2] + (b.p[2] - a.p[2]) * f, w: [...w] as W }; };
  if (!l.muster) g.tube(rumpf, 18);
  else { // Muster: jedes Feld bekommt eigene Ecken, damit die Farbkanten scharf bleiben
    g.tube(rumpf.slice(0, 3), 24); g.tube(rumpf.slice(7), 24); s0 = g.pos.length / 3; const Y0 = 1.10, Y1 = .665, NY = 16, NA = 24;
    const farbe = (i: number, j: number) => { const a = (i + .5) / NA * Math.PI * 2, m = l.muster; return (m === 1 ? (i + 1) % 4 < 2 : m === 2 ? j % 4 > 1 : m === 3 ? Math.cos(a) > 0 : j > 3 && j < 8) ? tr : sh; };
    for (let j = 0; j < NY; j++) { const o = auf(Y0 + (Y1 - Y0) * j / NY), u = auf(Y0 + (Y1 - Y0) * (j + 1) / NY), yo = Y0 + (Y1 - Y0) * j / NY, yu = Y0 + (Y1 - Y0) * (j + 1) / NY;
      for (let i = 0; i < NA; i++) { const c = farbe(i, j), e = (q: ReturnType<typeof auf>, y: number, k: number) => { const a = (k % NA) / NA * Math.PI * 2; return g.vert(Math.cos(a) * q.r, y, q.z + Math.sin(a) * q.rz, c, q.w); }; const a = e(o, yo, i), b = e(o, yo, i + 1), d = e(u, yu, i), f = e(u, yu, i + 1); g.idx.push(a, b, d, b, f, d); } }
    s1 = g.pos.length / 3;
  }
  if (l.nr) { // Nummer groß auf dem Rücken und klein auf der Brust, knapp über dem Stoff
    g.strich = 0; const z = String(l.nr), B0 = z.length * 4 - 1, nf = hex(l.nrFarbe ?? l.trim);
    for (const [v, cw, ch, Y, X0] of [[-1, .0235, .031, 1.02, 0], [1, .0088, .0125, 1.0, .066]] as const) {
      if (v > 0 && l.muster) continue;
      const ecke = (x: number, y: number, c: RGB, d: number) => { const q = auf(y), k = Math.max(.05, 1 - (x / q.r) ** 2); return g.vert(x * 1.02, y, q.z + v * (Math.sqrt(k) * q.rz + d), c, q.w); };
      const feld = (x0: number, x1: number, y0: number, y1: number, c: RGB, d: number) => { const a = ecke(x0, y0, c, d), b = ecke(x1, y0, c, d), e = ecke(x0, y1, c, d), f = ecke(x1, y1, c, d); g.idx.push(a, e, b, b, e, f); };
      if (l.muster) for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const w = B0 * cw + .03; feld(w / 2 - w * i / 8, w / 2 - w * (i + 1) / 8, Y + .014 - j * .0457, Y + .014 - (j + 1) * .0457, sh, .004); }
      [...z].forEach((q, n) => ZEILE[+q].forEach((r, j) => [...r].forEach((w, i) => { if (w === '1') { const x = X0 - v * (B0 / 2 - n * 4 - i) * cw; feld(x, x + v * cw, Y - j * ch, Y - (j + 1) * ch, nf, v < 0 ? .009 : .006); } })));
    }
    g.strich = 1;
  }
  g.tube([{ p: [0, 1.225, .004], r: .044, w: [[B.head, .6], [B.neck, .4]], c: mal(sk, .84) }, { p: [0, 1.17, .003], r: .042, w: N, c: mal(sk, .86) }, { p: [0, 1.1, 0], r: .046, w: N, c: mal(sk, .95) }], 12);
  g.tube([{ p: [0, .74, 0], r: .112, rz: .08, w: H, c: so }, { p: [0, .62, 0], r: .132, rz: .096, w: H, c: so }, { p: [0, .585, 0], r: .06, rz: .06, w: H, c: so }]);
  const hell = helle(hs) > .55, bunt = l.shoes === BUNT, akz: RGB = bunt ? hex('#f2c14a') : hell ? hex('#3a4660') : mix(helle(sh) > .2 ? sh : [1, .96, .88], [1, .96, .88], helle(hs) > .28 ? .8 : .25), senkel: RGB = hell ? [.88, .86, .84] : [.96, .94, .9], streif = Math.abs(helle(sh) - helle(sc)) > .12 ? sh : mix(tr, [1, 1, 1], .1);
  for (const s of [-1, 1]) {
    const A = s < 0 ? B.armL : B.armR, F = A + 1, T = s < 0 ? B.thighL : B.thighR, K = T + 1, Ft = T + 2;
    g.tube([
      { p: [s * .085, 1.103, 0], r: .02, w: C, c: sh }, { p: [s * .125, 1.088, 0], r: .044, w: [[B.chest, .6], [A, .4]], c: sh }, { p: [s * .158, 1.045, 0], r: .053, w: [[A, .8], [B.chest, .2]], c: sh },
      { p: [s * .173, .955, 0], r: .056, w: [[A, 1]], c: sh }, { p: [s * .174, .953, 0], r: .0575, w: [[A, 1]], c: tr }, { p: [s * .175, .932, 0], r: .058, w: [[A, 1]], c: tr }, { p: [s * .174, .938, 0], r: .03, w: [[A, 1]], c: mal(sh, .5) },
    ], 11);
    g.tube([
      { p: [s * .17, .98, 0], r: .036, w: [[A, 1]], c: sk }, { p: [s * .172, .905, 0], r: .034, w: [[A, .85], [F, .15]], c: sk }, { p: [s * .172, .87, 0], r: .032, w: [[A, .5], [F, .5]], c: sk },
      { p: [s * .172, .82, .002], r: .032, w: [[F, 1]], c: sk }, { p: [s * .172, .72, .004], r: .023, w: [[F, 1]], c: sk }, { p: [s * .172, .69, .004], r: .021, w: [[F, 1]], c: sk },
    ], 10);
    // Hand: Ballen, Daumen, vier Finger
    g.blob([s * .172, .672, .006], [.02, .034, .031], F, sk, undefined, 9, 7); g.strich = .6; g.blob([s * .162, .666, .036], [.011, .026, .011], F, sk, v => { v.z += v.y * -.5; }, 6, 5);
    for (let i = 0; i < 4; i++) g.blob([s * (.17 - (i === 0 ? .003 : 0)), .634 + Math.abs(i - 1.4) * .003, .028 - i * .0145], [.0105, .027, .0095], F, sk, v => { v.x -= s * (v.y < 0 ? v.y * v.y * .7 : 0); }, 6, 5); g.strich = 1;
    g.tube([
      { p: [s * .056, .70, 0], r: .055, rz: .068, w: [[B.hips, .8], [T, .2]], c: so }, { p: [s * .068, .62, 0], r: .074, rz: .088, w: [[T, .75], [B.hips, .25]], c: so }, { p: [s * .077, .52, 0], r: .082, rz: .093, w: [[T, 1]], c: so },
      { p: [s * .08, .44, 0], r: .087, rz: .097, w: [[T, 1]], c: so }, { p: [s * .08, .425, 0], r: .088, rz: .098, w: [[T, 1]], c: mal(so, .8) }, { p: [s * .08, .435, 0], r: .05, w: [[T, 1]], c: mal(so, .5) },
    ], 13);
    const x = s * .072, R = (y: number, r: number, w: W, c: RGB, z = -.008): Ring => ({ p: [x, y, z], r, w, c }), S1: W = [[K, 1]];
    g.tube([R(.53, .058, [[T, 1]], sk, 0), R(.43, .052, [[T, .9], [K, .1]], sk, .002), R(.375, .047, [[T, .5], [K, .5]], mix(sk, [1, .55, .42], .12), .006), R(.33, .045, [[K, .9], [T, .1]], sk, .002), R(.27, .047, S1, sk)], 11);
    g.tube([R(.29, .044, S1, sc), R(.292, .052, S1, sc), R(.268, .053, S1, sc), R(.267, .0535, S1, streif), R(.254, .0535, S1, streif), R(.253, .053, S1, sc), R(.241, .053, S1, sc), R(.24, .0535, S1, streif), R(.227, .053, S1, streif), R(.226, .0525, S1, sc), R(.15, .042, S1, sc, -.004), R(.08, .037, [[K, .4], [Ft, .6]], sc, 0), R(.04, .034, [[Ft, 1]], sc, 0)], 11);
    // Schuh: Schaft, Kappe, Streifen, Schnürsenkel, Sohle mit Noppen
    g.blob([x, .05, .04], [.049, .05, .118], Ft, v => bunt && v.z > .5 ? hex('#3f9fa6') : bunt && v.z < -.55 ? hex('#3b6f9a') : v.y > .62 && v.z < .1 ? mal(hs, .8) : hs, v => { if (v.y < -.5) v.y = -.5; if (v.z > 0) { v.y *= 1 - v.z * .42; v.x *= 1 + v.z * .1; } else if (v.y > 0) v.y *= 1.1; }, 14, 9);
    g.strich = 0; for (const d of [-1, 1]) for (const z of [.018, .046]) g.blob([x + d * .0495, .05, z], [.0065, .026, .008], Ft, akz, v => { v.z += v.y * 1.1; v.x -= d * Math.max(0, v.y) * 1.1; }, 6, 5);
    for (let i = 0; i < 4; i++) g.blob([x, .1035 - i * .004 - i * i * .0016, .036 + i * .018], [.026 - i * .001, .0065, .0055], Ft, senkel, v => { v.y -= v.x * v.x * 1.6; }, 8, 4); g.strich = 1;
    g.blob([x, .02, .041], [.052, .015, .123], Ft, [.95, .93, .87], undefined, 14, 4); g.strich = 0; for (const z of [-.045, .0, .075, .115]) for (const d of [-1, 1]) g.blob([x + d * .026, .006, z], [.01, .012, .01], Ft, [.2, .18, .2], undefined, 5, 4); g.strich = 1;
  }
  // Kopf: die Vorderseite trägt das gemalte Gesicht
  const h0 = g.pos.length / 3, nu = 28, nv = 20, q = new THREE.Vector3(); for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const v = ku(i / nu * Math.PI * 2, j / nv * Math.PI); kopf(v, 1, q); g.vert(q.x, q.y, q.z, sk, [[B.head, 1]], .5 + v.x * .5, .5 + v.y * .5, v.z > -.01 ? 1 : 0); } g.netz(h0, nu, nv);
  g.strich = 0; g.blob([0, 1.282, .147], [.0175, .0155, .0165], B.head, v => mix(sk, [Math.min(1, sk[0] * 1.03), sk[1] * .68, sk[2] * .6], .35 + .4 * Math.max(0, -v.y + .2)), undefined, 12, 8); g.strich = 1; const ox = l.style === 'bob' || l.style === 'lang' ? -.018 : 0;
  for (const s of [-1, 1]) { g.blob([s * (.166 + ox), 1.322, .0], [.034, .046, .021], B.head, sk, v => { v.z -= v.x * s * .5; if (v.y < 0) v.x *= 1 + v.y * .3; }, 12, 9); g.strich = 0; g.blob([s * (.17 + ox), 1.324, .0115], [.021, .031, .013], B.head, mix(sk, [.75, .28, .2], .42), v => { v.z -= v.x * s * .5; if (v.y < 0) v.x *= 1 + v.y * .3; }, 9, 6); g.strich = 1; }
  haare(g, l);
  if (l.extra === 1) { // Brille
    const br: RGB = [.18, .14, .2]; g.strich = 0; for (const s of [-1, 1]) { const p: V3[] = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * 2, x = s * .059 + Math.cos(a) * .041, y = 1.327 + Math.sin(a) * .042; p.push(new THREE.Vector3(x, y, .012 + .15 * Math.sqrt(Math.max(.1, 1 - (x / .162) ** 2)))); } g.bahn(p, () => .0052, 1, () => br, 5); g.bahn([[.1, 1.335, .127], [.15, 1.34, .07], [.166, 1.342, .0]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)), () => .0048, 1, () => br, 5); } g.bahn([-.019, 0, .019].map(x => new THREE.Vector3(x, 1.333 + (x ? 0 : .004), .161)), () => .0048, 1, () => br, 5); g.strich = 1; }
  if (l.extra === 2) { // Stirnband
    const bf = hex(l.zweit ?? l.trim), k = l.style === 'afro' ? 1.33 : l.style === 'locken' ? 1.32 : l.style === 'wellen' ? 1.3 : l.style === 'wild' ? 1.27 : 1.24, s = g.pos.length / 3, M = 28; [[.95, k - .06], [.96, k], [1.15, k + .015], [1.17, k - .06]].forEach(([t, f], j) => { for (let i = 0; i < M; i++) { const a = i / M * Math.PI * 2; kopf(ku(a, t + Math.max(0, -Math.sin(a)) * .3), f, q); g.vert(q.x, q.y, q.z, mal(bf, j === 3 ? .75 : 1), [[B.head, 1]]); } }); g.netz(s, M, 3); }
  if (l.breit) for (let i = 0; i < g.pos.length / 3; i++) if (g.si[i * 4] !== B.head) { g.pos[i * 3] *= 1 + (l.breit - 1) * .8; g.pos[i * 3 + 2] *= l.breit; }
  // Kopfgröße: alles, was am Kopf hängt, wächst vom Kinn aus
  const kf = l.kopf ?? G.kopf; for (let i = 0; i < g.pos.length / 3; i++) if (g.si[i * 4] === B.head && g.sw[i * 4] === 1) { g.pos[i * 3] *= kf; g.pos[i * 3 + 1] = KINN + (g.pos[i * 3 + 1] - KINN) * kf; g.pos[i * 3 + 2] *= kf; }
  const geo = g.geometry();
  if (s1 > s0) { const n = geo.attributes.normal, M = new Map<string, number[]>(), key = (i: number) => [0, 1, 2].map(k => Math.round(g.pos[i * 3 + k] * 1e4)).join(); for (let i = s0; i < s1; i++) { const k = key(i), v = M.get(k) ?? [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); M.set(k, v); } for (let i = s0; i < s1; i++) { const [x, y, z] = M.get(key(i))!, q = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / q, y / q, z / q); } }
  return geo;
}
