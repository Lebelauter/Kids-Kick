// Eigenes Team: Namen, Aussehen und Trikots. Rechnet und speichert nur, zeichnet nichts.
import type { Look } from './kid';
import type { Team } from './cup';

type Pair = readonly [string, string];
export const FARBEN: readonly Pair[] = [['Türkis', '#1f9c93'], ['Blau', '#2f6fd0'], ['Hellblau', '#6cb8ea'], ['Grün', '#4f9e3a'], ['Gelb', '#e9b93c'], ['Orange', '#f07a2c'], ['Rot', '#d9382f'], ['Weinrot', '#8c2f45'], ['Pink', '#e8558f'], ['Lila', '#8455cc'], ['Creme', '#f6efd8'], ['Nachtblau', '#25364b']];
export const HAUT: readonly Pair[] = [['Ganz hell', '#f7d3b4'], ['Hell', '#f0c19a'], ['Pfirsich', '#e8b48c'], ['Sonne', '#d9976b'], ['Karamell', '#b87850'], ['Braun', '#8a5436'], ['Dunkelbraun', '#5f3a27']];
export const HAAR: readonly Pair[] = [['Schwarz', '#221a1e'], ['Dunkelbraun', '#2f2024'], ['Braun', '#6b4028'], ['Rotbraun', '#a8492a'], ['Honig', '#c9893f'], ['Blond', '#e6bd62'], ['Türkis', '#35b5a8'], ['Pink', '#e8669c'], ['Blau', '#4a6fd0']];
export const SCHUHE: readonly Pair[] = [['Dunkelblau', '#25364b'], ['Creme', '#f6efd8'], ['Gelb', '#ffc931'], ['Orange', '#ec6a3a'], ['Grün', '#7cc243'], ['Pink', '#ef5c97'], ['Blau', '#3f86e0']];
export const FRISUR: readonly (readonly [string, Look['style']])[] = [['Strubbel', 'wild'], ['Zopf', 'zopf'], ['Afro', 'afro'], ['Bob', 'bob'], ['Kurz', 'kurz'], ['Lang', 'lang'], ['Zwei Zöpfe', 'zoepfe'], ['Kappe', 'kappe']];
export const EXTRA = ['Nichts', 'Brille', 'Stirnband', 'Sprossen'], MUSTER = ['Einfarbig', 'Streifen', 'Ringel', 'Halb', 'Brustring'];

export interface Kind { name: string; nr: number; haut: number; haar: number; frisur: number; schuhe: number; extra: number }
export interface Mein { name: string; trikot: number; zweit: number; hose: number; tor: number; muster: number; kinder: Kind[] }
const kind = (name: string, nr: number, haut: number, haar: number, frisur: number, schuhe: number): Kind => ({ name, nr, haut, haar, frisur, schuhe, extra: 0 });
export const standard = (): Mein => ({ name: 'Türkis', trikot: 0, zweit: 10, hose: 11, tor: 4, muster: 0, kinder: [kind('Kim', 1, 2, 4, 3, 0), kind('Toni', 8, 5, 0, 2, 1), kind('Robin', 10, 1, 3, 1, 2), kind('Luca', 7, 3, 1, 0, 3)] });

/** Zahl der Möglichkeiten je Feld */
export const MAX: Record<string, number> = { trikot: FARBEN.length, zweit: FARBEN.length, hose: FARBEN.length, tor: FARBEN.length, muster: MUSTER.length, haut: HAUT.length, haar: HAAR.length, frisur: FRISUR.length, schuhe: SCHUHE.length, extra: EXTRA.length };
export const sauber = (s: unknown, d: string) => typeof s === 'string' ? Array.from(s.replace(/[\p{C}\s]+/gu, ' ').trim()).slice(0, 12).join('').trim() || d : d;
/** Gespeichertes prüfen: Unbrauchbares wird einzeln durch den Standard ersetzt */
export function lesen(text: string | null): Mein {
  const d = standard(); let s: any; try { s = JSON.parse(text ?? 'null'); } catch {} if (!s || typeof s !== 'object') return d;
  const zahl = (o: any, q: any) => { for (const k in o) if (k in MAX && Number.isInteger(q[k]) && q[k] >= 0 && q[k] < MAX[k]) o[k] = q[k]; };
  d.name = sauber(s.name, d.name); zahl(d, s);
  if (Array.isArray(s.kinder)) d.kinder.forEach((k, i) => { const q = s.kinder[i]; if (!q || typeof q !== 'object') return; k.name = sauber(q.name, k.name); if (Number.isInteger(q.nr) && q.nr >= 1 && q.nr <= 99) k.nr = q.nr; zahl(k, q); }); return d;
}

