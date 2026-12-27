// Fähigkeiten: sechs Werte von 1 bis 5 Sternen, für jedes Kind gleich viele Punkte, dazu eine besondere Stärke. Rechnet nur, zeichnet nichts.
export const WERTE = [['Tempo', 'Antritt und Höchstgeschwindigkeit'], ['Schuss', 'Härte und Genauigkeit'], ['Pass', 'Genauigkeit und Balltempo'], ['Dribbling', 'Enge Ballführung, Tricks klappen öfter'], ['Kopfball', 'Größe und Sprungkraft'], ['Abwehr', 'Zweikampf, Ausdauer und Paraden im Tor']] as const;
export const T = 0, S = 1, P = 2, D = 3, K = 4, A = 5;
/** Besondere Stärke, in derselben Reihenfolge wie die Werte */
export const STARK = [['Blitz', 'Kann viel öfter lossprinten'], ['Kanone', 'Schießt härter als alle anderen'], ['Spielmacher', 'Jeder Pass kommt ganz genau'], ['Dribbelkünstler', 'Tricks klappen fast immer'], ['Kopfballriese', 'Größer und springt höher'], ['Mauer', 'Gewinnt mehr Zweikämpfe, hält mehr Bälle']] as const;
export const SUMME = 18, MIN = 1, MEHR = 5;
export const summe = (w: number[]) => w.reduce((a, b) => a + b, 0);
/** Gespeichertes prüfen */
export const gueltig = (w: unknown): w is number[] => Array.isArray(w) && w.length === 6 && w.every(v => Number.isInteger(v) && v >= MIN && v <= MEHR) && summe(w) <= SUMME;
/** Einen Punkt geben (+1) oder nehmen (−1); klappt nur, wenn noch einer frei ist */
export function punkt(w: number[], i: number, d: number) { const v = w[i] + d; if (v < MIN || v > MEHR || d > 0 && summe(w) >= SUMME) return false; w[i] = v; return true; }
/** Körpergröße: Kopfballstarke Kinder sind größer */
export const groesse = (w: number[], stark: number) => 1 + (w[K] - 3) * .028 + (stark === K ? .045 : 0);
