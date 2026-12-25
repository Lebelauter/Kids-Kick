// Kinderfigur: Mesh, Skelett und Animation komplett aus Code (Beine per IK, damit nichts rutscht).
import * as THREE from 'three';
import { paint, flatShadow } from './paint';

const B = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, armL: 5, foreL: 6, armR: 7, foreR: 8, thighL: 9, shinL: 10, footL: 11, thighR: 12, shinR: 13, footR: 14 };
const JOINT: [number, number, number, number][] = [ // Elternteil, Position in Modellkoordinaten
  [-1, 0, .70, 0], [0, 0, .80, 0], [1, 0, .95, 0], [2, 0, 1.11, 0], [3, 0, 1.17, .005],
  [2, -.158, 1.055, 0], [5, -.172, .87, 0], [2, .158, 1.055, 0], [7, .172, .87, 0],
  [0, -.072, .67, 0], [9, -.072, .37, 0], [10, -.072, .07, 0], [0, .072, .67, 0], [12, .072, .37, 0], [13, .072, .07, 0],
];
type W = [number, number][]; type RGB = [number, number, number];
interface Ring { p: [number, number, number]; r: number; rz?: number; w: W; c: RGB }
export const hex = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

export class Builder {
  pos: number[] = []; col: number[] = []; si: number[] = []; sw: number[] = []; idx: number[] = [];
  vert(x: number, y: number, z: number, c: RGB, w: W) {
    this.pos.push(x, y, z); this.col.push(...c);
    for (let i = 0; i < 4; i++) { this.si.push(w[i]?.[0] ?? 0); this.sw.push(w[i]?.[1] ?? 0); }
    return this.pos.length / 3 - 1;
  }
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
  blob(c: [number, number, number], r: [number, number, number], bone: number, col: RGB, fn?: (v: THREE.Vector3) => void, nu = 14, nv = 10) {
    const s = this.pos.length / 3, v = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
      const t = j / nv * Math.PI, a = i / nu * Math.PI * 2;
      v.set(Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)); fn?.(v);
      this.vert(c[0] + v.x * r[0], c[1] + v.y * r[1], c[2] + v.z * r[2], col, [[bone, 1]]);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = s + j * nu + i, b = s + j * nu + (i + 1) % nu; this.idx.push(a, b, a + nu, b, b + nu, a + nu);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx); g.computeVertexNormals(); return g;
  }
}

export interface Look { skin: string; hair: string; style: 'wild' | 'zopf' | 'afro' | 'bob' | 'kurz' | 'lang' | 'zoepfe' | 'kappe'; muster?: number; nr?: number; nrFarbe?: string; extra?: number; zweit?: string; shirt: string; trim: string; shorts: string; socks: string; shoes: string }

// Ziffern für die Rückennummer, 3 × 5 Felder
const ZEILE = [['111', '101', '101', '101', '111'], ['010', '110', '010', '010', '111'], ['111', '001', '111', '100', '111'], ['111', '001', '111', '001', '111'], ['101', '101', '111', '001', '001'], ['111', '100', '111', '001', '111'], ['111', '100', '111', '101', '111'], ['111', '001', '010', '010', '010'], ['111', '101', '111', '101', '111'], ['111', '101', '111', '001', '111']];

