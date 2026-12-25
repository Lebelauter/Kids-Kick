// Alle "gemalten" Texturen entstehen beim Start per Canvas – keine Bilddateien nötig.
import * as THREE from 'three';

let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed & 0xfffffff) / 0x10000000; };
export const rr = (a: number, b: number) => a + rnd() * (b - a);

export function canvas(w: number, h = w) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
}
export function tex(c: HTMLCanvasElement, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8; return t;
}

/** Kachelbare Pinselstriche. R = Grasstriche, G = breite Tupfer, B = Blattkanten */
export function strokeTile() {
  const N = 1024;
  const layer = (count: number, len: [number, number], wid: [number, number], ang: () => number, bristles: number) => {
    const [c, g] = canvas(N);
    g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const x = rnd() * N, y = rnd() * N, a = ang(), l = rr(...len), w = rr(...wid), v = rr(20, 235) | 0;
      const dx = Math.cos(a) * l, dy = Math.sin(a) * l, bend = rr(-.25, .25) * l;
      const m = l + w;
      for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
        const X = x + ox, Y = y + oy;
        if (X < -m || Y < -m || X > N + m || Y > N + m) continue;
        for (let b = 0; b < bristles; b++) {
          const o = (b - (bristles - 1) / 2) * w / bristles;
          const px = -Math.sin(a) * o, py = Math.cos(a) * o, vv = Math.max(0, Math.min(255, v + ((i * 31 + b * 47) % 40) - 20));
          g.strokeStyle = `rgba(${vv},${vv},${vv},.7)`; g.lineWidth = w / bristles * 1.35;
          g.beginPath(); g.moveTo(X + px, Y + py);
          g.quadraticCurveTo(X + px + dx / 2 - dy / l * bend, Y + py + dy / 2 + dx / l * bend, X + px + dx, Y + py + dy); g.stroke();
        }
      }
    }
    return g.getImageData(0, 0, N, N).data;
  };
  const R = layer(9000, [14, 46], [3, 8], () => Math.PI / 2 + rr(-.6, .6), 2);
  const G = layer(2600, [30, 95], [14, 34], () => rr(-.5, .5), 5);
  const B = layer(5200, [10, 30], [8, 20], () => rr(0, 6.28), 2);
  const [c, g] = canvas(N), im = g.createImageData(N, N);
  for (let i = 0; i < N * N * 4; i += 4) { im.data[i] = R[i]; im.data[i + 1] = G[i]; im.data[i + 2] = B[i]; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  return tex(c);
}

const perm = Array.from({ length: 512 }, () => rnd());
function vnoise(x: number, y: number) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y;
  const h = (a: number, b: number) => perm[(((a * 73 + b * 179) % 509) + 509) % 509];
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return (h(X, Y) * (1 - sx) + h(X + 1, Y) * sx) * (1 - sy) + (h(X, Y + 1) * (1 - sx) + h(X + 1, Y + 1) * sx) * sy;
}
export const fbm = (x: number, y: number) => vnoise(x, y) * .5 + vnoise(x * 2.1 + 9, y * 2.1) * .27 + vnoise(x * 4.3, y * 4.3 + 5) * .15 + vnoise(x * 9, y * 9) * .08;

