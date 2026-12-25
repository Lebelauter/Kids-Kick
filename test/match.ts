// KI-Partien ohne Grafik: node test/run-match.mjs – misst Tore, Pässe, Paraden und Hänger
import * as THREE from 'three'; import { Goal } from '../src/goal'; import { Match, LEVELS, BALL_R } from '../src/match';
const N = +(process.argv[2] ?? 6), S = 1 / 120, PART = process.argv[3];
for (const lv of PART === 'ki' ? [0, 1, 2] : []) {
  const sum = { goals: [0, 0], pass: [0, 0], ok: [0, 0], shot: [0, 0], save: [0, 0], tackle: [0, 0], head: [0, 0], volley: [0, 0], bike: [0, 0], airGoal: [0, 0], trick: [0, 0], fooled: [0, 0] }; let stuck = 0, bad = 0, far = 0, own = [0, 0], loose = 0, steps = 0;
  for (let i = 0; i < N; i++) {
    const s = new THREE.Scene(), m = new Match([new Goal(-1, s), new Goal(1, s)]); m.demo(); m.level = LEVELS[lv]; for (const k of Object.values(m.stats)) k[0] = k[1] = 0; let still = 0; const lp = new THREE.Vector3();
    for (let t = 0; t < 120; t += S) { m.step(S); m.flow(S); m.ev.length = 0; steps++; if (m.owner) own[m.owner.team]++; else loose++;
      if (![m.ball.p.x, m.ball.v.y, ...m.pl.map(p => p.p.x + p.p.z)].every(Number.isFinite)) bad++;
      if (Math.abs(m.ball.p.x) > 21 || Math.abs(m.ball.p.z) > 13.2 || m.ball.p.y < BALL_R - .01) far++;
      if (m.mode === 'play' && m.ball.p.distanceTo(lp) < .5) { still += S; if (still > 4) { stuck++; still = 0; if (stuck < 4) console.log('  Hänger bei', m.ball.p.toArray().map(v => +v.toFixed(1)), m.owner?.id, m.chaser.map(c => c?.id)); } } else { still = 0; lp.copy(m.ball.p); } }
    sum.goals[0] += m.score[0]; sum.goals[1] += m.score[1]; for (const k of Object.keys(m.stats) as (keyof typeof m.stats)[]) { sum[k][0] += m.stats[k][0]; sum[k][1] += m.stats[k][1]; }
  }
  const f = (a: number[]) => a.map(v => (v / N).toFixed(1)).join(':'); console.log(`${LEVELS[lv].name} (Türkis=Mitspieler : Orange=${LEVELS[lv].name}) pro Spiel: Tore ${f(sum.goals)} Schüsse ${f(sum.shot)} Paraden ${f(sum.save)} Pässe ${f(sum.pass)} angekommen ${f(sum.ok)} Balleroberungen ${f(sum.tackle)} Kopf ${f(sum.head)} Volley ${f(sum.volley)} Fallrück ${f(sum.bike)} Lufttore ${f(sum.airGoal)} Tricks ${f(sum.trick)} | Besitz ${own.map(v => Math.round(v / steps * 100)).join(':')} frei ${Math.round(loose / steps * 100)}% | Hänger ${stuck} NaN ${bad} außerhalb ${far}`);
}

// "Mensch": reagiert nur alle 0,3 s, läuft Richtung Tor, passt unter Druck, schießt aus der Nähe, spitzelt in der Abwehr
for (const lv of PART === 'mensch' ? [0, 1, 2] : PART === 'turnier' || PART === 'trickser' ? [3, 4, 5] : []) { const M = N * 2; let a = 0, b = 0, w = 0, d = 0, kept = 0, gained = 0, shots = [0, 0], first = 0;
  for (let i = 0; i < M; i++) { const s = new THREE.Scene(), m = new Match([new Goal(-1, s), new Goal(1, s)]); m.start(lv); let t = 0, next = 0, shot = -1, lost = 0;
    while (m.mode !== 'end' && t < 400) { m.step(S); m.flow(S); m.ev.length = 0; t += S; if (!lost && m.owner?.team === 1) lost = t; if (m.owner) m.owner.team ? gained++ : kept++; if (m.mode !== 'play') continue; if (shot > 0 && t > shot) { shot = -1; m.release('shoot', .45); }
      if (t > next) { next = t + .3; const c = m.ctl, bl = m.ball.p; if (m.owner === c) { if (PART === 'trickser' && Math.random() < .3 && m.trickFor(c, m.stick.x, m.stick.z).foe) m.press('trick'); const dg = Math.hypot(18 - c.p.x, c.p.z), pr = m.open(c.p, 0), an = Math.atan2(-c.p.z, 18 - c.p.x) + (Math.random() - .5) * 1.4; m.stick.x = Math.cos(an); m.stick.z = Math.sin(an); m.held.dash = pr > 3; if (dg < 10 && shot < 0) { shot = t + .35; m.stick.z = Math.random() - .5; } else if (pr < 2 && Math.random() < .45) { const g = m.pl.filter(p => p.team === 0 && !p.gk && p !== c).sort((p, q) => m.open(q.p, 0) - m.open(p.p, 0))[0], l = Math.hypot(g.p.x - c.p.x, g.p.z - c.p.z); m.stick.x = (g.p.x - c.p.x) / l; m.stick.z = (g.p.z - c.p.z) / l; m.press('pass'); } }
        else { const tx = m.attacking ? bl.x : bl.x - 1, l = Math.hypot(tx - c.p.x, bl.z - c.p.z) || 1; m.stick.x = (tx - c.p.x) / l; m.stick.z = (bl.z - c.p.z) / l; m.held.dash = l > 2; if (!m.attacking && Math.hypot(bl.x - c.p.x, bl.z - c.p.z) < 1.2) m.press('shoot'); } } }
    if (t >= 400) console.log('  Spiel endet nicht', m.score, m.ball.p.toArray().map(v => +v.toFixed(1)), 'owner', m.owner?.id, 'ziel', m.target?.id, 'ctl', m.ctl.id, m.ctl.p.toArray().map(v => +v.toFixed(1)), m.ctl.stun, 'chaser', m.chaser.map(c => c?.id), m.pl.map(p => p.p.x.toFixed(0) + '/' + p.p.z.toFixed(0)).join(' ')); a += m.score[0]; b += m.score[1]; shots[0] += m.stats.shot[0]; shots[1] += m.stats.shot[1]; first += lost; m.score[0] > m.score[1] ? w++ : d++; }
  console.log(`${PART === 'trickser' ? 'Trickser' : 'Testmensch'} gegen ${LEVELS[lv].name}: Tore ${(a / M).toFixed(1)}:${(b / M).toFixed(1)} Siege ${w}/${M} Schüsse ${(shots[0] / M).toFixed(1)}:${(shots[1] / M).toFixed(1)} Besitz ${Math.round(kept / (kept + gained) * 100)}% erster Ballverlust nach ${(first / M).toFixed(1)} s`); }

