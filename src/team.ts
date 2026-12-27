// Eigenes Team: Namen, Aussehen und Trikots. Rechnet und speichert nur, zeichnet nichts.
import { BUNT, type Gesicht, type Look } from './figur';
import type { Team } from './cup';
import type { Gegner } from './liga';
import { STARK, gueltig } from './koennen';

type Pair = readonly [string, string];
export const FARBEN: readonly Pair[] = [['Türkis', '#1f9c93'], ['Blau', '#2f6fd0'], ['Hellblau', '#6cb8ea'], ['Grün', '#4f9e3a'], ['Gelb', '#e9b93c'], ['Orange', '#f07a2c'], ['Rot', '#d9382f'], ['Weinrot', '#8c2f45'], ['Pink', '#e8558f'], ['Lila', '#8455cc'], ['Creme', '#f6efd8'], ['Nachtblau', '#25364b']];
export const HAUT: readonly Pair[] = [['Ganz hell', '#f7d3b4'], ['Hell', '#f0c19a'], ['Pfirsich', '#e8b48c'], ['Sonne', '#d9976b'], ['Karamell', '#b87850'], ['Braun', '#8a5436'], ['Dunkelbraun', '#5f3a27']];
export const HAAR: readonly Pair[] = [['Schwarz', '#221a1e'], ['Dunkelbraun', '#2f2024'], ['Braun', '#6b4028'], ['Rotbraun', '#a8492a'], ['Honig', '#c79450'], ['Blond', '#e6bd62'], ['Türkis', '#35b5a8'], ['Pink', '#e8669c'], ['Blau', '#4a6fd0'], ['Hellbraun', '#91602f'], ['Kupfer', '#9c431f'], ['Hellblond', '#e6c383']];
export const SCHUHE: readonly Pair[] = [['Dunkelblau', '#25364b'], ['Creme', '#f6efd8'], ['Gelb', '#ffc931'], ['Orange', '#ec6a3a'], ['Grün', '#7cc243'], ['Pink', '#ef5c97'], ['Blau', '#3f86e0'], ['Rot', '#d8402f'], ['Bunt', BUNT]];
export const FRISUR: readonly (readonly [string, Look['style']])[] = [['Strubbel', 'wild'], ['Zopf', 'zopf'], ['Afro', 'afro'], ['Bob', 'bob'], ['Kurz', 'kurz'], ['Lang', 'lang'], ['Zwei Zöpfe', 'zoepfe'], ['Kappe', 'kappe'], ['Locken', 'locken'], ['Wellen', 'wellen'], ['Tiefer Zopf', 'tief'], ['Dutt', 'dutt'], ['Irokese', 'iro'], ['Stoppeln', 'stoppel'], ['Pilzkopf', 'pilz'], ['Mütze', 'muetze']];
export const EXTRA = ['Nichts', 'Brille', 'Stirnband', 'Sprossen', 'Pflaster', 'Zahnlücke'], MUSTER = ['Einfarbig', 'Streifen', 'Ringel', 'Halb', 'Brustring'];

/** Die zehn Kinder: Gesicht (typ = Platz in der Liste) und wie sie von sich aus aussehen */
export const KINDER = ([['Brauner Strubbelkopf', 2, 2, 0, 0], ['Hoher Zopf', 2, 1, 1, 8], ['Blonde Locken', 1, 11, 8, 0], ['Schulterlange braune Haare', 2, 2, 5, 1], ['Zwei schwarze Zöpfe', 2, 0, 6, 0], ['Hellbrauner Strubbelkopf', 2, 9, 0, 8], ['Dunkle Wellen', 3, 1, 9, 0], ['Blonder Bob', 1, 4, 3, 7], ['Kurze schwarze Haare', 3, 0, 4, 0], ['Rote Haare und Sprossen', 1, 10, 10, 1]] as const).map(([text, haut, haar, frisur, schuhe]) => ({ text, haut, haar, frisur, schuhe }));
/** Was die zehn Kinder können: Tempo, Schuss, Pass, Dribbling, Kopfball, Abwehr und die besondere Stärke */
export const KANN: readonly (readonly [readonly number[], number])[] = [[[3, 4, 3, 4, 2, 2], 3], [[5, 3, 3, 3, 2, 2], 0], [[4, 5, 2, 3, 2, 2], 1], [[2, 2, 5, 3, 2, 4], 2], [[3, 2, 3, 2, 3, 5], 5], [[2, 3, 2, 2, 5, 4], 4], [[3, 3, 3, 5, 2, 2], 3], [[4, 2, 4, 3, 1, 4], 2], [[2, 3, 2, 2, 4, 5], 5], [[5, 2, 2, 4, 2, 3], 0]];
export const EIGEN = ['haut', 'haar', 'frisur', 'schuhe'] as const;
/** Kind austauschen: Name und Nummer bleiben, das Aussehen kommt vom neuen Kind */
export function wechseln(k: Kind, typ: number) { k.typ = typ; delete k.kid; for (const f of EIGEN) k[f] = KINDER[typ][f]; k.extra = 0; k.werte = [...KANN[typ][0]]; k.stark = KANN[typ][1]; }
const aussehen = (typ: number) => { const k = KINDER[typ]; return { typ, skin: HAUT[k.haut][1], hair: HAAR[k.haar][1], style: FRISUR[k.frisur][1], shoes: SCHUHE[k.schuhe][1] }; };

