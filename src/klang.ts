/// <reference types="vite/client" />
// Echte Aufnahmen (klang/*.mp3, Herkunft in klang/QUELLEN.md). »pass-1.mp3«, »pass-2.mp3« … sind Varianten von »pass«, »loop-…« läuft endlos.
const DATEI = import.meta.glob('../klang/*.mp3', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;
type Clip = { b: AudioBuffer; ab: number };
const clips: Record<string, Clip[]> = {}, zuletzt: Record<string, number> = {}, loops: Record<string, Promise<AudioBuffer>> = {}, name = (p: string) => p.replace(/^.*\/|\.mp3$/g, '');
const lies = (url: string) => { const s = atob(url.slice(url.indexOf(',') + 1)), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new OfflineAudioContext(2, 1, 44100).decodeAudioData(a.buffer); };
/** alle kurzen Aufnahmen entpacken; geht schon vor dem ersten Tippen, damit der erste Pass klingt */
export const bereit = (async () => {
  for (const [p, url] of Object.entries(DATEI)) { const n = name(p); if (n.startsWith('loop-')) continue;
    try { const b = await lies(url), d = b.getChannelData(0); let top = 0, i = 0; for (const v of d) top = Math.max(top, Math.abs(v)); while (i < d.length && Math.abs(d[i]) < top * .03) i++; // MP3 beginnt mit etwas Stille: überspringen, sonst käme der Ton zu spät
      (clips[n.replace(/-\d+$/, '')] ??= []).push({ b, ab: Math.max(0, i / b.sampleRate - .002) }); } catch { /* dann eben der berechnete Klang */ } }
})();
export const hat = (n: string) => !!clips[n], anzahl = () => Object.fromEntries(Object.entries(clips).map(([k, v]) => [k, v.length]));
export function abspielen(ac: BaseAudioContext, to: AudioNode, n: string, vol: number, rate = 1, t = ac.currentTime, nr = -1, len = 0) {
  const C = clips[n]; if (!C) return false; let i = nr >= 0 ? nr % C.length : Math.random() * C.length | 0; if (nr < 0 && C.length > 1 && i === zuletzt[n]) i = (i + 1) % C.length; zuletzt[n] = i; // nie zweimal dieselbe hintereinander
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = C[i].b; s.playbackRate.value = rate; g.gain.value = vol; if (len) { g.gain.setValueAtTime(vol, t + len * .6); g.gain.linearRampToValueAtTime(0, t + len); } s.connect(g).connect(to); s.start(t, C[i].ab); if (len) s.stop(t + len + .02); return true;
}
/** Endlosschleife; die Datei ist periodisch geschnitten, mit 0,2 s Überhang vorn und hinten */
export function schleife(ac: BaseAudioContext, to: AudioNode, n: string) {
  const g = ac.createGain(); g.gain.value = 0; g.connect(to); const url = DATEI[`../klang/loop-${n}.mp3`]; let s: AudioBufferSourceNode | null = null, soll = 0;
  return { da: !!url, laut(v: number) { if (v === soll) return; soll = v; g.gain.setTargetAtTime(v, ac.currentTime, .7); if (v && !s && url) { s = ac.createBufferSource(); const q = s; void (loops[n] ??= lies(url)).then(b => { q.buffer = b; q.loop = true; q.loopStart = .1; q.loopEnd = .1 + LAENGE; q.connect(g); q.start(0, .1 + Math.random() * LAENGE * .8); }).catch(() => {}); } } };
}
export const LAENGE = 20;
