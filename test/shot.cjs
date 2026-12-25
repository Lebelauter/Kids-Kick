// Spieltest: node test/shot.cjs p|l – steuert deterministisch, prüft Dribbling und Tor, macht Bilder
const { chromium } = require('playwright'), name = process.argv[2] || 'p';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: name === 'p' ? { width: 412, height: 800 } : { width: 844, height: 390 } });
  p.on('console', m => ['error', 'warning'].includes(m.type()) && !/ReadPixels|GPU stall/.test(m.text()) && console.log(name, m.text().slice(0, 900))); p.on('pageerror', e => console.log('ERR', e.message));
  await p.addInitScript(() => { window.__pause = true; });
  await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForFunction(() => window.__g, null, { timeout: 60000 }); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('#hint').remove());
  const adv = (s, inp = {}, until) => p.evaluate(([s, inp, until]) => { const g = window.__g, r = g.R.render; for (const k in inp) k === 'x' ? g.input.jx = inp.x : k === 'z' ? g.input.jz = inp.z : g.input.set(k, inp[k]); g.R.render = () => {}; for (let i = 0; i < Math.round(s * 60); i++) { g.tick(performance.now(), 1 / 60); if (until && g.mode === until) break; } g.R.render = r; return { mode: g.mode, me: g.me.p.toArray().map(v => +v.toFixed(2)), v: +g.me.v.length().toFixed(1), ball: g.ball.p.toArray().map(v => +v.toFixed(2)), own: g.me.own }; }, [s, inp, until]);
  const snap = async (n, r) => { await p.evaluate(() => { const g = window.__g; g.setQ(2); g.tick(performance.now(), 1 / 600); }); await p.screenshot({ path: `shots/${name}-${n}.png` }); r && console.log(name, n, JSON.stringify(r)); };
  // Dribbling: alle 0,45 s eine neue Richtung, einmal joggend, einmal im Sprint
  for (const dash of [false, true]) { let lost = 0, far = 0, N = 60; await p.evaluate(() => { const g = window.__g; g.me.p.set(0, 0, 0); g.ball.p.set(.5, .15, 0); g.ball.v.set(0, 0, 0); });
    for (let i = 0; i < N; i++) { const a = i * 2.4 + (i % 5); const r = await adv(.45, { x: Math.cos(a), z: Math.sin(a), dash }); await p.evaluate(() => { window.__g.me.stam = 1; }); const d = Math.hypot(r.me[0] - r.ball[0], r.me[2] - r.ball[2]); far = Math.max(far, d); if (!r.own) lost++; }
    console.log(name, dash ? 'sprint' : 'jog', 'ohne Ball:', lost + '/' + N, 'max Abstand', far.toFixed(2)); }
  await adv(.1, { dash: false, x: 0, z: 0 });
  const place = (x, z) => p.evaluate(([x, z]) => { const g = window.__g; g.me.p.set(x, 0, z); g.me.v.set(0, 0, 0); g.me.head = Math.PI / 2; g.ball.p.set(x + .5, .15, z); g.ball.v.set(0, 0, 0); g.me.free = 0; }, [x, z]);
  // Trefferquote bei verschiedenen Kräften
  for (const t of [.1, .35, .6, .8]) { let goals = 0; for (let i = 0; i < 8; i++) { await place(5 + i, -6 + i * 1.7); await adv(.3, { x: .9, z: 0 }); await adv(t, { shoot: true }); const r = await adv(2, { shoot: false }, 'net'); if (r.mode !== 'net') console.log(name, 'daneben', t, i, JSON.stringify(r)); if (r.mode === 'net') { goals++; await adv(4.2, { x: 0 }); } } console.log(name, 'Schuss', t + 's:', goals + '/8'); }
  await place(8, -2); await adv(1.2, { x: 0, z: 0 }); await adv(.35, { x: 1, z: .15 }); await snap('2run'); await adv(.3, { dash: true, z: -.4 }); await snap('3sprint'); await adv(.5, { dash: false, shoot: true, z: .25 }); await adv(.25, { shoot: false }); await snap('5shot');
  const r = await adv(2, {}, 'net'); await adv(.4); await snap('6net', r); await adv(.55); await snap('7net'); await adv(.75, {}, 'banner'); await adv(.7); await snap('8banner', await adv(.02));
  if (name === 'l') { await p.evaluate(() => { const g = window.__g; document.querySelector('#goal').className = ''; g.kid.cheer = 0; });
    const r2 = await adv(3, { x: 0, z: 0 }); for (const [i, s, inp] of [[0, .4, {}], [1, .4, { x: .8, z: .5 }], [2, .12, { dash: true }], [3, .1, {}], [4, .1, {}], [5, .02, { dash: false, shoot: true }], [6, .06, { shoot: false }], [7, .08, {}], [8, .08, {}]]) { await adv(s, inp);
      await p.evaluate(() => { const g = window.__g, k = g.kid.root.position; g.cam.position.set(k.x + 1, 1.3, k.z + 4); g.cam.fov = 30; g.cam.lookAt(k.x, .8, k.z); g.cam.updateProjectionMatrix(); g.R.setRenderTarget(null); g.R.clear(); g.R.render(g.scene, g.cam); }); await p.screenshot({ path: `shots/k-${i}.png` }); } }
  await b.close();
})();