export const MASK = 96; // Meter, die die Schattenkarte abdeckt
/** R = Sonne(1)/Baumschatten(0), G = abgewetzte Erde */
export function shadeMask(trees: { x: number; z: number; r: number }[], shadow: THREE.Vector2) {
  const N = 512, [c, g] = canvas(N), im = g.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i / N - .5) * MASK, z = (j / N - .5) * MASK;
    let v = .5 + (fbm(x * .1 + 20, z * .17 + 3) - .5) * 2.3;
    v += .26 * Math.exp(-((z + 1.5) ** 2) / 26);                 // sonniges Band in der Mitte
    v -= .2 * Math.exp(-((z - 11) ** 2) / 12);
    for (const t of trees) {
      const dx = x - t.x - shadow.x * 4, dz = z - t.z - shadow.y * 4;
      v -= .6 * Math.exp(-(dx * dx * .35 + dz * dz) / (t.r * t.r));
    }
    const ax = Math.abs(x);
    let d = Math.exp(-((ax - 17) ** 2 / 5 + z * z / 5)) * .95 + Math.exp(-(x * x + z * z) / 3) * .6;
    d *= .55 + fbm(x * .8, z * .8) * .9;
    const k = (j * N + i) * 4;
    im.data[k] = Math.max(0, Math.min(1, v)) * 255; im.data[k + 1] = Math.min(1, d) * 255; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = tex(c, false); t.flipY = false; return t;
}

/** Laubbüschel mit Alpha. R = Helligkeit */
export function leafCard() {
  const N = 256, [c, g] = canvas(N); g.lineCap = 'round';
  for (let i = 0; i < 210; i++) {
    const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 98, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
    const v = (90 + rnd() * 165) | 0, l = rr(8, 20), b = a + rr(-1, 1);
    g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = rr(7, 13);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke();
  }
  return tex(c, false);
}

/** Gemalte Hausfassaden, 4 nebeneinander */
export function facades() {
  const W = 512, [c, g] = canvas(W * 4, W), [gc, gg] = canvas(W * 4, W); gg.fillStyle = '#000'; gg.fillRect(0, 0, W * 4, W); let ox = 0; const lit = (x: number, y: number, w: number, h: number, p: number) => { if (rnd() < p) { const v = rr(150, 255) | 0; gg.fillStyle = `rgb(${v},${v},${v})`; gg.fillRect(ox + x, y, w, h); } };
  const walls = ['#e3b878', '#d98f62', '#ead2a2', '#c9a27c'], shut = ['#3f7f78', '#7a4630', '#5d7f4a', '#3d6687'], awn = ['#d8553a', '#2f8f83', '#e0a63a', '#c84f3c'];
  for (let k = 0; k < 4; k++) {
    ox = k * W; g.save(); g.translate(k * W, 0); g.beginPath(); g.rect(0, 0, W, W); g.clip();
    g.fillStyle = walls[k]; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd() > .5 ? `rgba(255,236,190,${rnd() * .16})` : `rgba(110,60,50,${rnd() * .12})`;
      g.save(); g.translate(rnd() * W, rnd() * W); g.rotate(rr(-.4, .4)); g.fillRect(0, 0, rr(20, 80), rr(5, 18)); g.restore();
    }
    g.fillStyle = 'rgba(90,60,60,.35)'; g.fillRect(0, W - 46, W, 46);
    const win = (x: number, y: number, w: number, h: number) => {
      g.fillStyle = 'rgba(80,45,45,.35)'; g.fillRect(x + 6, y + 8, w + 30, h);
      g.fillStyle = shut[k]; g.fillRect(x - 28, y, 26, h); g.fillRect(x + w + 2, y, 26, h);
      g.fillStyle = 'rgba(0,0,0,.18)'; for (let s = 6; s < h; s += 10) { g.fillRect(x - 26, y + s, 22, 3); g.fillRect(x + w + 4, y + s, 22, 3); }
      g.fillStyle = '#f4e6c8'; g.fillRect(x - 3, y - 4, w + 6, h + 8);
      g.fillStyle = '#35505f'; g.fillRect(x + 3, y + 3, w - 6, h - 6); lit(x + 3, y + 3, w - 6, h - 6, .62);
      g.fillStyle = 'rgba(160,205,215,.6)'; g.beginPath(); g.moveTo(x + 5, y + h * .6); g.lineTo(x + w * .7, y + 5); g.lineTo(x + w - 5, y + 5); g.lineTo(x + 5, y + h - 8); g.fill();
      g.fillStyle = '#f4e6c8'; g.fillRect(x + w / 2 - 2, y, 4, h); g.fillRect(x, y + h * .4, w, 4);
      if (rnd() > .4) for (let f = 0; f < 22; f++) { g.fillStyle = ['#4d7d3c', '#6f9a3f', '#d9503c', '#f0b83e'][f % 4]; g.beginPath(); g.arc(x + rnd() * w, y + h + rnd() * 14, rr(4, 8), 0, 7); g.fill(); }
    };
    for (const x of [70, 226, 382]) { win(x, 40, 60, 84); win(x, 186, 60, 84); }
    // Erdgeschoss: Laden + Tür
    g.fillStyle = '#3a4a50'; g.fillRect(50, 352, 230, 120);
    g.fillStyle = 'rgba(245,200,120,.55)'; g.fillRect(60, 362, 100, 100); g.fillRect(170, 362, 100, 100); lit(60, 362, 100, 100, 1); lit(170, 362, 100, 100, 1);
    for (let s = 0; s < 10; s++) { g.fillStyle = s % 2 ? '#f6ead0' : awn[k]; g.beginPath(); g.moveTo(40 + s * 25, 316); g.lineTo(65 + s * 25, 316); g.lineTo(65 + s * 25, 360); g.arc(52.5 + s * 25, 360, 12.5, 0, Math.PI); g.fill(); }
    g.fillStyle = '#f4e6c8'; g.fillRect(352, 338, 92, 174); g.fillStyle = shut[k]; g.fillRect(360, 346, 76, 166);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(368, 356, 26, 60); g.fillRect(402, 356, 26, 60); g.fillRect(368, 430, 60, 66);
    g.restore();
  }
  return { map: tex(c, false), glow: tex(gc, false) };
}