function body(l: Look) {
  const g = new Builder(), sk = hex(l.skin), sh = hex(l.shirt), tr = hex(l.trim), so = hex(l.shorts), sc = hex(l.socks), hs = hex(l.shoes), ha = hex(l.hair);
  const dark = (c: RGB, f: number): RGB => [c[0] * f, c[1] * f, c[2] * f];
  const H: W = [[B.hips, 1]], S: W = [[B.spine, 1]], C: W = [[B.chest, 1]], N: W = [[B.neck, 1]];
  // Trikot, unten locker
  const rumpf: Ring[] = [
    { p: [0, 1.135, 0], r: .046, rz: .044, w: C, c: tr }, { p: [0, 1.118, 0], r: .066, rz: .056, w: C, c: tr }, { p: [0, 1.10, -.002], r: .118, rz: .072, w: C, c: sh },
    { p: [0, 1.06, -.004], r: .152, rz: .086, w: C, c: sh }, { p: [0, .97, 0], r: .15, rz: .096, w: C, c: sh }, { p: [0, .87, 0], r: .142, rz: .094, w: [[B.spine, .6], [B.chest, .4]], c: sh },
    { p: [0, .77, 0], r: .146, rz: .1, w: [[B.spine, .6], [B.hips, .4]], c: sh }, { p: [0, .665, 0], r: .156, rz: .112, w: H, c: sh }, { p: [0, .645, 0], r: .157, rz: .113, w: H, c: tr }, { p: [0, .65, 0], r: .1, rz: .07, w: H, c: dark(sh, .5) },
  ]; let s0 = 0, s1 = 0;
  const auf = (y: number) => { let i = 2; while (i < 6 && rumpf[i + 1].p[1] > y) i++; const a = rumpf[i], b = rumpf[i + 1], f = (a.p[1] - y) / (a.p[1] - b.p[1]), w = new Map<number, number>(); for (const [k, v] of a.w) w.set(k, v * (1 - f)); for (const [k, v] of b.w) w.set(k, (w.get(k) ?? 0) + v * f); return { r: a.r + (b.r - a.r) * f, rz: a.rz! + (b.rz! - a.rz!) * f, z: a.p[2] + (b.p[2] - a.p[2]) * f, w: [...w] as W }; };
  if (!l.muster) g.tube(rumpf, 16);
  else { // Muster: jedes Feld bekommt eigene Ecken, damit die Farbkanten scharf bleiben
    g.tube(rumpf.slice(0, 3), 24); g.tube(rumpf.slice(7), 24); s0 = g.pos.length / 3; const Y0 = 1.10, Y1 = .665, NY = 16, NA = 24;
    const farbe = (i: number, j: number) => { const a = (i + .5) / NA * Math.PI * 2, m = l.muster; return (m === 1 ? (i + 1) % 4 < 2 : m === 2 ? j % 4 > 1 : m === 3 ? Math.cos(a) > 0 : j > 3 && j < 8) ? tr : sh; };
    for (let j = 0; j < NY; j++) { const o = auf(Y0 + (Y1 - Y0) * j / NY), u = auf(Y0 + (Y1 - Y0) * (j + 1) / NY), yo = Y0 + (Y1 - Y0) * j / NY, yu = Y0 + (Y1 - Y0) * (j + 1) / NY;
      for (let i = 0; i < NA; i++) { const c = farbe(i, j), e = (q: ReturnType<typeof auf>, y: number, k: number) => { const a = (k % NA) / NA * Math.PI * 2; return g.vert(Math.cos(a) * q.r, y, q.z + Math.sin(a) * q.rz, c, q.w); }; const a = e(o, yo, i), b = e(o, yo, i + 1), d = e(u, yu, i), f = e(u, yu, i + 1); g.idx.push(a, b, d, b, f, d); } }
    s1 = g.pos.length / 3;
  }
  if (l.nr) { // Rückennummer liegt knapp über dem Stoff
    const z = String(l.nr), cw = .0235, ch = .031, B0 = z.length * 4 - 1, nf = hex(l.nrFarbe ?? l.trim), Y = 1.035;
    const ecke = (x: number, y: number, c: RGB, d: number) => { const q = auf(y), k = Math.max(.05, 1 - (x / q.r) ** 2); return g.vert(x * 1.02, y, q.z - Math.sqrt(k) * q.rz - d, c, q.w); };
    const feld = (x0: number, x1: number, y0: number, y1: number, c: RGB, d: number) => { const a = ecke(x0, y0, c, d), b = ecke(x1, y0, c, d), e = ecke(x0, y1, c, d), f = ecke(x1, y1, c, d); g.idx.push(a, e, b, b, e, f); };
    if (l.muster) for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const w = B0 * cw + .03; feld(w / 2 - w * i / 8, w / 2 - w * (i + 1) / 8, Y + .014 - j * .0457, Y + .014 - (j + 1) * .0457, sh, .004); }
    [...z].forEach((q, n) => ZEILE[+q].forEach((r, j) => [...r].forEach((v, i) => { if (v === '1') { const x = (B0 / 2 - n * 4 - i) * cw; feld(x, x - cw, Y - j * ch, Y - (j + 1) * ch, nf, .009); } })));
  }
  g.tube([{ p: [0, 1.2, .004], r: .036, w: N, c: sk }, { p: [0, 1.1, 0], r: .042, w: N, c: sk }], 10);
  g.tube([{ p: [0, .74, 0], r: .128, rz: .094, w: H, c: so }, { p: [0, .62, 0], r: .138, rz: .1, w: H, c: so }, { p: [0, .585, 0], r: .06, rz: .06, w: H, c: so }]);
  for (const s of [-1, 1]) {
    const A = s < 0 ? B.armL : B.armR, F = A + 1, T = s < 0 ? B.thighL : B.thighR, K = T + 1, Ft = T + 2;
    g.tube([
      { p: [s * .10, 1.105, 0], r: .02, w: C, c: sh }, { p: [s * .135, 1.092, 0], r: .044, w: [[B.chest, .6], [A, .4]], c: sh }, { p: [s * .162, 1.05, 0], r: .055, w: [[A, .8], [B.chest, .2]], c: sh },
      { p: [s * .172, .965, 0], r: .056, w: [[A, 1]], c: sh }, { p: [s * .173, .945, 0], r: .058, w: [[A, 1]], c: tr }, { p: [s * .173, .95, 0], r: .03, w: [[A, 1]], c: dark(sh, .5) },
    ], 10);
    g.tube([
      { p: [s * .17, .99, 0], r: .034, w: [[A, 1]], c: sk }, { p: [s * .172, .905, 0], r: .032, w: [[A, .85], [F, .15]], c: sk }, { p: [s * .172, .87, 0], r: .03, w: [[A, .5], [F, .5]], c: sk },
      { p: [s * .172, .83, .002], r: .031, w: [[F, 1]], c: sk }, { p: [s * .172, .71, .004], r: .022, w: [[F, 1]], c: sk }, { p: [s * .172, .69, .004], r: .021, w: [[F, 1]], c: sk },
    ], 9);
    g.blob([s * .172, .65, .01], [.021, .046, .032], F, sk, undefined, 8, 6);
    g.tube([
      { p: [s * .066, .70, 0], r: .07, rz: .085, w: [[B.hips, .7], [T, .3]], c: so }, { p: [s * .072, .62, 0], r: .08, rz: .092, w: [[T, .75], [B.hips, .25]], c: so }, { p: [s * .078, .52, 0], r: .084, rz: .094, w: [[T, 1]], c: so },
      { p: [s * .08, .455, 0], r: .088, rz: .097, w: [[T, 1]], c: so }, { p: [s * .08, .44, 0], r: .088, rz: .097, w: [[T, 1]], c: tr }, { p: [s * .08, .45, 0], r: .05, w: [[T, 1]], c: dark(so, .5) },
    ]);
    const x = s * .072;
    g.tube([
      { p: [x, .53, 0], r: .056, w: [[T, 1]], c: sk }, { p: [x, .43, .002], r: .049, w: [[T, .9], [K, .1]], c: sk }, { p: [x, .375, .006], r: .044, w: [[T, .5], [K, .5]], c: sk }, { p: [x, .33, .002], r: .042, w: [[K, .9], [T, .1]], c: sk },
      { p: [x, .275, -.008], r: .046, w: [[K, 1]], c: sk }, { p: [x, .27, -.008], r: .05, w: [[K, 1]], c: tr }, { p: [x, .25, -.01], r: .05, w: [[K, 1]], c: tr }, { p: [x, .245, -.01], r: .049, w: [[K, 1]], c: sc }, { p: [x, .15, -.004], r: .035, w: [[K, 1]], c: sc }, { p: [x, .08, 0], r: .032, w: [[K, .4], [Ft, .6]], c: sc }, { p: [x, .04, 0], r: .03, w: [[Ft, 1]], c: sc },
    ], 10);
    g.blob([x, .042, .042], [.043, .046, .112], Ft, hs, v => { if (v.y < -.5) v.y = -.5; if (v.z > 0) v.y *= 1 - v.z * .35; }, 12, 8);
    g.blob([x, .017, .042], [.047, .014, .117], Ft, [.96, .93, .84], undefined, 12, 4);
    g.blob([s * .108, 1.262, .0], [.014, .026, .019], B.head, dark(sk, .93), undefined, 8, 6);
    // Augen, Brauen
    g.blob([s * .041, 1.272, .106], [.0135, .019, .009], B.head, [.99, .97, .92], undefined, 10, 6);
    g.blob([s * .040, 1.27, .1125], [.0085, .0135, .006], B.head, [.13, .09, .1], undefined, 8, 6);
    g.blob([s * .043, 1.303, .108], [.0195, .0045, .007], B.head, dark(ha, .7), v => { v.y -= v.x * s * .5; }, 8, 4);
    g.blob([s * .062, 1.232, .088], [.018, .011, .009], B.head, [Math.min(1, sk[0] * 1.02), sk[1] * .74, sk[2] * .68], undefined, 8, 5);
  }
  // Kopf mit schmalerem Kinn
  g.blob([0, 1.275, .008], [.108, .125, .112], B.head, sk, v => { if (v.y < 0) { const k = 1 + v.y * .33; v.x *= k; v.z *= 1 + v.y * .14; } }, 20, 14);
  g.blob([0, 1.247, .122], [.0115, .013, .014], B.head, dark(sk, .96), undefined, 8, 6);
  g.blob([0, 1.209, .108], [.024, .0052, .006], B.head, [.55, .2, .18], v => { v.y += v.x * v.x * 1.6; }, 10, 4);
  // Haare
  const cap = (r: number, front: number, low: number) => g.blob([0, 1.292, -.006], [.118 * r, .122 * r, .122 * r], B.head, ha, v => {
    const lim = v.z > .25 ? front : low; if (v.y < lim) { v.y = lim; v.multiplyScalar(.86); }
  }, 22, 14);
  const tuft = (x: number, y: number, z: number, dx: number, dy: number, dz: number, r: number, len: number) => {
    const d = new THREE.Vector3(dx, dy, dz).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    g.blob([x, y, z], [1, 1, 1], B.head, dark(ha, .9 + Math.abs(x * 37 % .3)), v => { const t = (v.y + 1) / 2; v.set(v.x * r * (1 - t * .75), v.y * len, v.z * r * (1 - t * .75)).applyQuaternion(q); }, 7, 6);
  };
  if (l.style === 'kurz') {
    cap(1.02, .5, -.12); for (let i = 0; i < 26; i++) { const h = .3 + (i % 9) / 9 * .68, a = i * 2.4, r = Math.sqrt(1 - h * h); if (Math.sin(a) * r > .5 && h < .6) continue; const x = Math.cos(a) * r, z = Math.sin(a) * r; tuft(x * .112, 1.293 + h * .118, z * .116 - .005, x * .5, 1, z * .5, .026, .02); }
  } else if (l.style === 'kappe') { // Kappe verkehrt herum, vorn schaut der Pony heraus
    const kf = hex(l.zweit ?? l.shirt); cap(1.0, .45, -.55); for (let i = -4; i <= 4; i++) tuft(i * .021, 1.33, .1 - Math.abs(i) * .005, i * .2, -1, .25, .018, .022);
    g.blob([0, 1.31, -.006], [.131, .122, .134], B.head, kf, v => { if (v.y < .22) { v.y = .22; v.multiplyScalar(.96); } }, 22, 12); g.blob([0, 1.336, -.155], [.082, .009, .085], B.head, dark(kf, .8), v => { v.y -= Math.abs(v.x) * .9; }, 14, 6); g.blob([0, 1.433, -.006], [.014, .009, .014], B.head, dark(kf, .8), undefined, 8, 5);
  } else if (l.style === 'wild') {
    cap(1.03, .42, -.35);
    for (let i = 0; i < 30; i++) { const a = i * 2.4, h = .15 + (i % 7) / 7 * .85, r = Math.sqrt(1 - h * h); if (Math.sin(a) * r > .35 && h < .5) continue; const x = Math.cos(a) * r, z = Math.sin(a) * r; tuft(x * .11, 1.295 + h * .112, z * .114 - .004, x + .5, h * .7 + .15, z + .25, .03, .046); }
    for (let i = -3; i <= 3; i++) tuft(i * .024, 1.372, .088, .45 + i * .1, -.55, .8, .023, .04);
  } else if (l.style === 'afro') {
    cap(1.12, .3, -.4);
    for (let i = 0; i < 46; i++) { const h = -.25 + i / 46 * 1.25, a = i * 2.4, r = Math.sqrt(Math.max(0, 1 - h * h)); if (Math.sin(a) * r > .4 && h < .45) continue; g.blob([Math.cos(a) * r * .132, 1.305 + h * .13, Math.sin(a) * r * .132 - .008], [.042, .042, .042], B.head, dark(ha, .85 + (i % 5) * .07), undefined, 7, 5); }
  } else {
    cap(1.05, .4, l.style === 'bob' || l.style === 'lang' ? -.85 : -.45);
    for (let i = -4; i <= 4; i++) tuft(i * .021, 1.365, .092 - Math.abs(i) * .004, i * .16, -1, .35, .02, .034);
    if (l.style === 'zopf') { tuft(0, 1.38, -.12, 0, .3, -1, .045, .035); tuft(0, 1.32, -.185, 0, -1, -.35, .05, .1); }
    else if (l.style === 'zoepfe') for (const s of [-1, 1]) { g.blob([s * .125, 1.29, -.03], [.02, .02, .02], B.head, tr, undefined, 8, 6); tuft(s * .145, 1.225, -.03, s * .45, -1, -.1, .044, .085); }
    else for (const s of [-1, 1]) tuft(s * .105, 1.25, .02, s * .1, -1, .1, .035, .075);
    if (l.style === 'lang') { for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI; tuft(Math.cos(a) * .098, 1.2, Math.sin(a) * .098 - .012, Math.cos(a) * .22, -1, Math.sin(a) * .28, .043, .125 + (i % 2) * .015); } }
  }
  if (l.extra === 1) for (const s of [-1, 1]) { // Brille
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; g.blob([s * .042 + Math.cos(a) * .031, 1.272 + Math.sin(a) * .029, .123 - Math.max(0, Math.cos(a) * s) * .012], [.0068, .0068, .006], B.head, [.16, .13, .2], undefined, 6, 4); }
    g.blob([s * .006, 1.276, .127], [.009, .005, .005], B.head, [.16, .13, .2], undefined, 6, 4); g.blob([s * .098, 1.279, .055], [.006, .006, .06], B.head, [.16, .13, .2], undefined, 6, 6);
  }
  if (l.extra === 2) { const k = l.style === 'afro' ? 1.17 : l.style === 'wild' ? 1.15 : 1.1, bf = hex(l.zweit ?? l.trim); g.tube([{ p: [0, 1.349, -.002], r: .1 * k, rz: .104 * k, w: [[B.head, 1]], c: bf }, { p: [0, 1.34, -.001], r: .109 * k, rz: .113 * k, w: [[B.head, 1]], c: bf }, { p: [0, 1.322, 0], r: .113 * k, rz: .117 * k, w: [[B.head, 1]], c: bf }, { p: [0, 1.314, 0], r: .106 * k, rz: .11 * k, w: [[B.head, 1]], c: dark(bf, .8) }], 22); }
  if (l.extra === 3) for (const s of [-1, 1]) for (const [x, y] of [[.034, 1.241], [.05, 1.247], [.064, 1.238], [.045, 1.232]]) g.blob([s * x, y, .1165 - x * x * 4.6], [.0042, .0042, .004], B.head, dark(sk, .62), undefined, 6, 4);
  const G = g.geometry();
  if (s1 > s0) { const n = G.attributes.normal, M = new Map<string, number[]>(), key = (i: number) => [0, 1, 2].map(k => Math.round(g.pos[i * 3 + k] * 1e4)).join(); for (let i = s0; i < s1; i++) { const k = key(i), v = M.get(k) ?? [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); M.set(k, v); } for (let i = s0; i < s1; i++) { const [x, y, z] = M.get(key(i))!, q = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / q, y / q, z / q); } }
  return G;
}

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0);
const lerp = THREE.MathUtils.lerp, ss = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;

