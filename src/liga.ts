// Liga: zehn Teams, jedes mit eigenem Bolzplatz und eigenen Kindern, Hin- und Rückspiel, Tabelle. Rechnet nur, zeichnet nichts.
import type { Team } from './cup';
import type { Gesicht, Look } from './figur';
import { LIGA } from './paint';
export interface Gegner { name: string; nr: number; typ: number; gs: Partial<Gesicht>; haut: number; haar: number; stil: Look['style']; schuhe: number; extra: number; breit: number; werte: number[]; stark: number }
export interface Verein extends Team { eigene: Gegner[]; stark: string; schwach: string; text: string; /** Spielstärke für die Spiele, die niemand sieht: Angriff und Abwehr */ kraft: [number, number] }
/** Kind: Name, Nummer, Gesicht (Vorlage + Abweichung), Haut, Haarfarbe, Frisur, Schuhe, Extra, Körperbau, sechs Werte als Ziffern, besondere Stärke */
const k = (name: string, nr: number, typ: number, gs: Partial<Gesicht>, haut: number, haar: number, stil: Look['style'], schuhe: number, extra: number, breit: number, werte: string, stark: number): Gegner => ({ name, nr, typ, gs, haut, haar, stil, schuhe, extra, breit, werte: [...werte].map(Number), stark });
const GRUEN = '#3f8a4a', BLAU = '#3f7fc4', GRAU = '#6f8796', NUSS = '#6b4323', DUNKEL = '#2f1f1c', BERN = '#a8701f';
const T = (name: string, kurz: string, farbe: string, ort: number, lv: number, kraft: [number, number], stark: string, schwach: string, text: string, kit: Team['kit'], gk: Team['gk'], muster: number, eigene: Gegner[]): Verein => ({ name, kurz, runde: '', farbe, ort: LIGA + ort, regen: 0, mood: 1, lv, names: eigene.map(e => e.name), kinder: [0, 1, 2, 3], kit, gk, muster, eigene, stark, schwach, text, kraft });
const kit = (shirt: string, trim: string, shorts: string, socks: string) => ({ shirt, trim, shorts, socks }), gk = (shirt: string, shorts: string) => ({ shirt, shorts });
// Werte: Tempo, Schuss, Pass, Dribbling, Kopfball, Abwehr · Stärke: 0 Blitz, 1 Kanone, 2 Spielmacher, 3 Dribbelkünstler, 4 Kopfballriese, 5 Mauer
export const VEREINE: Verein[] = [
  T('Gartenzwerge', 'ZWERGE', '#c9437a', 8, 9, [-.42, -.42], 'Passspiel', 'Kopfball', 'Die Kleinsten der Liga. Sie spielen sich den Ball flink zu, aber in der Luft kommt keiner von ihnen an.', kit('#e8558f', '#fff6d8', '#4f7f3a', '#fff6d8'), gk('#7cc243', '#3d5a2c'), 0, [
    k('Radi', 1, 8, { iris: GRUEN, mund: 2, kopf: 1.06 }, 0, 10, 'pilz', 2, 3, .96, '223214', 5), k('Erbse', 5, 4, { iris: GRUEN, mund: 0, kopf: 1.14 }, 2, 2, 'dutt', 4, 0, .92, '425412', 2), k('Möhre', 7, 9, { iris: BLAU, mund: 0, spross: 1, wimper: false }, 0, 3, 'muetze', 3, 5, .94, '335412', 2), k('Kresse', 9, 7, { iris: NUSS, mund: 1 }, 5, 1, 'locken', 5, 1, .94, '335412', 2)]),
  T('Hofkicker', 'HOF', '#b8322a', 6, 10, [-.38, -.12], 'Abwehr', 'Tempo', 'Kräftig, ruhig und schwer zu überwinden. Zum Sprinten haben sie allerdings keine Lust.', kit('#c9392f', '#fff6d8', '#5a4636', '#fff6d8'), gk('#e9b93c', '#5a4636'), 1, [
    k('Hennes', 1, 5, { iris: BERN, mund: 1, braue: 1.3 }, 1, 5, 'stoppel', 0, 0, 1.18, '132135', 5), k('Rike', 4, 3, { iris: BLAU, mund: 2, kopf: 1 }, 1, 11, 'zoepfe', 7, 3, 1.12, '233245', 5), k('Bulle', 6, 0, { iris: DUNKEL, mund: 1, braue: 1.35, kopf: .98 }, 3, 1, 'kurz', 0, 4, 1.24, '142144', 5), k('Mieke', 10, 1, { iris: GRUEN, mund: 0, spross: .8 }, 0, 3, 'tief', 2, 0, 1.04, '343344', 1)]),
  T('Kanalkicker', 'KANAL', '#25507a', 7, 11, [-.1, -.32], 'Weitschüsse', 'Torwart', 'Sie ziehen von überall ab. Ihr Kind im Tor träumt dafür gern den Schiffen hinterher.', kit('#25364b', '#8fd3ff', '#8fd3ff', '#25364b'), gk('#f07a2c', '#25364b'), 2, [
    k('Fiete', 1, 2, { iris: BLAU, mund: 1, kopf: 1.04 }, 0, 11, 'pilz', 1, 0, .94, '222221', 2), k('Ayo', 8, 6, { iris: DUNKEL, mund: 0 }, 6, 0, 'iro', 2, 0, 1.02, '352323', 1), k('Smilla', 11, 7, { iris: BLAU, mund: 0, spross: .2 }, 0, 11, 'lang', 6, 0, .96, '343222', 1), k('Joris', 14, 5, { iris: GRAU, mund: 2 }, 1, 9, 'muetze', 3, 5, 1.04, '353222', 1)]),
  T('SG Wiesental', 'WIESEN', '#3f8a35', 1, 12, [-.04, -.04], 'Flanken und Kopfball', 'Dribbling', 'Groß gewachsen und stark in der Luft. Am Boden springt ihnen der Ball öfter mal weg.', kit('#4f9e3a', '#fff6d8', '#fff6d8', '#4f9e3a'), gk('#6cb8ea', '#25364b'), 4, [
    k('Korbi', 1, 0, { iris: NUSS, mund: 2, kopf: .98 }, 1, 2, 'kurz', 0, 0, 1.08, '232144', 4), k('Leni', 3, 3, { iris: BLAU, mund: 0, wimper: true, kopf: .98 }, 0, 5, 'zoepfe', 7, 0, 1, '333143', 4), k('Veit', 15, 8, { iris: BERN, mund: 1, kopf: .9 }, 3, 1, 'wellen', 1, 1, 1.02, '234233', 2), k('Gitti', 9, 1, { iris: GRUEN, mund: 0, spross: .6 }, 2, 10, 'zopf', 3, 2, 1.06, '342152', 4)]),
  T('Schulhof-Flitzer', 'FLITZER', '#c98f12', 5, 13, [.06, .02], 'Tempo', 'Abschluss', 'Kaum ist der Ball gewonnen, sind sie schon weg. Vor dem Tor werden sie aber hektisch.', kit('#f0bd35', '#d9382f', '#d9382f', '#f0bd35'), gk('#2f6fd0', '#25364b'), 3, [
    k('Memo', 1, 6, { iris: DUNKEL, mund: 0, braue: 1.3 }, 4, 0, 'stoppel', 3, 0, .98, '423224', 5), k('Zuzu', 2, 4, { iris: NUSS, mund: 2 }, 5, 0, 'dutt', 5, 2, .92, '523312', 0), k('Tarik', 7, 0, { iris: BERN, mund: 0 }, 3, 1, 'locken', 4, 0, .94, '514412', 0), k('Pina', 12, 9, { iris: GRUEN, mund: 0, spross: .4 }, 2, 6, 'bob', 8, 5, .92, '523413', 0)]),
  T('Garagen-Gang', 'GANG', '#d9641c', 4, 14, [.24, -.12], 'Schusskraft', 'Abwehr', 'Hier scheppert es. Sie schießen härter als alle anderen und vergessen dabei das Verteidigen.', kit('#f07a2c', '#25364b', '#25364b', '#f07a2c'), gk('#8455cc', '#33284a'), 4, [
    k('Schraube', 1, 5, { iris: GRAU, mund: 1, braue: 1.2 }, 1, 0, 'kappe', 1, 4, 1.08, '242234', 5), k('Nuri', 6, 8, { iris: DUNKEL, mund: 2, kopf: 1 }, 5, 0, 'iro', 2, 0, 1.06, '353331', 1), k('Kette', 10, 1, { iris: BLAU, mund: 2, spross: 0, wimper: true }, 0, 7, 'tief', 5, 0, .98, '454321', 1), k('Dado', 11, 2, { iris: NUSS, mund: 0 }, 3, 1, 'wild', 7, 2, 1.1, '453331', 1)]),
  T('SV Bahndamm', 'BAHN', '#2f62b8', 2, 15, [.3, .2], 'Ausdauer und Pressing', 'Fallen auf Tricks rein', 'Sie jagen den Ball vom Anpfiff bis zum Schluss. Mit einem guten Trick laufen sie ins Leere.', kit('#2f6fd0', '#ffd94f', '#25364b', '#ffd94f'), gk('#d9382f', '#25364b'), 1, [
    k('Kalle', 1, 0, { iris: BLAU, mund: 0, spross: .5 }, 0, 4, 'wild', 0, 5, 1.04, '333224', 5), k('Femi', 4, 6, { iris: DUNKEL, mund: 1 }, 6, 0, 'stoppel', 2, 2, 1, '432335', 0), k('Jara', 8, 7, { iris: NUSS, mund: 2, spross: 0 }, 4, 1, 'zopf', 3, 0, .98, '433334', 0), k('Ole', 13, 2, { iris: GRUEN, mund: 0 }, 0, 11, 'kappe', 7, 0, 1, '443324', 1)]),
  T('Waldrand-Wölfe', 'WÖLFE', '#2f6b45', 9, 16, [.1, .36], 'Torwart', 'Wenig Torgefahr', 'Ein Rudel, das zusammenhält. An Fuchs im Tor vorbeizukommen, ist die schwerste Aufgabe der Liga.', kit('#2f6b45', '#f3c24b', '#3a2f28', '#2f6b45'), gk('#e8e2cf', '#3a2f28'), 2, [
    k('Fuchs', 1, 9, { iris: BERN, mund: 2, spross: .8, wimper: false, kopf: 1 }, 0, 3, 'iro', 3, 0, 1.06, '323255', 5), k('Birk', 5, 5, { iris: GRUEN, mund: 1, braue: 1.25 }, 1, 9, 'muetze', 0, 0, 1.08, '334245', 5), k('Luchs', 9, 4, { iris: BERN, mund: 1, kopf: 1.02 }, 4, 0, 'tief', 4, 0, .98, '434434', 2), k('Enya', 17, 3, { iris: GRUEN, mund: 0, spross: .3 }, 0, 10, 'wellen', 1, 2, 1, '433434', 3)]),
  T('Blockhelden', 'BLOCK', '#7446c4', 3, 17, [.44, .26], 'Dribbling und Tricks', 'Kopfball', 'Übersteiger, Tunnel, Lupfer. Im Käfig groß geworden und der Favorit auf die Meisterschaft.', kit('#8257d6', '#ffe06a', '#25233a', '#ffe06a'), gk('#35b5a8', '#25233a'), 3, [
    k('Mo', 1, 8, { iris: DUNKEL, mund: 0, kopf: .98 }, 5, 0, 'afro', 2, 0, 1.02, '433424', 5), k('Sina', 7, 4, { iris: NUSS, mund: 2 }, 3, 0, 'dutt', 5, 0, .94, '534523', 3), k('Kito', 10, 6, { iris: BERN, mund: 0 }, 6, 6, 'iro', 8, 0, .98, '444522', 3), k('Dilara', 11, 1, { iris: DUNKEL, mund: 0, spross: 0 }, 2, 1, 'lang', 2, 2, .96, '544513', 3)]),
];
/** Durchschnitt des Teams je Wert, ohne Torwart (Abwehr mit) */
export const schnitt = (v: Verein) => [0, 1, 2, 3, 4, 5].map(i => { const a = v.eigene.filter((_, n) => n || i === 5).map(e => e.werte[i]); return a.reduce((x, y) => x + y, 0) / a.length; });

