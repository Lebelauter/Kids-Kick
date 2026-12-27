// Geräusche sind echte Aufnahmen (klang.ts), die Musik entsteht im Browser (Web Audio).
import { abspielen, schleife, bereit, anzahl } from './klang';
type Ctx = BaseAudioContext;
class Mix {
  out: GainNode; music: GainNode; amb: GainNode; fxg: GainNode; noise: AudioBuffer; seiten: AudioNode[]; ziel: AudioNode; hall: GainNode; private plucks = new Map<number, AudioBuffer>();
  constructor(public ac: Ctx) {
    const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.release.value = .2; this.out = ac.createGain(); this.out.gain.value = .9; this.out.connect(c).connect(ac.destination);
    const g = (v: number) => { const n = ac.createGain(); n.gain.value = v; n.connect(this.out); return n; }; this.music = g(0); this.amb = g(.5); this.fxg = ac.createGain(); const z = ac.createDynamicsCompressor(); z.threshold.value = -7; z.knee.value = 4; z.ratio.value = 14; z.attack.value = .002; z.release.value = .09; const zu = ac.createGain(); zu.gain.value = .8; this.fxg.connect(z).connect(zu).connect(ac.destination); // eigener Weg: der Musik-Kompressor würde Schüsse platt drücken
    this.seiten = [-.7, -.35, 0, .35, .7].map(v => { const n = ac.createStereoPanner(); n.pan.value = v; n.connect(this.fxg); return n; }); this.ziel = this.seiten[2]; // Geräusche kommen von dort, wo sie auf dem Platz entstehen
    this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const L = Math.round(ac.sampleRate * .7), h = ac.createBuffer(2, L, ac.sampleRate), k = ac.createConvolver(), lp = ac.createBiquadFilter(); for (const c of [0, 1]) { const q = h.getChannelData(c); for (let i = 0; i < L; i++) { const t = i / ac.sampleRate; q[i] = t < .012 ? 0 : (Math.random() * 2 - 1) * Math.exp(-t * 9); } } // Nachhall: im Park kaum, zwischen den Hinterhofmauern deutlich
    k.buffer = h; lp.type = 'lowpass'; lp.frequency.value = 3200; this.hall = ac.createGain(); this.hall.gain.value = .1; this.fxg.connect(this.hall).connect(lp).connect(k).connect(z);
  }
  burst(f: number, q: number, len: number, vol: number, type: BiquadFilterType = 'bandpass', attack = .003, t = this.ac.currentTime, to: AudioNode = this.ziel) { const s = this.ac.createBufferSource(), b = this.ac.createBiquadFilter(), g = this.ac.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(b).connect(g).connect(to); s.start(t, Math.random() * .5); s.stop(t + len + .02); }
  tone(f0: number, f1: number, len: number, vol: number, type: OscillatorType = 'sine', delay = 0, to: AudioNode = this.ziel, base = this.ac.currentTime) { const o = this.ac.createOscillator(), g = this.ac.createGain(), t = base + delay; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len + .02); }
  /** Kinderstimme: Sägezahn durch zwei Vokalfilter */
  /** gezupfte Saite (Karplus-Strong), klingt nach Ukulele */
  pluck(m: number, t: number, vol: number, bright = .5) {
    let b = this.plucks.get(m); if (!b) { const sr = this.ac.sampleRate, n = Math.round(sr * 1.1), f = 440 * 2 ** ((m - 69) / 12), N = Math.round(sr / f); b = this.ac.createBuffer(1, n, sr); const d = b.getChannelData(0); let p = 0; for (let i = 0; i < N; i++) { p = p * .45 + (Math.random() * 2 - 1) * .55; d[i] = p; } const loss = m < 55 ? .4975 : .4955; for (let i = N; i < n; i++) d[i] = (d[i - N] + (i > N ? d[i - N - 1] : 0)) * loss; for (let i = 0; i < 400; i++) d[n - 1 - i] *= i / 400; this.plucks.set(m, b); }
    const s = this.ac.createBufferSource(), g = this.ac.createGain(), q = this.ac.createBiquadFilter(); s.buffer = b; q.type = 'lowpass'; q.frequency.value = 1500 + bright * 4000; g.gain.value = vol; s.connect(q).connect(g).connect(this.music); s.start(t);
  }
  whistle(m: number, t: number, len: number, vol: number) { const ac = this.ac, o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain(), f = 440 * 2 ** ((m - 69) / 12); o.frequency.setValueAtTime(f * .97, t); o.frequency.linearRampToValueAtTime(f, t + .05); l.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .012, t + len); l.connect(lg).connect(o.frequency); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .04); g.gain.setValueAtTime(vol, t + len * .7); g.gain.linearRampToValueAtTime(.0001, t + len); o.connect(g).connect(this.music); o.start(t); l.start(t); o.stop(t + len + .02); l.stop(t + len + .02); }
  /** ein Takt der Schleife (16 Takte, C-Dur) */
  bar(n: number, t: number, beat: number) {
    const C = [60, 64, 67, 72], Am = [57, 64, 69, 72], F = [57, 60, 65, 72], G = [59, 62, 67, 74], Dm = [57, 62, 65, 74], Em = [59, 64, 67, 71]; const prog = [C, Am, F, G, C, Em, F, G, F, G, Em, Am, Dm, G, C, G], root = [48, 45, 41, 43, 48, 40, 41, 43, 41, 43, 40, 45, 38, 43, 48, 43], c = prog[n % 16], r = root[n % 16];
    const strum = [[0, 1, .5], [1, .7, 1], [1.5, .5, 0], [2.5, .8, 0], [3, .7, 1], [3.5, .5, 0]]; for (const [b, v, down] of strum) (down ? [0, 1, 2, 3] : [3, 2, 1]).forEach((i, k) => this.pluck(c[i], t + b * beat + k * .013 + Math.random() * .004, .19 * v, v * .6));
    this.pluck(r, t, .5, .1); this.pluck(r + 7, t + 2 * beat, .36, .1); if (n % 4 === 3) this.pluck(r + 2, t + 3.5 * beat, .3, .1);
    for (let i = 0; i < 8; i++) this.burst(7500, 1.2, .05, i % 2 ? .035 : .018, 'highpass', .008, t + i * beat / 2, this.music); for (const b of [1, 3]) this.burst(1700, 1.6, .09, .12, 'bandpass', .002, t + b * beat, this.music);
    const M: number[][][] = [[[0, 79, 1], [1, 76, .5], [1.5, 79, 1], [2.5, 81, .5], [3, 79, 1]], [[0, 76, 1.5], [2, 72, 1], [3, 74, .5], [3.5, 76, .5]], [[0, 77, 1], [1, 76, .5], [1.5, 77, 1], [2.5, 81, 1.3]], [[0, 79, 2.4], [3, 74, .8]], [[0, 76, 1], [1, 79, .5], [1.5, 84, 1.4], [3, 83, .9]], [[0, 79, 1.4], [1.5, 76, 1], [3, 74, .9]], [[0, 72, 1], [1, 74, .5], [1.5, 76, 1], [2.5, 77, 1.2]], [[0, 74, 3]]];
    if (n % 16 >= 0 && n % 16 < 8 && Math.floor(n / 16) % 2 === 0 || n % 32 >= 24) for (const [b, m, l] of M[n % 8]) this.whistle(m, t + b * beat, l * beat, .075);
  }
  streu() { return this.seiten[Math.random() * 5 | 0]; }
  /** Aufnahme abspielen: Name, Lautstärke, Tempo/Höhe, Verzögerung, Richtung, feste Variante, Länge */
  auf(n: string, vol: number, rate = 1, ab = 0, to: AudioNode = this.ziel, nr = -1, len = 0) { return abspielen(this.ac, to, n, vol, rate, this.ac.currentTime + ab, nr, len); }
  /** Einzelne Zuschauer klatschen: jeder mit eigenen Händen, eigenem Takt und Platz am Rand; hinten heraus langsamer und leiser */
  klatschen(leute: number, dauer: number, laut: number, ab = 0) {
    for (let i = 0; i < leute; i++) { const to = this.streu(), nr = Math.random() * 10 | 0, hoch = zuf(.1), takt = .2 + Math.random() * .09, ende = dauer * (.6 + Math.random() * .4), v = laut * (.45 + Math.random() * .55); let t = Math.random() * .35;
      while (t < ende) { const u = t / ende; this.auf('hand', v * (1 - u * u * .7) * (.7 + Math.random() * .3), hoch * zuf(.03), ab + t, to, Math.random() < .75 ? nr : nr + 1); t += takt * (1 + u * .35) * zuf(.08); } }
  }
}
/** Kulisse je Platz: Schleife, laut am Tag, laut in der Nacht, Hall */
const KULISSE: [string, number, number, number][] = [['park', .34, 0, .1], ['hof', .3, .16, .42], ['meer', .34, .26, .08], ['winter', .3, .26, .16], ['stadion', .34, .34, .3]];
let mix: Mix | null = null, live: AudioContext | null = null, next = 0, bar = 0, nextAmb = 0; export let tonAn = true, musicOn = true; let nextRuf = 0, ort = 0; let calm = 1, night = 0, rain = 0, grund: Record<string, ReturnType<typeof schleife>> = {}; const BEAT = 60 / 104;
export const klingt = () => live?.state === 'running';
export function unlock() { try { if (!live) { live = new AudioContext(); mix = new Mix(live); next = live.currentTime + .15; for (const n of [...KULISSE.map(k => k[0] as string), 'nacht', 'regen']) grund[n] = schleife(live, mix.amb, n); setInterval(pump, 90); level(); } if (live.state !== 'running' && live.state !== 'closed' && !document.hidden) live.resume().catch(() => {}); } catch {} }
export const sleep = (s: boolean) => { if (live) (s ? live.suspend() : live.resume()).catch(() => {}); };
export const setRain = (on: boolean) => { rain = +on; level(); };
function level() { if (!mix || !live) return; const t = live.currentTime; const nass = rain ? .45 : 1; KULISSE.forEach(([n, tag, nachts], i) => grund[n]?.laut(i === ort ? (night ? nachts : tag) * nass : 0)); grund.nacht?.laut(night && ort < 3 ? .2 * nass : 0); grund.regen?.laut(rain * .75); mix.fxg.gain.setTargetAtTime(+tonAn, t, .03); mix.amb.gain.setTargetAtTime(tonAn ? .5 : 0, t, .05); mix.hall.gain.setTargetAtTime(KULISSE[ort][3], t, .1); mix.music.gain.setTargetAtTime(musicOn ? calm ? .85 : .42 : 0, t, .4); }
function pump() { if (!mix || !live || live.state !== 'running') return; const t = live.currentTime; if (next < t - .5) next = t + .1; while (next < t + .4) { if (musicOn) mix.bar(bar, next, BEAT); bar++; next += BEAT * 4; } if (!tonAn) return;
  if (!calm && t > nextRuf) { if (nextRuf) mix.auf(Math.random() < .7 ? 'ruf' : 'lachen', .1 + Math.random() * .1, zuf(.07), .02, mix.streu()); nextRuf = t + 7 + Math.random() * 13; } // Kinder, die irgendwo am Rand spielen
  if (t > nextAmb) { if (!night && !rain) mix.auf('vogel', .05 + Math.random() * .12, zuf(.12), .02, mix.streu()); nextAmb = t + 1.5 + Math.random() * 5; } }
