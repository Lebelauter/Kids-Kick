// Turnier: drei Runden, Gegner mit eigenen Farben, Pokal je nach Zahl der Niederlagen. Rechnet nur, zeichnet nichts.
import type { Gegner } from './liga';
export interface Team { /** eigene Kinder (Liga) */ eigene?: Gegner[]; muster?: number; name: string; kurz: string; runde: string; farbe: string; ort: number; regen: number; mood: number; lv: number; names: string[]; /** Lieblingsaufstellung, erstes Kind im Tor */ kinder: number[]; kit: { shirt: string; trim: string; shorts: string; socks: string }; gk: { shirt: string; shorts: string } }
export const FREUNDE: Team = { name: 'Orange', kurz: 'ORANGE', runde: '', farbe: '#ec5a3a', ort: 0, regen: 0, mood: 1, lv: 1, names: ['Sam', 'Jona', 'Mika', 'Charlie'], kinder: [3, 1, 5, 9], kit: { shirt: '#e9512f', trim: '#fff0d6', shorts: '#4a2f3a', socks: '#fff0d6' }, gk: { shirt: '#7d4a8c', shorts: '#33284a' } };
export const CUP: Team[] = [
  { name: 'Wilde Wespen', kurz: 'WESPEN', runde: 'Auftaktspiel', farbe: '#d99a12', ort: 0, regen: 0, mood: 1, lv: 3, names: ['Bo', 'Summi', 'Alex', 'Honey'], kinder: [7, 2, 6, 4], kit: { shirt: '#f4b81f', trim: '#2b2730', shorts: '#2b2730', socks: '#f4b81f' }, gk: { shirt: '#3a3640', shorts: '#f4b81f' } },
  { name: 'Strandpiraten', kurz: 'PIRATEN', runde: 'Sechzehntelfinale', farbe: '#3d5288', ort: 2, regen: 0, mood: 0, lv: 4, names: ['Koje', 'Muschel', 'Finn', 'Welle'], kinder: [9, 3, 7, 5], kit: { shirt: '#2f3f70', trim: '#fff0d6', shorts: '#d9382f', socks: '#fff0d6' }, gk: { shirt: '#f3c24b', shorts: '#2f3f70' } },
  { name: 'Himbeer-Bande', kurz: 'HIMBEER', runde: 'Achtelfinale', farbe: '#d93a72', ort: 1, regen: 0, mood: 2, lv: 5, names: ['Chris', 'Nika', 'Pepe', 'Jules'], kinder: [5, 9, 1, 3], kit: { shirt: '#e23f79', trim: '#ffe9ee', shorts: '#fbe3e6', socks: '#e23f79' }, gk: { shirt: '#4c7fc4', shorts: '#2c3b63' } },
  { name: 'Schneefüchse', kurz: 'FÜCHSE', runde: 'Viertelfinale', farbe: '#d9691f', ort: 3, regen: 1, mood: 2, lv: 6, names: ['Flocke', 'Pelle', 'Frosti', 'Skadi'], kinder: [1, 6, 9, 3], kit: { shirt: '#f07a2c', trim: '#ffffff', shorts: '#4a3038', socks: '#ffffff' }, gk: { shirt: '#3f8f6d', shorts: '#24463c' } },
  { name: 'Nachtfalter', kurz: 'FALTER', runde: 'Halbfinale', farbe: '#8257d6', ort: 0, regen: 1, mood: 3, lv: 7, names: ['Noa', 'Sascha', 'Juno', 'Vega'], kinder: [6, 7, 8, 1], kit: { shirt: '#9d6cf0', trim: '#ffe06a', shorts: '#e9e2ff', socks: '#9d6cf0' }, gk: { shirt: '#ff8a4c', shorts: '#4a2f3a' } },
  { name: 'Stadionlöwen', kurz: 'LÖWEN', runde: 'Finale', farbe: '#b8232f', ort: 4, regen: 0, mood: 3, lv: 8, names: ['Leo', 'Mähne', 'Kralle', 'Pranke'], kinder: [5, 7, 3, 6], kit: { shirt: '#c9262f', trim: '#ffcf3f', shorts: '#ffcf3f', socks: '#c9262f' }, gk: { shirt: '#5fb7e0', shorts: '#25364b' } },
];
export const MEDAL = [{ name: 'Gold', c: '#ffc52e', d: '#c98912', text: 'Ohne eine einzige Niederlage!' }, { name: 'Silber', c: '#d7e0e8', d: '#8b9aa8', text: 'Mit einer Revanche zum Titel!' }, { name: 'Bronze', c: '#e39a5c', d: '#9c5a2b', text: 'Nie aufgegeben!' }];
export class Cup {
  on = false; r = 0; lost = 0; res: string[] = []; won = [0, 0, 0];
  constructor() { this.laden(); }
  /** Stand aus dem Speicher holen, auch nach dem Abgleich mit einem anderen Gerät */
  laden() { this.r = this.lost = 0; this.res = []; this.won = [0, 0, 0]; try { const s = JSON.parse(localStorage.getItem('kk-cup') ?? '{}'), n = (v: any, max: number) => Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0; this.r = s.v === 2 ? n(s.r, CUP.length - 1) : n(s.r, 1); /* v 2: sechs Runden; ältere Stände (drei Runden) zählen nur das erste Spiel, die Pokale bleiben */ this.lost = n(s.lost, 99); this.res = Array.isArray(s.res) ? s.res.slice(0, this.r).map(String) : []; if (Array.isArray(s.won)) this.won = [0, 1, 2].map(i => n(s.won[i], 999)); if (this.res.length < this.r) { this.r = 0; this.lost = 0; this.res = []; } } catch {} }
  save() { try { localStorage.setItem('kk-cup', JSON.stringify({ v: 2, r: this.r, lost: this.lost, res: this.res, won: this.won })); } catch {} }
  get team() { return CUP[this.r]; }
  get running() { return this.r > 0 || this.lost > 0; }
  /** Ergebnis eintragen: 'weiter', 'revanche' oder 'pokal' (medal = gewonnene Farbe) */
  medal = 0;
  result(a: number, b: number, zusatz = ''): 'weiter' | 'revanche' | 'pokal' {
    if (a <= b) { this.lost++; this.save(); return 'revanche'; }
    this.res.push(`${a} : ${b}${zusatz}`); if (this.r < CUP.length - 1) { this.r++; this.save(); return 'weiter'; }
    this.medal = Math.min(2, this.lost); this.won[this.medal]++; this.reset(); return 'pokal';
  }
  reset() { this.r = 0; this.lost = 0; this.res = []; this.save(); }
}