export interface Zeile { i: number; sp: number; s: number; u: number; n: number; t: number; g: number; p: number }
type Erg = [number, number];
const N = 10; export const TAGE = 18;
/** Kreisverfahren: 9 Spieltage, dann dieselben mit getauschtem Heimrecht. Team 0 bist du */
export function paarungen(tag: number, saison = 1): [number, number][] {
  const r = tag % 9, P = Array.from({ length: 9 }, (_, i) => 1 + (i * 4 + saison * 2) % 9), rad = P.map((_, i) => P[(i + r) % 9]), out: [number, number][] = [[0, rad[0]]]; for (let i = 1; i < 5; i++) out.push([rad[i], rad[9 - i]]);
  return out.map(([a, b], i) => (i ? (i + r) % 2 : (r + saison) % 2) !== (tag >= 9 ? 1 : 0) ? [b, a] : [a, b]);
}
const poisson = (l: number) => { let k = 0, p = Math.random(); const e = Math.exp(-l); while (p > e && k < 30) { k++; p *= Math.random(); } return k; };
export class Liga {
  on = false; saison = 1; tag = 0; erg: Erg[][] = []; /** Meister, Zweiter, Dritter */ titel = [0, 0, 0]; letzte: number | null = null;
  constructor() { this.laden(); }
  /** Stand aus dem Speicher holen, auch nach dem Abgleich mit einem anderen Gerät */
  laden() { this.saison = 1; this.tag = 0; this.erg = []; this.titel = [0, 0, 0]; this.letzte = null; try { const s = JSON.parse(localStorage.getItem('kk-ligastand') ?? 'null'), n = (v: any, m: number) => Number.isInteger(v) && v >= 0 && v <= m; if (!s || s.v !== 1) return; if (Array.isArray(s.titel)) this.titel = [0, 1, 2].map(i => n(s.titel[i], 999) ? s.titel[i] : 0); if (n(s.saison, 999) && s.saison) this.saison = s.saison;
    if (Array.isArray(s.erg) && s.erg.length <= TAGE && s.erg.every((t: any) => Array.isArray(t) && t.length === 5 && t.every((e: any) => Array.isArray(e) && e.length === 2 && e.every(v => n(v, 99))))) { this.erg = s.erg; this.tag = s.erg.length; } } catch {} }
  save() { try { localStorage.setItem('kk-ligastand', JSON.stringify({ v: 1, saison: this.saison, erg: this.erg, titel: this.titel })); } catch {} }
  get running() { return this.tag > 0; } get fertig() { return this.tag >= TAGE; }
  /** Mein nächstes Spiel */
  get spiel() { const [a, b] = paarungen(Math.min(this.tag, TAGE - 1), this.saison)[0]; return { heim: a === 0, gegner: a || b }; }
  /** Der Gegner, eingestellt auf Platz, Tageszeit und Wetter dieses Spieltags */
  team(): Verein { const { heim, gegner } = this.spiel, v = VEREINE[gegner - 1], w = Math.sin(this.tag * 37.7 + this.saison * 11.3) * 971, z = w - Math.floor(w); return { ...v, ort: heim ? LIGA : v.ort, mood: [0, 1, 1, 2, 1, 3, 2, 1, 0][(this.tag * 2 + this.saison) % 9], regen: +(z < .24), runde: heim ? 'Heimspiel' : 'Auswärtsspiel' }; }
  /** Mein Ergebnis eintragen (ich : Gegner), die anderen vier Spiele werden ausgerechnet */
  spielen(ich: number, er: number, lang = 1) { // lang: Spieldauer im Verhältnis zu 2 Minuten, bei langen Spielen fallen überall mehr Tore
    this.letzte = this.platz; this.erg.push(paarungen(this.tag, this.saison).map(([a, b]): Erg => { if (!a) return [ich, er]; if (!b) return [er, ich]; const A = VEREINE[a - 1].kraft, B = VEREINE[b - 1].kraft; return [poisson(2 * lang * Math.exp(A[0] - B[1] + .12)), poisson(2 * lang * Math.exp(B[0] - A[1] - .06))]; })); this.tag++;
    if (this.fertig && this.platz < 4) this.titel[this.platz - 1]++; this.save();
  }
  tabelle(): Zeile[] {
    const Z: Zeile[] = Array.from({ length: N }, (_, i) => ({ i, sp: 0, s: 0, u: 0, n: 0, t: 0, g: 0, p: 0 })); this.erg.forEach((E, tag) => paarungen(tag, this.saison).forEach(([a, b], k) => { for (const [q, x, y] of [[Z[a], E[k][0], E[k][1]], [Z[b], E[k][1], E[k][0]]] as [Zeile, number, number][]) { q.sp++; q.t += x; q.g += y; if (x > y) { q.s++; q.p += 3; } else if (x === y) { q.u++; q.p++; } else q.n++; } }));
    return Z.sort((a, b) => b.p - a.p || (b.t - b.g) - (a.t - a.g) || b.t - a.t || a.i - b.i);
  }
  get platz() { return this.tabelle().findIndex(z => !z.i) + 1; }
  neu() { if (this.fertig) this.saison++; this.tag = 0; this.erg = []; this.letzte = null; this.save(); }
}