export interface Kind { typ: number; name: string; nr: number; haut: number; haar: number; frisur: number; schuhe: number; extra: number; werte: number[]; stark: number; /** Kind aus dem Liga-Kader (Platz in KADER) */ kid?: number }
export interface Mein { name: string; trikot: number; zweit: number; hose: number; tor: number; muster: number; kinder: Kind[] }
const kind = (name: string, nr: number, typ: number): Kind => { const k = { name, nr, extra: 0 } as Kind; wechseln(k, typ); return k; };
export const standard = (): Mein => ({ name: 'Türkis', trikot: 0, zweit: 10, hose: 11, tor: 4, muster: 0, kinder: [kind('Kim', 1, 8), kind('Toni', 8, 4), kind('Robin', 10, 0), kind('Luca', 7, 2)] });

/** Der Liga-Kader: 20 Kinder zum Aussuchen. Name, Nummer, Gesicht (Vorlage + Abweichung), Haut, Haar, Frisur, Schuhe, Extra, Körperbau, Werte, besondere Stärke. Jedes hat gleich viele Punkte */
type Profi = { name: string; nr: number; typ: number; gs: Partial<Gesicht>; breit: number; haut: number; haar: number; frisur: number; schuhe: number; extra: number; werte: number[]; stark: number };
const P = (name: string, nr: number, typ: number, gs: Partial<Gesicht>, haut: number, haar: number, frisur: number, schuhe: number, extra: number, breit: number, werte: string, stark: number): Profi => ({ name, nr, typ, gs, haut, haar, frisur, schuhe, extra, breit, werte: [...werte].map(Number), stark });
const GR = '#3f8a4a', BL = '#3f7fc4', NU = '#6b4323', DU = '#2f1f1c', BE = '#a8701f', GA = '#6f8796';
export const KADER: readonly Profi[] = [
  P('Emil', 1, 5, { iris: BL, mund: 0, braue: 1.2 }, 1, 5, 13, 0, 0, 1.14, '132345', 5), P('Mila', 12, 3, { iris: GR, mund: 0, spross: .5 }, 0, 10, 11, 5, 0, .98, '224325', 5), P('Samu', 22, 6, { iris: DU, mund: 2 }, 6, 0, 2, 2, 0, 1.04, '323235', 5), P('Greta', 33, 7, { iris: BL, mund: 1 }, 0, 11, 6, 7, 1, 1.02, '224235', 5),
  P('Bruno', 4, 0, { iris: BE, mund: 1, braue: 1.3 }, 3, 1, 4, 0, 4, 1.2, '142254', 4), P('Lotta', 3, 9, { iris: GR, mund: 0, spross: 1 }, 0, 3, 1, 3, 0, 1.02, '332253', 4), P('Milo', 6, 8, { iris: NU, mund: 0 }, 4, 1, 8, 4, 0, .98, '225324', 2), P('Aylin', 8, 4, { iris: NU, mund: 2 }, 3, 0, 5, 8, 0, .96, '325413', 2),
  P('Henri', 5, 2, { iris: GA, mund: 1 }, 1, 9, 14, 6, 1, .98, '235323', 2), P('Zoe', 10, 1, { iris: DU, mund: 0 }, 5, 0, 11, 5, 2, .94, '423522', 3), P('Rafi', 11, 6, { iris: BE, mund: 0 }, 5, 7, 12, 8, 0, .98, '334521', 3), P('Pauli', 17, 0, { iris: GR, mund: 2, spross: .3 }, 1, 2, 0, 2, 5, .96, '333522', 3),
  P('Nele', 7, 7, { iris: BL, mund: 2, spross: .6 }, 1, 4, 10, 6, 0, .94, '532422', 0), P('Kofi', 9, 8, { iris: DU, mund: 0 }, 6, 0, 13, 3, 2, .98, '542322', 0), P('Juna', 14, 3, { iris: BE, mund: 0, kopf: 1.06 }, 2, 6, 3, 8, 0, .92, '523413', 0), P('Theo', 13, 2, { iris: GR, mund: 0 }, 0, 11, 8, 7, 5, 1, '433323', 0),
  P('Ida', 18, 9, { iris: BL, mund: 1, spross: .2, wimper: true }, 0, 4, 7, 5, 0, 1, '353322', 1), P('Oskar', 19, 5, { iris: NU, mund: 0 }, 2, 3, 15, 1, 4, 1.1, '252333', 1), P('Leyla', 20, 4, { iris: DU, mund: 0, kopf: 1 }, 4, 0, 9, 2, 3, 1, '354222', 1), P('Yuna', 16, 1, { iris: NU, mund: 2, wimper: true }, 1, 0, 3, 4, 1, .94, '344322', 1)];