const tmpQ = [0, 0, 0, 1];
export class Kid {
  root = new THREE.Group(); bones: THREE.Bone[] = []; phase = 0; kickT = -1; kickSide = 1; kickPow = 1; cheer = 0; sad = 0; slide = 0; dive = 0; diveY = 0; hold = 0; fall = 0; air = 0; airT = 0; airY = 0; trick = 0; trickT = 0; trickSide = 1; fooled = 0; private TK = 0; private FO = 0; /* trick: 1 = Übersteiger, trickT 0..1; fooled: 1 = ausgespielt */ private AH = 0; private AB = 0; private AV = 0; /* air: 1 Kopfball, 2 Volley, 3 Fallrückzieher; airT: 0..1 bis Treffer, 1..2 danach */ private S = 0; private D = 0; private Hh = 0; private Fl = 0; private At = 0; t = Math.random() * 9;
  lean = V(); footDown = false; private run = 0;
  private restLocal: THREE.Vector3[] = [];
  constructor(look: Look) {
    for (const [p, x, y, z] of JOINT) {
      const b = new THREE.Bone(); const o = p < 0 ? [0, 0, 0] : JOINT[p].slice(1);
      b.position.set(x - o[0], y - o[1], z - o[2]); this.restLocal.push(b.position.clone());
      if (p >= 0) this.bones[p].add(b); this.bones.push(b);
    }
    const geo = body(look), m = new THREE.SkinnedMesh(geo, paint({ rough: .22 })), s = new THREE.SkinnedMesh(geo, flatShadow());
    m.add(this.bones[0]); this.root.add(m, s); this.root.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(this.bones); m.bind(sk); s.bind(sk); m.frustumCulled = s.frustumCulled = false;
  }
  kick(side: number, pow: number) { this.kickT = 0; this.kickSide = side; this.kickPow = pow; }

