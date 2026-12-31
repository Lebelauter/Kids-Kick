// Angefangene Spiele: ein Platz für das freie Spiel, je einer für das laufende Turnier- und Ligaspiel. Rechnet nur, zeichnet nichts.
import { DAUERN, DURATION } from './match';
import { MOODS, PLACES } from './paint';
export type Platz = 'frei' | 'lauf' | 'liga';
export interface Spielstand { v: 1; lv: number; ort: number; mood: number; regen: number; /** Turnier: Runde und bisherige Niederlagen, damit der Stand nur zu genau diesem Spiel passt */ r: number; lost: number; score: number[]; time: number; /** Spieldauer, fehlt bei alten Ständen (2 Minuten) */ dauer?: number; tore: { team: number; who: number; kind: string | null; own: boolean; t: number }[]; stats: Record<string, number[]>; elfer: { res: number[][]; team: number } | null; nurElf: boolean }
const ganz = (v: any, max: number) => Number.isInteger(v) && v >= 0 && v <= max, paar = (a: any, max: number) => Array.isArray(a) && a.length === 2 && a.every(v => ganz(v, max));
export function merke(p: Platz, s: Spielstand | null) { try { s ? localStorage.setItem('kk-' + p, JSON.stringify(s)) : localStorage.removeItem('kk-' + p); } catch {} }
/** Gespeicherten Stand prüfen; alles Kaputte zählt als keiner */
export function gemerkt(p: Platz): Spielstand | null {
  try {
    const s = JSON.parse(localStorage.getItem('kk-' + p) ?? 'null') as Spielstand; if (!s || s.v !== 1 || !ganz(s.lv, 2) || !ganz(s.ort, PLACES.length - 1) || !ganz(s.mood, MOODS.length - 1) || !ganz(s.regen, 1) || !ganz(s.r, 99) || !ganz(s.lost, 99) || !paar(s.score, 99)) return null;
    if (!(typeof s.time === 'number' && s.time >= 0 && s.time <= (s.dauer ?? DURATION) && (s.dauer === undefined || DAUERN.includes(s.dauer)))) return null; const e = s.elfer; if (e && !(ganz(e.team, 1) && Array.isArray(e.res) && e.res.length === 2 && e.res.every(r => Array.isArray(r) && r.length < 60 && r.every(v => v === 0 || v === 1)) && Math.abs(e.res[0].length - e.res[1].length) < 2)) return null;
    if (!e && s.time === 0 && s.score[0] !== s.score[1]) return null; s.nurElf = !!s.nurElf;
    s.tore = (Array.isArray(s.tore) ? s.tore : []).filter(g => g && ganz(g.team, 1) && ganz(g.who + 1, 8) && Number.isFinite(g.t) && ['head', 'volley', 'bike', null].includes(g.kind)).slice(0, 99);
    s.stats = Object.fromEntries(Object.entries(s.stats ?? {}).filter(([, a]) => paar(a, 1e5))); return s;
  } catch { return null; }
}