/** Aus einem Kaderkind ein Teamkind machen */
export const holen = (i: number): Kind => { const { name, nr, typ, haut, haar, frisur, schuhe, extra, werte, stark } = KADER[i]; return { kid: i, name, nr, typ, haut, haar, frisur, schuhe, extra, werte: [...werte], stark }; };
export const VEREIN = 16; // so lang darf der Name des Liga-Teams sein
const VN = ['FC Lindenplatz', 'SV Kunterbunt', 'Die Kometen', 'Pfützenkicker', 'Rote Raketen', 'Wilde Socken', 'Eintracht Eis', 'SC Schlammloch', 'Turbo Türkis', 'Die Grashüpfer', 'Dynamo Kiosk', 'Bolzbande'];
export const ligaName = () => VN[wurf(VN.length)];

/** Zahl der Möglichkeiten je Feld */
export const MAX: Record<string, number> = { typ: KINDER.length, trikot: FARBEN.length, zweit: FARBEN.length, hose: FARBEN.length, tor: FARBEN.length, muster: MUSTER.length, haut: HAUT.length, haar: HAAR.length, frisur: FRISUR.length, schuhe: SCHUHE.length, extra: EXTRA.length, stark: STARK.length };
export const sauber = (s: unknown, d: string, max = 12) => typeof s === 'string' ? Array.from(s.replace(/[\p{C}\s]+/gu, ' ').trim()).slice(0, max).join('').trim() || d : d;
/** Gespeichertes prüfen: Unbrauchbares wird einzeln durch den Standard ersetzt */
export function lesen(text: string | null, lang = 12): Mein {
  const d = standard(); let s: any; try { s = JSON.parse(text ?? 'null'); } catch {} if (!s || typeof s !== 'object') return d;
  const zahl = (o: any, q: any) => { for (const k in o) if (k in MAX && Number.isInteger(q[k]) && q[k] >= 0 && q[k] < MAX[k]) o[k] = q[k]; };
  d.name = sauber(s.name, d.name, lang); zahl(d, s);
  if (Array.isArray(s.kinder)) d.kinder.forEach((k, i) => { const q = s.kinder[i]; if (!q || typeof q !== 'object') return; k.name = sauber(q.name, k.name); if (Number.isInteger(q.nr) && q.nr >= 1 && q.nr <= 99) k.nr = q.nr; if (Number.isInteger(q.typ) && q.typ >= 0 && q.typ < MAX.typ) { zahl(k, q); k.werte = gueltig(q.werte) ? [...q.werte] : [...KANN[k.typ][0]]; if (!(Number.isInteger(q.stark) && q.stark >= 0 && q.stark < STARK.length)) k.stark = KANN[k.typ][1]; if (Number.isInteger(q.kid) && KADER[q.kid]?.typ === k.typ) k.kid = q.kid; } }); /* ohne typ: gespeichert vor den neuen Kindern, dann gelten nur Name und Nummer */ return d;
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

export interface Kleidung { looks: Look[]; ich: string; ichPunkt: string; foe: string; foePunkt: string; /** Werte und besondere Stärke der vier Gegner */ kann: (readonly [readonly number[], number])[] }
const NR = [1, 9, 4, 11], fa = (i: number) => FARBEN[i][1];
/** Ein eigenes Kind im Trikot; i = 0 steht im Tor */
export const tragen = (me: Mein, k: Kind, i: number, sh = fa(me.trikot), tr = fa(me.zweit), tor = fa(me.tor)): Look => { const s = i ? sh : tor, K = k.kid === undefined ? undefined : KADER[k.kid]; return { typ: k.typ, gs: K?.gs, breit: K?.breit, shirt: s, trim: tr, shorts: i ? fa(me.hose) : mal(sh, .81), socks: tr, skin: HAUT[k.haut][1], hair: HAAR[k.haar][1], style: FRISUR[k.frisur][1], shoes: SCHUHE[k.schuhe][1], muster: i ? me.muster : 0, nr: k.nr, nrFarbe: nummer(s, tr), extra: k.extra, zweit: s === sh ? tr : sh }; };
/** Alle acht Kinder einkleiden. Bei ähnlichen Trikots spielt der Gegner in hellen Ausweichtrikots. */
export function einkleiden(me: Mein, t: Team): Kleidung {
  const f = (i: number) => FARBEN[i][1], sh = f(me.trikot), tr = f(me.zweit);
  const nah = abstand(sh, t.kit.shirt) < NAH, weiss = '#f4f0e6', kit = nah ? { ...t.kit, shirt: weiss, trim: t.kit.shirt, socks: weiss } : t.kit;
  const tor = frei(f(me.tor), [sh, kit.shirt]), torG = frei(t.gk.shirt, [sh, kit.shirt, tor]);
  const looks = me.kinder.map((k, i) => tragen(me, k, i, sh, tr, tor));
  const da = [...t.kinder, ...KINDER.keys()].filter((n, i, a) => a.indexOf(n) === i && !me.kinder.some(k => k.typ === n)); // niemand spielt in beiden Teams
  const kann: Kleidung['kann'] = []; if (t.eigene) t.eigene.forEach((k, i) => { const s = i ? kit.shirt : torG; looks.push(kleid(k, { ...kit, ...(i ? {} : { shorts: t.gk.shorts }), shirt: s }, i ? t.muster : 0)); kann.push([k.werte, k.stark]); });
  else for (let i = 0; i < 4; i++) { kann.push(KANN[da[i]]); const s = i ? kit.shirt : torG; looks.push({ ...aussehen(da[i]), ...kit, ...(i ? {} : { shorts: t.gk.shorts }), shirt: s, nr: NR[i], nrFarbe: nummer(s, kit.trim) }); }
  const heller = (h: string) => hell(h) < .12 ? hx(rgb(h).map(v => v * .55 + .4)) : h;
  return { looks, ich: schild(sh), ichPunkt: me.trikot ? heller(sh) : '#35c4b5', foe: nah ? '#77838f' : t.farbe, foePunkt: nah ? weiss : t.name === 'Orange' ? '#ff7a54' : t.kit.shirt, kann };
}
/** Ein Kind der Liga anziehen */
export const kleid = (k: Gegner, kit: Pick<Look, 'shirt' | 'trim' | 'shorts' | 'socks'>, muster = 0): Look => ({ typ: k.typ, gs: k.gs, breit: k.breit, skin: HAUT[k.haut][1], hair: HAAR[k.haar][1], style: k.stil, shoes: SCHUHE[k.schuhe][1], extra: k.extra, ...kit, muster, nr: k.nr, nrFarbe: nummer(kit.shirt, kit.trim), zweit: kit.trim });
const ZN = ['Alex', 'Bo', 'Charlie', 'Eli', 'Finn', 'Jona', 'Juli', 'Kaya', 'Kim', 'Lenny', 'Lou', 'Luca', 'Maxi', 'Mika', 'Nika', 'Noa', 'Pepe', 'Robin', 'Sam', 'Sky', 'Toni', 'Yuki'];
const wurf = (n: number) => Math.random() * n | 0;
export function wuerfelTrikot(me: Mein) { me.trikot = wurf(MAX.trikot); do me.zweit = wurf(MAX.zweit); while (abstand(FARBEN[me.trikot][1], FARBEN[me.zweit][1]) < .2); me.hose = wurf(MAX.hose); do me.tor = wurf(MAX.tor); while (abstand(FARBEN[me.trikot][1], FARBEN[me.tor][1]) < NAH); me.muster = wurf(MAX.muster); }
export function wuerfelKind(me: Mein, i: number) { const k = me.kinder[i], frei = ZN.filter(n => !me.kinder.some(q => q.name === n)); k.name = frei[wurf(frei.length)]; do k.nr = 1 + wurf(20); while (me.kinder.some(q => q !== k && q.nr === k.nr)); const typ = [...KINDER.keys()].filter(n => !me.kinder.some(q => q.typ === n)); wechseln(k, typ[wurf(typ.length)]); k.schuhe = wurf(MAX.schuhe); for (const f of ['haut', 'haar', 'frisur', 'extra'] as const) if (Math.random() < .35) k[f] = wurf(MAX[f]); }