export const setTon = (an: boolean) => { tonAn = an; level(); }, setKulisse = (i: number) => { ort = i; level(); }, /** Richtung der nächsten Geräusche, -1 links bis 1 rechts */ von = (x: number) => { if (mix) mix.ziel = mix.seiten[Math.round(Math.max(-1, Math.min(1, x || 0)) * 2) + 2]; }, setMusic = (m: boolean) => { musicOn = m; level(); }, setMood = (inMenu: boolean, isNight: boolean) => { if (+inMenu !== calm || +isNight !== night) { calm = +inMenu; night = +isNight; level(); } };
const S = (f: (m: Mix) => void) => { if (mix && live && tonAn && live.state === 'running') f(mix); };
const zuf = (a: number) => 1 + (Math.random() - .5) * 2 * a; let klatschBis = 0;
export const sfx = {
  splash: (v: number) => S(m => { const k = Math.min(1, v / 9); m.burst(1500 + Math.random() * 500, .7, .2 + k * .2, .07 + k * .2, 'bandpass', .012); m.burst(420, .9, .12, .06 + k * .18, 'lowpass', .004); m.tone(420, 900, .06, .03 + k * .04, 'sine', .05); }),
  touch: () => S(m => m.auf('ballan', .16 + Math.random() * .07, zuf(.09))),
  pass: (w: number) => S(m => m.auf('pass', .42 + w * .3, zuf(.05) * (1.04 - w * .08))),
  /** Schuss: je fester, desto lauter und tiefer; harte Bälle zischen hinterher */
  kick: (p: number) => S(m => { m.auf('schuss', .72 + p * .28, zuf(.04) * (1.06 - p * .12)); if (p > .3) m.auf('wusch', .08 + p * .16, zuf(.08) * .8, .05); }),
  kopf: () => S(m => m.auf('prall', .6, zuf(.05) * 1.1)),
  schritt: (v: number, boden: string) => S(m => m.auf(boden, (boden === 'pflaster' ? .05 : boden === 'schnee' ? .06 : .045) + v * .07, zuf(.1))),
  klatschen: (n: number, d: number, v = .3) => S(m => { const t = m.ac.currentTime; if (t < klatschBis) return; klatschBis = t + d * .6; m.klatschen(n, d, v, .25); }),
  bounce: (v: number) => S(m => m.auf('prall', Math.min(.5, .05 + v * .055), zuf(.05))), wall: (v: number) => S(m => m.auf('mauer', Math.min(.7, .08 + v * .045), zuf(.06))),
  post: () => S(m => m.auf('alu', .75, zuf(.03))), net: () => S(m => { m.auf('netz', .5, zuf(.06)); m.auf('pass', .16, .8); }),
  /** Tor: die Kinder schreien los, dann klatschen und jubeln die paar Leute am Rand */
  goal: (mine: boolean) => S(m => { m.auf('kinder', mine ? .5 : .3, zuf(.04), .1, m.seiten[2], 0); if (mine) m.auf('kinder', .3, 1.07 * zuf(.03), .75, m.streu(), 1); m.auf('beifall', mine ? .34 : .2, zuf(.05), .4, m.seiten[2]); m.klatschen(mine ? 4 : 2, mine ? 3.6 : 2, .28, .5); klatschBis = m.ac.currentTime + 2.5; if (mine && Math.random() < .5) m.auf('fingerpfiff', .11, zuf(.06), 1.2, m.streu()); }),
  ooh: () => S(m => { m.auf('ruf', .3, .92 * zuf(.05), .12, m.streu()); m.auf('ruf', .2, 1.05 * zuf(.05), .3, m.streu()); }),
  tackle: () => S(m => m.auf('rempler', .5, zuf(.08))), slide: () => S(m => m.auf('graetsche', .42, zuf(.08))),
  save: () => S(m => { m.auf('fangen', .8, zuf(.05)); m.auf('ruf', .24, zuf(.06), .2, m.streu()); }),
  /** auf den Fingern gepfiffen: n Pfiffe, der letzte lang */
  whistle: (n = 1) => S(m => { for (let i = 0; i < n; i++) m.auf('pfiff', .3, 1.12, i * .3, m.seiten[2], i === n - 1 ? 0 : 1); }),
  trick: () => S(m => { m.auf('ballan', .45, zuf(.08)); m.auf('wusch', .2, 1.15 * zuf(.08), .03); }), fanfare: () => S(m => { const t = m.ac.currentTime; ([[67, 0, .16], [67, .18, .1], [67, .3, .1], [72, .42, .42], [76, .86, .2], [72, 1.08, .2], [76, 1.3, .2], [79, 1.52, 1.1]] as const).forEach(([n, d, l]) => { for (const [k, v] of [[0, .09], [-5, .05], [-12, .06]]) { const f = 440 * 2 ** ((n + k - 69) / 12); m.tone(f, f, l + .12, v, 'sawtooth', d); m.tone(f * 1.004, f, l + .12, v * .7, 'triangle', d); } }); for (let i = 0; i < 3; i++) m.burst(180, .8, .3, .3, 'lowpass', .004, t + [.42, 1.52, 1.9][i]); }), click: () => S(m => { m.burst(2600, 2, .03, .3); m.tone(420, 300, .04, .1, 'square'); }), dash: () => S(m => m.auf('sprint', .22, zuf(.08))), wings: () => S(m => { for (let i = 0; i < 7; i++) m.burst(900 + i * 60, 1, .06, .1, 'bandpass', .01, m.ac.currentTime + i * .07); }),
  zug: () => S(m => { for (let i = 0; i < 9; i++) m.burst(150 + i % 2 * 40, .7, .5, .05 * Math.sin((i + 1) / 10 * Math.PI), 'lowpass', .12, m.ac.currentTime + i * .42); }), meow: () => S(m => m.auf('katze', .2, zuf(.05))), bark: () => S(m => { const k = zuf(.06); m.auf('hund', .4, k); m.auf('hund', .34, k * 1.03, .32); }), bell: () => S(m => m.auf('klingel', .16)),
};
/** Messung für den Test: rendert Musik und alle Geräusche offline; Spitze, Lautheit und Dauer */
export async function measure(sec = 20) {
  await bereit;
  const run = async (n: number, f: (m: Mix) => void) => { const c = new OfflineAudioContext(2, 44100 * n, 44100), m = new Mix(c); void c.suspend(.5).then(() => { f(m); void c.resume(); }); const b = await c.startRendering(), d = b.getChannelData(0).subarray(22050), e = b.getChannelData(1).subarray(22050); // Vorlauf, bis der Kompressor eingeschwungen ist
    let p = 0, s = 0, bad = 0, end = 0; d.forEach((v, i) => { const w = Math.max(Math.abs(v), Math.abs(e[i])); if (!Number.isFinite(w)) bad++; if (w > .004) end = i; p = Math.max(p, w); s += v * v; }); return { spitze: +p.toFixed(3), rms: +Math.sqrt(s / Math.max(1, end)).toFixed(3), dauer: +(end / 44100).toFixed(2), bad, daten: d }; };
  const alt = [mix, live, tonAn] as const, F: Record<string, () => void> = { pass: () => sfx.pass(.6), schuss: () => sfx.kick(.9), kopf: sfx.kopf, beruehrung: sfx.touch, wiese: () => sfx.schritt(.8, 'wiese'), pflaster: () => sfx.schritt(.8, 'pflaster'), sand: () => sfx.schritt(.8, 'sand'), schnee: () => sfx.schritt(.8, 'schnee'), klatschen: () => sfx.klatschen(3, 2), tor: () => sfx.goal(true), ooh: sfx.ooh, parade: sfx.save, netz: sfx.net, alu: sfx.post, pfiff: () => sfx.whistle(3), graetsche: sfx.slide, zweikampf: sfx.tackle, sprint: sfx.dash, trick: sfx.trick, hund: sfx.bark, katze: sfx.meow, klingel: sfx.bell, mauer: () => sfx.wall(9), aufprall: () => sfx.bounce(6), platsch: () => sfx.splash(8) }, out: Record<string, any> = {};
  for (const [n, f] of Object.entries(F)) out[n] = await run(5, m => { mix = m; live = { state: 'running' } as any; tonAn = true; klatschBis = 0; try { f(); } finally { [mix, live, tonAn] = alt; klatschBis = 0; } });
  out.ruf = await run(2, m => m.auf('ruf', .15)); out.clips = anzahl(); out.musik = await run(sec, m => { m.music.gain.value = .85; for (let i = 0; i * BEAT * 4 < sec; i++) m.bar(i, .5 + i * BEAT * 4, BEAT); }); return out;
}