// ---------- Farben vergleichen (OKLab), damit sich Teams und Torwarte immer unterscheiden
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), hx = (c: number[]) => '#' + c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
const lin = (v: number) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const lab = (h: string) => { const [r, g, b] = rgb(h).map(lin), l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
export const abstand = (a: string, b: string) => { const p = lab(a), q = lab(b); return Math.hypot((p[0] - q[0]) * .8, p[1] - q[1], p[2] - q[2]); };
export const NAH = .13;
const frei = (wunsch: string, nicht: string[]) => [wunsch, ...[4, 5, 1, 8, 2, 9, 3, 10].map(i => FARBEN[i][1])].find(f => nicht.every(n => abstand(f, n) >= NAH)) ?? wunsch;
const mal = (h: string, f: number) => hx(rgb(h).map(v => v * f));
const hell = (h: string) => { const [r, g, b] = rgb(h).map(lin); return .2126 * r + .7152 * g + .0722 * b; };
/** So weit abdunkeln, dass weiße Schrift darauf lesbar ist */
export const schild = (h: string) => { let c = h; for (let i = 0; i < 30 && 1.05 / (hell(c) + .05) < 3.1; i++) c = mal(c, .96); return c; };
const nummer = (shirt: string, zweit: string) => abstand(shirt, zweit) >= NAH * 1.5 ? zweit : hell(shirt) > .35 ? '#25364b' : '#f6efd8';

export interface Kleidung { looks: Look[]; ich: string; ichPunkt: string; foe: string; foePunkt: string }
const NR = [1, 9, 4, 11];
/** Alle acht Kinder einkleiden. Bei ähnlichen Trikots spielt der Gegner in hellen Ausweichtrikots. */
export function einkleiden(me: Mein, t: Team, basis: Look[]): Kleidung {
  const f = (i: number) => FARBEN[i][1], sh = f(me.trikot), tr = f(me.zweit);
  const nah = abstand(sh, t.kit.shirt) < NAH, weiss = '#f4f0e6', kit = nah ? { ...t.kit, shirt: weiss, trim: t.kit.shirt, socks: weiss } : t.kit;
  const tor = frei(f(me.tor), [sh, kit.shirt]), torG = frei(t.gk.shirt, [sh, kit.shirt, tor]);
  const looks = me.kinder.map((k, i): Look => { const s = i ? sh : tor; return { shirt: s, trim: tr, shorts: i ? f(me.hose) : mal(sh, .81), socks: tr, skin: HAUT[k.haut][1], hair: HAAR[k.haar][1], style: FRISUR[k.frisur][1], shoes: SCHUHE[k.schuhe][1], muster: i ? me.muster : 0, nr: k.nr, nrFarbe: nummer(s, tr), extra: k.extra, zweit: s === sh ? tr : sh }; });
  for (let i = 0; i < 4; i++) { const s = i ? kit.shirt : torG; looks.push({ ...basis[4 + i], ...kit, ...(i ? {} : { shorts: t.gk.shorts }), shirt: s, nr: NR[i], nrFarbe: nummer(s, kit.trim) }); }
  const heller = (h: string) => hell(h) < .12 ? hx(rgb(h).map(v => v * .55 + .4)) : h;
  return { looks, ich: schild(sh), ichPunkt: me.trikot ? heller(sh) : '#35c4b5', foe: nah ? '#77838f' : t.farbe, foePunkt: nah ? weiss : t.name === 'Orange' ? '#ff7a54' : t.kit.shirt };
}
const ZN = ['Alex', 'Bo', 'Charlie', 'Eli', 'Finn', 'Jona', 'Juli', 'Kaya', 'Kim', 'Lenny', 'Lou', 'Luca', 'Maxi', 'Mika', 'Nika', 'Noa', 'Pepe', 'Robin', 'Sam', 'Sky', 'Toni', 'Yuki'];
const wurf = (n: number) => Math.random() * n | 0;
export function wuerfelTrikot(me: Mein) { me.trikot = wurf(MAX.trikot); do me.zweit = wurf(MAX.zweit); while (abstand(FARBEN[me.trikot][1], FARBEN[me.zweit][1]) < .2); me.hose = wurf(MAX.hose); do me.tor = wurf(MAX.tor); while (abstand(FARBEN[me.trikot][1], FARBEN[me.tor][1]) < NAH); me.muster = wurf(MAX.muster); }
export function wuerfelKind(me: Mein, i: number) { const k = me.kinder[i], frei = ZN.filter(n => !me.kinder.some(q => q.name === n)); k.name = frei[wurf(frei.length)]; do k.nr = 1 + wurf(20); while (me.kinder.some(q => q !== k && q.nr === k.nr)); for (const f of ['haut', 'haar', 'frisur', 'schuhe', 'extra'] as const) k[f] = wurf(MAX[f]); }
