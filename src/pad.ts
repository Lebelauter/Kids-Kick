// Controller lesen und benennen: PlayStation, Xbox und andere. Liefert immer die Standardbelegung (0 unten, 1 rechts, 2 links, 3 oben …)
export type Marke = 'ps' | 'xbox' | 'pad'; /** ein verbundenes Handy (handy.ts): zeigt seine Knöpfe selbst an */ export const istHandy = (g: Gamepad) => g.id === 'Handy-Gamepad';
export interface Stand { x: number; z: number; rx: number; rz: number; b: boolean[] }
export const marke = (g: Gamepad): Marke => /054c|dualsense|dualshock|playstation|^wireless controller/i.test(g.id) ? 'ps' : /045e|xbox|xinput/i.test(g.id) ? 'xbox' : 'pad';
export const padName = (g: Gamepad) => { const k = marke(g); return istHandy(g) ? 'Handy' : k === 'xbox' ? 'Xbox-Controller' : k === 'pad' ? 'Gamepad' : /0ce6|0df2|dualsense/i.test(g.id) ? 'PS5-Controller' : 'PlayStation-Controller'; };
const an = (g: Gamepad, i: number) => { const b = g.buttons[i]; return !!b && (b.pressed || b.value > .35); };
/** Ohne Standardbelegung liefern manche Browser die rohen Tasten; hier die zwei üblichen Anordnungen */
export function stand(g: Gamepad): Stand {
  const a = (i: number) => g.axes[i] ?? 0, b = Array.from({ length: 17 }, (_, i) => an(g, i)); let rx = a(2), rz = a(3); const roh = g.mapping !== 'standard' && marke(g) !== 'pad';
  if (roh && g.axes.length >= 10) { // rohes USB-Signal, Steuerkreuz als Drehschalter auf Achse 9
    if (marke(g) === 'ps') { [b[0], b[1], b[2]] = [an(g, 1), an(g, 2), an(g, 0)]; } rx = a(2); rz = a(5); const h = a(9), k = h && h >= -1.01 && h <= 1.01 ? Math.round((h + 1) * 3.5) : -1; b[12] = k === 7 || k === 0 || k === 1; b[15] = k >= 1 && k <= 3; b[13] = k >= 3 && k <= 5; b[14] = k >= 5 && k <= 7;
  } else if (roh && g.axes.length >= 8) { // Linux: Schultertasten hinten auf den Achsen 2 und 5, Steuerkreuz auf 6 und 7
    if (marke(g) === 'ps') { [b[2], b[3]] = [an(g, 3), an(g, 2)]; } else { b[8] = an(g, 6); b[9] = an(g, 7); } b[6] = a(2) > .2; b[7] = a(5) > .2; rx = a(3); rz = a(4); b[14] = a(6) < -.5; b[15] = a(6) > .5; b[12] = a(7) < -.5; b[13] = a(7) > .5;
  }
  const weg = (x: number, z: number) => Math.hypot(x, z) > .18; let x = weg(a(0), a(1)) ? a(0) : 0, z = weg(a(0), a(1)) ? a(1) : 0; x += +b[15] - +b[14]; z += +b[13] - +b[12]; return { x, z, rx, rz, b };
}
export type Taste = 'pass' | 'shoot' | 'chip' | 'thru' | 'high' | 'dash' | 'trick' | 'l1' | 'start';
const WORT: Record<Marke, Record<Taste, string>> = {
  ps: { pass: 'Kreuz', shoot: 'Kreis', chip: 'Viereck', thru: 'Dreieck', high: 'L2', dash: 'R2', trick: 'R1', l1: 'L1', start: 'Options' },
  xbox: { pass: 'A', shoot: 'B', chip: 'X', thru: 'Y', high: 'LT', dash: 'RT', trick: 'RB', l1: 'LB', start: 'Menü' },
  pad: { pass: 'Unten', shoot: 'Rechts', chip: 'Links', thru: 'Oben', high: 'L2', dash: 'R2', trick: 'R1', l1: 'L1', start: 'Start' } };
export const wort = (k: Marke, t: Taste) => WORT[k][t];
const FORM: Partial<Record<Taste, string>> = { pass: '<path d="M7 7l10 10M17 7L7 17"/>', shoot: '<circle cx="12" cy="12" r="6"/>', chip: '<path d="M7 7h10v10H7z"/>', thru: '<path d="M12 6l6.500 11h-13z"/>' };
/** Zeichen der Taste, so wie sie auf dem Controller steht */
export const zeichen = (k: Marke, t: Taste) => { const f = FORM[t]; return `<i class="tz ${k} ${t}" role="img" aria-label="${WORT[k][t]}">${!f ? WORT[k][t] : k === 'ps' ? `<svg viewBox="0 0 24 24">${f}</svg>` : k === 'xbox' ? WORT[k][t] : `<svg viewBox="0 0 24 24" class="kr">${[[12, 5.5, 'thru'], [18.5, 12, 'shoot'], [12, 18.5, 'pass'], [5.5, 12, 'chip']].map(([x, y, n]) => `<circle cx="${x}" cy="${y}" r="${n === t ? 4 : 1.6}"/>`).join('')}</svg>`}</i>`; };
export const ANGRIFF: [Taste, string][] = [['pass', 'Pass'], ['thru', 'Steilpass'], ['chip', 'Flanke'], ['shoot', 'Flachschuss'], ['high', 'Hochschuss'], ['trick', 'Trick'], ['dash', 'Sprint']];
export const ABWEHR: [Taste, string][] = [['pass', 'Hilfe holen'], ['shoot', 'Ball klauen'], ['thru', 'Grätsche'], ['chip', 'Wechseln'], ['l1', 'Wechseln'], ['dash', 'Sprint']];
/** Der eigene Torwart hat den Ball */
export const TOR: [Taste, string][] = [['pass', 'Kurz werfen'], ['chip', 'Weit werfen'], ['shoot', 'Abstoß']];
/** Ball ruht: nur Pässe */
export const RUHE: [Taste, string][] = [['pass', 'Pass'], ['chip', 'Weit']];
export const reihe = (k: Marke, l: [Taste, string][]) => l.map(([t, n]) => `<span>${zeichen(k, t)}${n}</span>`).join('');

/** Nächster Knopf in eine Richtung: erst was gegenüberliegt, dann was nah ist */
export function naechster(von: DOMRect, alle: HTMLElement[], dx: number, dz: number) {
  let best: HTMLElement | null = null, bv = 1e9; const cx = von.x + von.width / 2, cy = von.y + von.height / 2;
  for (const e of alle) { const r = e.getBoundingClientRect(), x = r.x + r.width / 2 - cx, y = r.y + r.height / 2 - cy, vor = x * dx + y * dz; if (vor < 5) continue; const quer = dx ? Math.max(0, Math.max(r.top, von.top) - Math.min(r.bottom, von.bottom)) : Math.max(0, Math.max(r.left, von.left) - Math.min(r.right, von.right)), v = (quer ? 1000 : 0) + vor + quer * 4 + Math.abs(dx ? y : x) * .3; if (v < bv) { bv = v; best = e; } } return best;
}