// Flanken auf den gesteuerten Spieler, der SHOOT drückt: kommt eine Luftaktion zustande, wird es ein Tor?
if (PART === 'flanke') { const c: Record<string, number> = { head: 0, volley: 0, bike: 0, nichts: 0 }, g: Record<string, number> = { ...c }, M = 300;
  for (let i = 0; i < M; i++) { const s = new THREE.Scene(), m = new Match([new Goal(-1, s), new Goal(1, s)]); m.start(1); m.freeze = 0; for (const p of m.pl) if (p.team && !p.gk) p.stun = 9; const a = m.pl[2], b = m.pl[3]; const back = i % 2; a.p.set(back ? 2 : 13, 0, back ? (Math.random() - .5) * 8 : -9); b.p.set(9 + Math.random() * 4, 0, (Math.random() - .5) * 5); b.v.set(0, 0, 0); m.ball.p.set(a.p.x, .15, a.p.z); m.owner = a; m.ctl = a; m.pass(a, b, 'chip'); let kind = 'nichts';
    for (let t = 0; t < 3.2 && m.mode === 'play'; t += S) { if (t > .3 && t < .3 + S) m.release('shoot', .5); m.step(S); for (const e of m.ev.splice(0)) if (e.t === 'air') kind = e.air!; } c[kind]++; if (m.mode === 'net') g[kind]++; }
  console.log('Flanken:', Object.keys(c).map(k => `${k} ${c[k]} (${g[k]} Tore)`).join(', ')); }

// Tricks: einzeln gegen einen anlaufenden Verteidiger, danach ein Testmensch, der sie im Spiel benutzt
if (PART === 'tricks') { const M = 150;
  for (const lv of [0, 1, 5, 2]) { const out: string[] = []; for (const k of ['step', 'tunnel', 'lob'] as const) { let keep = 0, by = 0, got = 0, bad = 0;
    for (let i = 0; i < M; i++) { const s = new THREE.Scene(), m = new Match([new Goal(-1, s), new Goal(1, s)]); m.start(lv); m.freeze = 0; const p = m.ctl, f = m.pl[5]; for (const q of m.pl) if (q !== p && q !== f) q.p.set(q.team ? 16 : -16, 0, q.id * 2 - 7); p.p.set(-6, 0, 0); m.ball.p.set(-5.6, .11, 0); m.owner = p; f.p.set(-6 + (k === 'tunnel' ? 2.4 : k === 'lob' ? 3.4 : 2.9), 0, 0); m.stick.x = 1; m.stick.z = 0;
      let t = 0, done = false; while (t < 2.2) { m.step(S); m.flow(S); m.ev.length = 0; t += S; if (!done && m.owner === p) { const c = m.trickFor(p, m.stick.x, m.stick.z), d = Math.hypot(f.p.x - p.p.x, f.p.z - p.p.z); if (k === 'step' && d < 2) { m.stick.x = .75; m.stick.z = .66; } const c2 = m.trickFor(p, m.stick.x, m.stick.z); if (c2.k === k && c2.foe === f && (k !== 'step' || d < 2)) { m.press('trick'); done = true; got++; } } if (![p.p.x, m.ball.p.x, f.p.z].every(Number.isFinite)) bad++; }
      if (done) { if (m.owner === p) keep++; if (p.p.x > f.p.x) by++; } }
    out.push(`${k}: gezeigt ${got}, Ball behalten ${Math.round(keep / got * 100)}%, vorbei ${Math.round(by / got * 100)}%${bad ? ' NaN!' : ''}`); } console.log(`Tricks gegen ${LEVELS[lv].name}: ` + out.join(' | ')); } }
