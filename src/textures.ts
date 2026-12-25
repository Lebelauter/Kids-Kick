// Alle "gemalten" Texturen entstehen beim Start per Canvas – keine Bilddateien nötig.
import * as THREE from 'three';

let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed & 0xfffffff) / 0x10000000; };
export const rr = (a: number, b: number) => a + rnd() * (b - a);

function canvas(w: number, h = w) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
}
function tex(c: HTMLCanvasElement, repeat = true) {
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