  /** speed = m/s nach vorn, ax/az = Beschleunigung in Blickrichtungs-Koordinaten */
  update(dt: number, speed: number, ax = 0, az = 0, look = 0) {
    const b = this.bones, B0 = this.t += dt;
    this.run = lerp(this.run, clamp(speed / 1.2, 0, 1), 1 - Math.exp(-dt * 14));
    const r = this.run, sp = clamp(speed / 8, 0, 1);
    const cad = 1.45 + speed * .175, stride = speed / cad, duty = lerp(.6, .3, clamp(speed / 5, 0, 1));
    const old = this.phase; this.phase = (this.phase + cad * dt * (speed > .15 ? 1 : 0)) % 1;
    this.footDown = Math.floor(old * 2) !== Math.floor(this.phase * 2) && speed > 1;
    this.lean.x = lerp(this.lean.x, clamp(ax * .017, -.34, .34), 1 - Math.exp(-dt * 9));
    this.lean.z = lerp(this.lean.z, clamp(az * .016, -.3, .28), 1 - Math.exp(-dt * 9));

    let K = 0, kt = 0;
    if (this.kickT >= 0) { this.kickT += dt; kt = this.kickT; K = ss(kt, 0, .05) * (1 - ss(kt, .3, .5)); if (kt > .5) this.kickT = -1; }
    const kp = ss(kt, .06, .2), kd = this.kickSide;                      // 0 = ausgeholt, 1 = durchgeschwungen
    const ph = this.phase * Math.PI * 2, c = this.cheer;
    const hop = c * Math.abs(Math.sin(B0 * 9)) * .24;

    // Grätsche, Hechtsprung, Ball halten, Sturz: weich eingeblendet
    const ez = (a: number, t: number, s: number) => lerp(a, t, 1 - Math.exp(-dt * s));
    this.S = ez(this.S, this.slide, this.slide ? 26 : 9); this.D = ez(this.D, this.dive, this.dive ? 20 : 8); this.Hh = ez(this.Hh, this.hold, 14); this.Fl = ez(this.Fl, this.fall, this.fall ? 20 : 7);
    const S = this.S, D = this.D, aD = Math.abs(D), Hh = this.Hh, Fl = this.Fl, low = Math.max(S, Fl);
    this.AH = ez(this.AH, this.air === 1 ? 1 : 0, 18); this.AB = ez(this.AB, this.air === 3 ? 1 : 0, this.air === 3 ? 24 : 6); this.AV = ez(this.AV, this.air === 2 ? 1 : 0, 16); if (this.air) this.At = this.airT;
    const AH = this.AH, AB = this.AB, AV = this.AV, at = this.At, up = at < 1 ? Math.sin(at * Math.PI / 2) : Math.cos(Math.min(1, (at - 1) * 1.5) * Math.PI / 2), snap = ss(at, .72, 1.12), hipY = at < 1 ? lerp(.62, Math.max(.72, this.airY - .62), up) : lerp(.17, Math.max(.72, this.airY - .62), Math.max(0, up));
    this.TK = ez(this.TK, this.trick, this.trick ? 30 : 12); this.FO = ez(this.FO, this.fooled, this.fooled ? 16 : 7); const TK = this.TK, FO = this.FO, tt = this.trickT, ts = this.trickSide, fake = Math.sin(clamp(tt / .7, 0, 1) * Math.PI), wob = Math.sin(B0 * 15);
    // Becken
    const bob = Math.cos(ph * 2 + .6) * .028 * r * (.5 + sp);
    b[0].position.set(0, .70 - .035 * r - .03 * sp + bob - .012 * (1 - r) - .05 * K + hop, 0);
    b[0].rotation.set(.1 * r + .1 * sp + this.lean.z * .6 - .22 * K * kp, Math.cos(ph) * .2 * r + K * kd * lerp(.55, -.5, kp), -this.lean.x + Math.sin(ph) * .03 * r, 'YXZ');
    b[0].position.y = lerp(lerp(b[0].position.y, .17, low), .3 + this.diveY, aD);
    b[0].rotation.x = lerp(lerp(b[0].rotation.x, -.75, S), .9, Fl * (1 - S)); b[0].rotation.y = lerp(b[0].rotation.y, .35, S); b[0].rotation.z = lerp(b[0].rotation.z, -Math.sign(D) * 1.42, aD);
    if (AH > .01) { b[0].position.y += AH * Math.max(0, this.airY - 1.42) * Math.max(0, up); b[0].rotation.x = lerp(b[0].rotation.x, lerp(-.22, .2, snap), AH); }
    if (AV > .01) { b[0].rotation.z = lerp(b[0].rotation.z, .42 * ss(this.airY, .4, 1), AV); }
    if (AB > .01) { b[0].position.y = lerp(b[0].position.y, hipY, AB); b[0].rotation.x = lerp(b[0].rotation.x, at < 1 ? lerp(-.2, -1.5, ss(at, .05, .8)) : -1.5, AB); b[0].rotation.y = lerp(b[0].rotation.y, 0, AB); b[0].rotation.z = lerp(b[0].rotation.z, 0, AB); }
    if (TK > .01) { b[0].position.y -= .07 * TK * fake; b[0].position.x += ts * .09 * TK * fake; b[0].rotation.z -= ts * .24 * TK * fake; b[0].rotation.y += ts * .4 * TK * fake; }
    if (FO > .01) { b[0].position.y -= .1 * FO; b[0].rotation.x = lerp(b[0].rotation.x, -.24, FO); b[0].rotation.z += wob * .2 * FO; }
    // Oberkörper dreht gegen
    const br = Math.sin(B0 * 2.1) * .02 * (1 - r);
    b[1].rotation.set(.06 * r + .1 * sp + br + this.lean.z * .3 + .12 * K, -Math.cos(ph) * .2 * r - K * kd * lerp(.35, -.3, kp), this.lean.x * .35);
    b[2].rotation.set(.05 * r + .06 * sp - br - .1 * c, -Math.cos(ph) * .22 * r - K * kd * lerp(.35, -.35, kp), this.lean.x * .2);
    b[3].rotation.set(-.1 * r - .1 * sp, look * .4, this.lean.x * .2);
    b[4].rotation.set(-.08 * r - .06 * sp + .16 * K - .15 * c, look * .5 + Math.cos(ph) * .1 * r, this.lean.x * .2);
    if (AH > .01) { b[1].rotation.x = lerp(b[1].rotation.x, lerp(-.38, .4, snap), AH); b[2].rotation.x = lerp(b[2].rotation.x, lerp(-.25, .3, snap), AH); b[4].rotation.x = lerp(b[4].rotation.x, lerp(-.3, .25, snap), AH); }
    if (AB > .01) { b[1].rotation.x = lerp(b[1].rotation.x, lerp(0, .3, snap), AB); b[4].rotation.x = lerp(b[4].rotation.x, .45, AB); }
    if (TK > .01) { b[2].rotation.z -= ts * .3 * TK * fake; b[4].rotation.z += ts * .25 * TK * fake; } if (FO > .01) { b[1].rotation.x += .2 * FO; b[2].rotation.z -= wob * .22 * FO; }
    // Arme
    for (const s of [-1, 1]) {
      const A = b[s < 0 ? 5 : 7], F = b[s < 0 ? 6 : 8], sw = Math.cos(ph) * s;
      let x = sw * lerp(.5, 1.05, sp) * r + .15 * r, z = s * (.13 + .12 * r + .1 * sp), e = -(.18 + r * lerp(.8, 1.5, sp) - sw * .25 * r);
      const kx = s === kd ? lerp(-.7, .9, kp) : lerp(.9, -.9, kp);
      x = lerp(x, kx, K); z = lerp(z, s * 1.05, K); e = lerp(e, -.45, K);
      x = lerp(x, -.15, c); z = lerp(z, s * (2.55 + Math.sin(B0 * 13 + s) * .18), c); e = lerp(e, -.35, c);
      x = lerp(x, s < 0 ? .9 : -.3, S); z = lerp(z, s * (s < 0 ? .55 : 1.1), S); e = lerp(e, -.2, S);
      x = lerp(x, -1.5, Fl * (1 - S)); z = lerp(z, s * .35, Fl * (1 - S)); x = lerp(x, -.25, aD); z = lerp(z, s * 2.85, aD); e = lerp(e, -.1, Math.max(aD, Fl));
      x = lerp(x, lerp(-1, .7, snap), AH); z = lerp(z, s * 1.15, AH); e = lerp(e, -.9, AH); z = lerp(z, s * 1.25, AV); x = lerp(x, .35, AB); z = lerp(z, s * (at > 1.2 ? .7 : 1.35), AB); e = lerp(e, -.25, AB);
      z = lerp(z, s * 1.05, TK * .8); e = lerp(e, -.6, TK * .8); x = lerp(x, -.3 + wob * s * .7, FO); z = lerp(z, s * 1.35, FO); e = lerp(e, -.35, FO);
      x = lerp(x, -.72, Hh); z = lerp(z, -s * .1, Hh); e = lerp(e, -.95, Hh); x = lerp(x, -2.3, this.sad); z = lerp(z, s * .5, this.sad); e = lerp(e, -2.1, this.sad);
      A.rotation.set(x, 0, z, 'ZXY'); F.rotation.set(e, 0, 0);
    }
    // Beine
    for (const s of [-1, 1]) {
      const p = (this.phase + (s < 0 ? 0 : .5)) % 1, half = Math.min(duty * stride / 2, .42);
      let z: number, y: number, pit: number;
      if (p < duty) { const u = p / duty; z = lerp(half, -half, u) + .02; y = .07 + ss(u, .55, 1) * .07 * r; pit = lerp(-.18, 0, ss(u, 0, .25)) + ss(u, .55, 1) * .75; }
      else { const u = (p - duty) / (1 - duty), e = u * u * (3 - 2 * u); z = lerp(-half, half, e) + .02 + Math.sin(u * Math.PI) * .06 * sp; y = .07 + Math.sin(Math.pow(u, .75) * Math.PI) * lerp(.1, .4, sp) + (1 - u) * .07; pit = lerp(.95, -.2, ss(u, .15, .9)); }
      const idleZ = s * .035, tgt = V().set(s * lerp(.095, .055, r), lerp(.07, y, r), lerp(idleZ, z, r)); pit *= r;
      if (s === kd && K > 0) {
        const kz = kt < .09 ? lerp(-.2, -.5, ss(kt, 0, .09)) : lerp(-.5, .56, ss(kt, .09, .24));
        const ky = kt < .09 ? lerp(.15, .38, ss(kt, 0, .09)) : kt < .15 ? lerp(.38, .1, ss(kt, .09, .15)) : lerp(.1, .3 + .4 * this.kickPow, ss(kt, .15, .27));
        tgt.lerp(V().set(s * .07 - kp * s * .1, ky, kz), K); pit = lerp(pit, .7, K);
      } else if (K > 0) tgt.lerp(V().set(s * .09, .07, .1 - kp * .15), K * .8);
      tgt.y += hop * .9; if (c > 0) pit = lerp(pit, clamp(hop * 5, 0, .8), c);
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
      if (aD > .01) { const q = Q().setFromEuler(b[0].rotation), t2 = V().set(s * .1, -.52 + (s === Math.sign(D) ? .16 : 0), -.12).applyQuaternion(q).add(b[0].position); tgt.lerp(t2, aD); }
      this.leg(s, tgt, pit);
    }
  }
  /** Pose für das Replay sichern bzw. zwischen zwei Aufnahmen überblenden (64 Zahlen pro Kind) */
  save(o: Float32Array, i: number) { const r = this.root, h = this.bones[0].position; o[i] = r.position.x; o[i + 1] = r.position.z; o[i + 2] = Math.sin(r.rotation.y); o[i + 3] = Math.cos(r.rotation.y); o[i + 4] = h.y; this.bones.forEach((b, k) => b.quaternion.toArray(o as any, i + 5 + k * 4)); }
  load(a: Float32Array, b: Float32Array, i: number, t: number) { const L = (k: number) => lerp(a[i + k], b[i + k], t); this.root.position.set(L(0), 0, L(1)); this.root.rotation.y = Math.atan2(L(2), L(3)); this.bones[0].position.set(0, L(4), 0); this.bones.forEach((q, k) => { const j = i + 5 + k * 4; THREE.Quaternion.slerpFlat(tmpQ, 0, a as any, j, b as any, j, t); q.quaternion.fromArray(tmpQ); }); }
  sit() { // für Zuschauer auf der Bank
    const b = this.bones; b[0].position.set(0, .5, 0); b[0].rotation.set(-.1, 0, 0); b[1].rotation.set(.12, 0, 0);
    for (const s of [-1, 1]) { b[s < 0 ? 5 : 7].rotation.set(-.55, 0, s * .12); b[s < 0 ? 6 : 8].rotation.set(-.7, 0, 0); this.leg(s, V().set(s * .1, .07, .36), 0); }
  }
  private leg(s: number, tgt: THREE.Vector3, pitch: number) {
    const hip = this.bones[0], T = this.bones[s < 0 ? 9 : 12], S = this.bones[s < 0 ? 10 : 13], F = this.bones[s < 0 ? 11 : 14];
    const hq = Q().setFromEuler(hip.rotation), o = this.restLocal[s < 0 ? 9 : 12].clone().applyQuaternion(hq).add(hip.position);
    const aD = Math.abs(this.D), yaw = Q().setFromAxisAngle(new THREE.Vector3(0, 1, 0), hip.rotation.y * .4).slerp(hq, Math.max(aD, this.AB)), pole = V().set(s * .08, 0, 1).applyQuaternion(yaw);
    const d = tgt.clone().sub(o), L = clamp(d.length(), .12, .597), u = d.normalize(), a = Math.acos(L / .6);
    const f = pole.clone().addScaledVector(u, -pole.dot(u)).normalize();
    const td = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(f, Math.sin(a)), sd = u.clone().multiplyScalar(L).addScaledVector(td, -.3).normalize();
    const side = V().crossVectors(u, f).negate().normalize();
    const face = (dir: THREE.Vector3) => { const y = dir.clone().negate(), z = V().crossVectors(side, y); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, y, z)); };
    const tq = face(td), sq = face(sd), fq = yaw.multiply(Q().setFromAxisAngle(X, pitch));
    T.quaternion.copy(hq.invert().multiply(tq)); S.quaternion.copy(tq.invert().multiply(sq)); F.quaternion.copy(sq.invert().multiply(fq));
  }
}