// ---------- Hinterhof
/** Lichtkarte aus einer Funktion: 1 = Sonne, 0 = Schatten; f = weiches Rauschen */
export function maske(licht: (x: number, z: number, f: (x: number, z: number) => number) => number) {
  const N = 768, [c, g] = canvas(N), im = g.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 4; im.data[k] = Math.max(0, Math.min(1, licht((i / N - .5) * MASK, (j / N - .5) * MASK, fbm))) * 255; im.data[k + 3] = 255; }
  g.putImageData(im, 0, 0); const t = tex(c, false); t.flipY = false; return t as THREE.Texture;
}
/** Schatten im Hof: Dachkanten links, Baum rechts, Wäscheleinen */
export function yardMask() {
  const N = 1024, [c, g] = canvas(N), im = g.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i / N - .5) * MASK, z = (j / N - .5) * MASK, n = fbm(x * .5 + 40, z * .5 + 9) - .5; let v = 1;
    const roof = z < -3.2 ? -4.6 : z < 1.1 ? -8.4 : z < 4 ? -5.6 : -9.6; v = Math.min(v, .5 + (x - roof - (z + 8) * .16 + n * .5) * 1.1);
    if (z > -5.2 && z < 4) for (const q of [-1.6, 3.4]) { const u = x - q - (z + 4) * 1.1; if (Math.abs(u % 1.5) < .5 && Math.abs(u) < 3.4 && Math.abs(z + 3.4 - u * .2) < .55) v = Math.min(v, .22); }
    const dx = x - 13.2, dz = z + 2.6; v = Math.min(v, 1.15 - 1.5 * Math.exp(-(dx * dx * .5 + dz * dz) / 7) - (fbm(x * 1.3, z * 1.3) - .5) * 1.1 * Math.exp(-(dx * dx * .4 + dz * dz) / 14));
    v = Math.min(v, .5 + (z + 7.35) * .9 + n * .4); const k = (j * N + i) * 4; im.data[k] = Math.max(0, Math.min(1, v)) * 255; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = tex(c, false); t.flipY = false; return t;
}
/** Linien und Kreidebilder auf dem Asphalt, 28 x 16 m */
export function chalk(px: number, pz: number) {
  const K = 72, W = 28 * K, H = 16 * K, [c, g] = canvas(W, H); g.translate(W / 2, H / 2); g.scale(K, K); g.lineCap = g.lineJoin = 'round';
  const line = (col: string, w: number, f: () => void) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); f(); g.stroke(); };
  line('#fff8e4', .1, () => { g.rect(-px, -pz + .28, px * 2, pz * 2 - .56); g.moveTo(0, -pz); g.lineTo(0, pz); g.moveTo(2.3, 0); g.arc(0, 0, 2.3, 0, 7); for (const s of [-1, 1]) { g.moveTo(s * px, -4); g.lineTo(s * (px - 3.6), -4); g.lineTo(s * (px - 3.6), 4); g.lineTo(s * px, 4); } });
  const rough = (col: string, w: number, pts: number[][], close = false) => { for (let k = 0; k < 2; k++) line(col, w, () => { pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + rr(-.03, .03), y + rr(-.03, .03))); if (close) g.closePath(); }); };
  // Hüpfkästchen
  g.save(); g.translate(-6.4, 4.7); g.rotate(-.12); [[0, 0], [1, 0], [2, -.5], [2, .5], [3, 0], [4, -.5], [4, .5], [5, 0]].forEach(([x, y], i) => { const q = .82; rough(['#ff9fb4', '#ffe27a', '#8fe3ff', '#b5f0a0'][i % 4], .055, [[x * .84, y * .84], [x * .84 + q, y * .84], [x * .84 + q, y * .84 + q], [x * .84, y * .84 + q]], true); g.fillStyle = '#fff8e4'; g.font = '.55px "Caveat Brush", cursive'; g.fillText('' + (i + 1), x * .84 + .3, y * .84 + .6); }); g.restore();
  // Sonne, Herz, Stern, Blume, Schlange
  g.save(); g.translate(6.1, -4.7); rough('#ffd94f', .07, Array.from({ length: 16 }, (_, i) => [Math.cos(i / 16 * 6.28) * .75, Math.sin(i / 16 * 6.28) * .75]), true); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; rough('#ffb93f', .07, [[Math.cos(a) * .95, Math.sin(a) * .95], [Math.cos(a) * 1.35, Math.sin(a) * 1.35]]); } rough('#ffd94f', .06, [[-.3, .15], [-.1, .35], [.15, .35], [.32, .12]]); g.fillStyle = '#ffd94f'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * .25, -.2, .07, 0, 7); g.fill(); } g.restore();
  const star = (x: number, y: number, r: number, col: string) => rough(col, .05, Array.from({ length: 10 }, (_, i) => [x + Math.sin(i * Math.PI / 5) * (i % 2 ? r * .45 : r), y - Math.cos(i * Math.PI / 5) * (i % 2 ? r * .45 : r)]), true);
  star(-3.4, -4.6, .6, '#8fe3ff'); star(-4.7, -5.3, .35, '#ffe27a'); star(8.7, 4.4, .55, '#ff9fb4'); star(3.8, 5.7, .32, '#b5f0a0');
  rough('#ff8f9f', .07, Array.from({ length: 22 }, (_, i) => { const a = i / 22 * 6.28; return [4.9 + .045 * 16 * Math.sin(a) ** 3, 4.3 - .045 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; }), true);
  rough('#b5f0a0', .08, Array.from({ length: 30 }, (_, i) => [-11.2 + i * .1, -5.4 + Math.sin(i * .6) * .32]));
  return tex(c, false);
}
/** Ziegel (kachelbar, 4 x 2 m) oder die lange Mauer mit Graffiti (39 x 3 m) */
export function bricks(mural: boolean) {
  const K = mural ? 78 : 128, w = mural ? 39 : 4, h = mural ? 3 : 2, [c, g] = canvas(w * K, h * K), bw = .5, bh = .1667 * (mural ? 1 : 1); g.scale(K, K); g.fillStyle = '#b98f74'; g.fillRect(0, 0, w, h);
  const cols = ['#b5583c', '#c4674a', '#a84f38', '#cb7a55', '#b9634b', '#9c4a3a'];
  for (let r = 0; r < Math.round(h / bh); r++) for (let i = -1; i < w / bw; i++) { const x = i * bw + (r % 2) * bw / 2; g.fillStyle = cols[(rnd() * 6) | 0]; g.fillRect(x + .012, r * bh + .012, bw - .024, bh - .024); if (x + bw > w) g.fillRect(x - w + .012, r * bh + .012, bw - .024, bh - .024); if (rnd() > .6) { g.fillStyle = `rgba(255,220,170,${rnd() * .22})`; g.fillRect(x + .03, r * bh + .02, bw * rr(.3, .8), .05); } }
  if (mural) {
    for (let k = 0; k < 13; k++) { g.fillStyle = ['#e5cfa6', '#dcc096', '#e9d7b4'][k % 3]; g.globalAlpha = .92; const x = rr(0, 39), y = rr(.2, 2.6); g.beginPath(); for (let a = 0; a < 6.3; a += .45) g.lineTo(x + Math.cos(a) * rr(.5, 1.2), y + Math.sin(a) * rr(.2, .55)); g.fill(); } g.globalAlpha = 1;
    // Mitte: Schriftzug auf Farbwolke
    const cloud = (x: number, y: number, s: number, col: string) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28; g.moveTo(x, y); g.arc(x + Math.cos(a) * s * 2.6, y + Math.sin(a) * s * .62, s * .62, 0, 7); } g.fill(); g.fillRect(x - s * 2.6, y - s * .7, s * 5.2, s * 1.4); };
    cloud(19.5, 1.55, 1.5, '#25364b'); cloud(19.5, 1.55, 1.36, '#2fb3a6'); const word = (t: string, x: number, y: number, s: number, a: string, b: string, rot = -.03) => { g.save(); g.translate(x, y); g.rotate(rot); g.font = `${s}px Bangers, Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#1d2b3c'; g.lineWidth = s * .2; g.strokeText(t, s * .05, s * .07); g.strokeStyle = '#fff6dd'; g.lineWidth = s * .09; g.strokeText(t, 0, 0); const q = g.createLinearGradient(0, -s * .5, 0, s * .5); q.addColorStop(.2, a); q.addColorStop(.85, b); g.fillStyle = q; g.fillText(t, 0, 0); g.restore(); };
    word('HINTERHOF', 19.5, 1.55, 1.75, '#ffe35a', '#f2662f'); word('KICK!', 8.3, 1.7, 1.25, '#ff9fc0', '#d93a72', -.1); word('KIDS', 30.3, 1.65, 1.35, '#a7f0ff', '#3c7fe0', .06);
    const dot = (x: number, y: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }; dot(13, 1.6, .74, '#1d2b3c'); dot(13, 1.6, .66, '#fff6dd'); dot(13, 1.6, .22, '#1d2b3c'); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 - 1.57; dot(13 + Math.cos(a) * .55, 1.6 + Math.sin(a) * .55, .14, '#1d2b3c'); }
    dot(25.8, 1.6, .76, '#1d2b3c'); dot(25.8, 1.6, .68, '#ffcf3a'); dot(25.55, 1.42, .1, '#1d2b3c'); dot(26.05, 1.42, .1, '#1d2b3c'); g.strokeStyle = '#1d2b3c'; g.lineWidth = .1; g.beginPath(); g.arc(25.8, 1.62, .38, .3, 2.84); g.stroke();
    for (let i = 0; i < 26; i++) { const x = rr(5, 34); dot(x, rr(.3, 2.7), rr(.03, .09), ['#ffe35a', '#ff9fc0', '#a7f0ff', '#fff6dd'][i % 4]); }
  }
  return tex(c, !mural);
}
