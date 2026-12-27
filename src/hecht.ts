// Hechtsprung des Torwarts als Zeitkurven. Rechnet nur: die Spiellogik nutzt die Hände für den Ball, die Figur alles für die Pose.
/** Weiche Kurve durch Stützpunkte (Hermite) */
export function kurve(ts: readonly number[], vs: readonly number[], t: number) {
  const n = ts.length - 1; if (t <= ts[0]) return vs[0]; if (t >= ts[n]) return vs[n]; let i = 0; while (t > ts[i + 1]) i++;
  const m = (k: number) => k <= 0 || k >= n ? 0 : (vs[k + 1] - vs[k - 1]) / (ts[k + 1] - ts[k - 1]), h = ts[i + 1] - ts[i], u = (t - ts[i]) / h, a = u * u * (3 - 2 * u); return vs[i] * (1 - a) + vs[i + 1] * a + h * u * (1 - u) * (m(i) * (1 - u) - m(i + 1) * u);
}
const Z = [0, .09, .28, .4, .58, .68, .8];
export interface Hecht { hx: number; hy: number; roll: number; handX: number; handY: number }
/** t = Sekunden seit dem Absprung, Y = Höhe des Balls; alles zur Sprungseite hin positiv. Seitschritt, Abdruck, Streckung, Landung auf der Seite */
export function hecht(t: number, Y: number): Hecht {
  const y = Math.min(1.5, Math.max(.16, Y)), hoch = Math.min(.84, Math.max(.25, y * .46 + .17)), ro = Math.min(1.52, Math.atan2(.66, y - hoch));
  return { hx: kurve(Z, [0, .13, .34, .38, .4, .4, .4], t), hy: kurve(Z, [.64, .53, hoch, hoch * .9, .15, .185, .16], t), roll: kurve(Z, [0, .26, ro, Math.min(1.55, ro + .16), 1.52, 1.5, 1.5], t), handX: kurve(Z, [.3, .5, 1.02, 1.07, 1.06, 1.03, 1.02], t), handY: kurve(Z, [.78, .8, y, y * .86, .2, .22, .19], t) };
}
