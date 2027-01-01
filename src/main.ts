import * as THREE from 'three';
import { U, WET, puddle, PITCH, PLACES, setPitch, MOODS, setMood, initPaint, paint, flatShadow } from './paint';
import { buildWorld } from './world';
import { Goal } from './goal';
import { Rain, umbrella } from './rain';
import { einkleiden, lesen, sauber, standard, wuerfelKind, wuerfelTrikot, wechseln, kleid, tragen, holen, ligaName, KADER, VEREIN, KANN, type Kind, type Mein, KINDER, EXTRA, FARBEN, FRISUR, HAAR, HAUT, MUSTER, SCHUHE } from './team';
import { Kid, Look } from './kid'; import { Publikum } from './fans'; import { Jubel, haltung, reihum } from './jubel';
const BILD = Object.entries(import.meta.glob('../kinder/*.webp', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>).sort().map(e => e[1]);
import { gemerkt, merke, type Spielstand } from './merken'; import { Abgleich, HOLEN, Scanner, type Daten, type Fach } from './abgleich'; import { qr } from './funk';
import { Input, type Dev, type Nav } from './input'; import { ABWEHR, ANGRIFF, RUHE, TOR, marke, naechster, istHandy, padName, reihe, wort, type Taste } from './pad';
import { leser, Funk, type Handy, type Stufe } from './handy';
import { duell } from './duell'; import { Match, Player, Btn, Ev, type Seat, LEVELS, DAUERN, BALL_R, TREFF, TORWART_ZEIT } from './match';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Spuren } from './spur'; import { Replay } from './replay'; import { zeigt } from './tormann';
import { WERTE, STARK, SUMME, summe, punkt as geben, groesse } from './koennen';
import { Cup, CUP, FREUNDE, MEDAL, Team } from './cup';
import { Liga, VEREINE, TAGE, paarungen, schnitt } from './liga';
import PLAETZE from '../bilder/plaetze.webp?inline'; import KADERBILD from '../bilder/kader.webp?inline'; import LIGAKINDER from '../bilder/liga.webp?inline';
import { sfx, klingt, unlock, tonAn, setTon, setKulisse, von, musicOn, setMusic, setMood as soundMood, setRain, sleep, measure } from './sound';

const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const { clamp, lerp, smoothstep } = THREE.MathUtils, V3 = THREE.Vector3;
THREE.ColorManagement.enabled = false;

function start() {
  const canvas = $('#c') as HTMLCanvasElement;
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  R.outputColorSpace = THREE.LinearSRGBColorSpace; R.info.autoReset = false;
  initPaint();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .3, 260), world = buildWorld(scene);
  cam.layers.enable(1);
  const goals = [new Goal(-1, scene), new Goal(1, scene)];

  // ---------- Nachbearbeitung: Pinsel-Filter, Farbstimmung, Vignette
  const rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, stencilBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedInt248Type) }); rt.depthTexture!.format = THREE.DepthStencilFormat;
  const post = new THREE.ShaderMaterial({
    uniforms: { t: { value: rt.texture }, dp: { value: rt.depthTexture }, px: { value: new THREE.Vector2() }, brush: { value: 1 }, close: { value: 0 }, rush: { value: 0 }, glow: { value: new V3() }, time: U.time, asp: { value: 1 } }, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `varying vec2 u; uniform sampler2D t, dp; uniform vec2 px; uniform vec3 glow; uniform float brush, close, rush, time, asp;
      vec4 sec(vec2 a, vec2 b){ vec3 m=vec3(0.), s=vec3(0.); for(int i=0;i<=2;i++) for(int j=0;j<=2;j++){ vec3 c=texture2D(t,u+(a*float(i)+b*float(j))*px).rgb; m+=c; s+=c*c; } m/=9.; s=abs(s/9.-m*m); return vec4(m,s.r+s.g+s.b); }
      float h(float n){ return fract(sin(n)*43758.5); }
      float dist(vec2 p){ float z=texture2D(dp,p).r; return .3*260./(260.-z*259.7); }
      void main(){ vec3 c;
        if(close>.01){ // Nahaufnahme: Hintergrund weich wie nasse Farbe
          float r=smoothstep(6.8,15.,dist(u))*close*.035; c=vec3(0.); float w=0.;
          for(int i=0;i<26;i++){ float f=float(i)+.5, a=f*2.39996; vec2 p=u+vec2(cos(a),sin(a)*asp)*sqrt(f/26.)*r; float k=.02+smoothstep(6.,8.,dist(p)); vec3 q=texture2D(t,p).rgb; k*=1.+dot(q,q)*.8; c+=q*k; w+=k; } c/=w; }
        else if(brush>.5){ vec4 q[4]; q[0]=sec(vec2(1,0),vec2(0,1)); q[1]=sec(vec2(-1,0),vec2(0,1)); q[2]=sec(vec2(1,0),vec2(0,-1)); q[3]=sec(vec2(-1,0),vec2(0,-1));
          vec3 a=vec3(0.); float w=0.; for(int i=0;i<4;i++){ float k=1./(1e-4+pow(q[i].w*60.,3.)); k=min(k,1e4); a+=q[i].rgb*k; w+=k; } c=mix(a/w,texture2D(t,u).rgb,.18); }
        else c=texture2D(t,u).rgb;
        float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,1.09); c=mix(c,c*c*(3.-2.*c),.28); c=mix(c,.86+.14*(1.-exp(-(c-.86)/.14)),step(.86,c)); // Lichter laufen weich aus, statt abzuschneiden
        
        vec2 d=u-vec2(.02,1.02); c+=glow*exp(-dot(d,d)*2.2);
        vec2 v=u-.5; c*=1.-dot(v,v)*.42; c=mix(c,c*vec3(1.02,1.,.95),.8);
        if(rush>.01){ vec2 r=v*vec2(asp,1.); float a=atan(r.y,r.x)*26., id=floor(a), f=fract(a); float l=step(.8,h(id+floor(time*14.)))*smoothstep(.5,.1,abs(f-.5))*smoothstep(.36,.75,length(v)*1.35+h(id)*.12); c=mix(c,vec3(1.,.98,.88),l*rush*.5); }
        gl_FragColor=vec4(c,1.); }`,
  });
  const ps = new THREE.Scene(), pc = new THREE.Camera(); ps.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post)); (ps.children[0] as THREE.Mesh).frustumCulled = false;

  // ---------- Ball
  const ballR = .15, bg = new THREE.IcosahedronGeometry(ballR, 5);
  const ballM = paint({ rough: .1 }); ballM.vertexShader = ballM.vertexShader.replace('varying vec3 vN', 'varying vec3 vO; varying vec3 vN').replace('vec4 w=vec4', 'vO=position; vec4 w=vec4');
  const g = (1 + Math.sqrt(5)) / 2, ico: string[] = []; for (const a of [-1, 1]) for (const b of [-g, g]) ico.push(`vec3(0.,${a}.,${b.toFixed(4)})`, `vec3(${a}.,${b.toFixed(4)},0.)`, `vec3(${b.toFixed(4)},0.,${a}.)`);
  ballM.fragmentShader = ballM.fragmentShader.replace('varying vec3 vN', 'varying vec3 vO; varying vec3 vN').replace('vec3 base=vC;', `vec3 o=normalize(vO); float a1=-1.,a2=-1.; ${ico.map(v => `{float q=dot(o,normalize(${v})); if(q>a1){a2=a1;a1=q;}else a2=max(a2,q);}`).join('')}
    vec3 base=mix(vec3(.97,.95,.88),vec3(.13,.13,.18),smoothstep(.925,.935,a1)); base=mix(base,vec3(.55,.55,.56),(1.-smoothstep(.0,.016,a1-a2))*.8);`);
  bg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(bg.attributes.position.count * 3).fill(1), 3));
  const ballMesh = new THREE.Mesh(bg, ballM), ballSh = new THREE.Mesh(bg, flatShadow()); scene.add(ballMesh, ballSh);
  const m = new Match(goals), ball = m.ball;

  // ---------- Kinder
  const kids = einkleiden(standard(), FREUNDE).looks.map(l => { const k = new Kid(l, true); scene.add(k.root); return k; });
  const ringOf = (r0: number, r1: number, c: string, o: number) => { const r = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide })); r.renderOrder = 2; scene.add(r); return r; };
  const ring = ringOf(.43, .52, '#f7e84f', .95), aimRing = ringOf(.5, .55, '#f3f0b0', .85), aimRing2 = ringOf(.4, .43, '#f3f0b0', .6);
  const mk = new THREE.Mesh(new THREE.CircleGeometry(.17, 3).rotateZ(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f7e84f' })); scene.add(mk);

  // zu zweit: zweiter Ring und Schilder mit 1 und 2 über den Köpfen
  const ring2 = ringOf(.43, .52, '#6fe3ff', .95), schild2 = ['#f7e84f', '#6fe3ff'].map((c, i) => { const k = document.createElement('canvas'); k.width = k.height = 96; const g = k.getContext('2d')!; g.fillStyle = c; g.strokeStyle = '#22303f'; g.lineWidth = 8; g.beginPath(); g.moveTo(48, 92); g.lineTo(30, 66); g.lineTo(66, 66); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(48, 40, 32, 0, 7); g.fill(); g.stroke(); g.fillRect(36, 60, 24, 12); g.fillStyle = '#22303f'; g.font = '900 46px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('' + (i + 1), 48, 42); const q = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(k), transparent: true, depthWrite: false })); q.renderOrder = 4; q.visible = false; q.layers.set(1); scene.add(q); return q; });

  // ---------- Partikel (Grasfetzen, Funken)
  const PN = 220, parts = Array.from({ length: PN }, () => ({ p: new V3(0, -9, 0), v: new V3(), l: 0, s: 1, r: 0, w: 0, g: 7 })); let pi = 0;
  const pm = new THREE.InstancedMesh(new THREE.PlaneGeometry(.05, .13), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), PN); pm.frustumCulled = false; for (let i = 0; i < PN; i++) pm.setColorAt(i, new THREE.Color('#fff')); scene.add(pm);
  const cols = { grass: ['#8fb347', '#5f8f3c', '#c2cc62'], star: ['#fff8dc', '#ffe06a', '#8fe0cf'], water: ['#e8f6ff', '#a9cfe2', '#cfe8f2'] }, tmpC = new THREE.Color();
  const puff = (p: THREE.Vector3, n: number, pow: number, kind: keyof typeof cols, dir?: THREE.Vector3) => { for (let i = 0; i < n; i++) { const q = parts[pi]; q.p.copy(p); q.v.set((Math.random() - .5) * pow, Math.random() * pow * .8 + .6, (Math.random() - .5) * pow); if (dir) q.v.addScaledVector(dir, Math.random() * .25); q.g = 7; q.l = .5 + Math.random() * .6; q.s = .5 + Math.random(); q.r = Math.random() * 6; q.w = (Math.random() - .5) * 20; pm.setColorAt(pi, tmpC.set(cols[kind][i % 3])); pi = (pi + 1) % PN; } pm.instanceColor!.needsUpdate = true; };

  const rep = new Replay(kids, goals, ballMesh, ballSh), HOME = canvas.parentElement!;
  // ---------- Anzeigen
  let shake = 0, warp = 1, brushOn = true, paused = false, vibAn = true, level = 1, menu = true, fps = 0, mood = 1, repMode = 0, ort = 0;
  const load = (k: string, d: number, max: number) => { try { return clamp(+(localStorage.getItem('kk-' + k) ?? d) | 0, 0, max); } catch { return d; } }, store = (k: string, v: number) => { try { localStorage.setItem('kk-' + k, '' + v); } catch {} };
  level = load('level', 1, 2); mood = load('mood', 1, 3); repMode = load('replay', 0, 2); brushOn = !load('nobrush', 0, 1); setMusic(!load('nomusic', 0, 1)); setTon(!load('noton', 0, 1)); vibAn = !load('novib', 0, 1);
  const buzz = (p: number | number[]) => { if (vibAn) try { navigator.vibrate?.(p); } catch {} };
  const applyMood = () => { const q = setMood(mood); post.uniforms.glow.value.set(...q.glow); $('#sky').dataset.m = '' + mood; }; applyMood();
  $('#sky').onclick = () => { mood = (mood + 1) % 4; store('mood', mood); applyMood(); optUi(); toast(MOODS[mood].name); };
  const STAUB = { wiese: cols.grass, pflaster: ['#d9c7a6', '#b8a68c', '#efe0c0'], sand: ['#f0d6a4', '#d9b27c', '#fbe9c4'], schnee: ['#ffffff', '#cfe0f2', '#eef5fc'] }, WETTER = ['Trocken', 'Regen']; let nass = 0;
  const spuren = new Spuren(scene, kids.length);
  function setOrt(i: number) { if (i === ort) return; spuren.leeren(); ort = i; setKulisse(PLACES[i].klang ?? i); setPitch(i); world.place(i); R.compile(scene, cam); /* alle Farben jetzt übersetzen, nicht erst beim ersten Tor */ for (const g of goals) g.move(); m.layout(); rep.clear(); cols.grass = STAUB[PITCH.boden]; WETTER[1] = PITCH.schnee ? 'Schneefall' : 'Regen'; focus.set(0, 0, 0); }
  const OPT: Record<string, [string[], () => number, (v: number) => void]> = {
    platz: [PLACES.map(q => q.name), () => ort, v => { store('platz', v); setOrt(v); setRegen(nass); menu = true; m.replays = false; m.demo(); }], zeit: [MOODS.map(q => q.name), () => mood, v => { mood = v; store('mood', v); applyMood(); }], replay: [['Alle Tore', 'Meine Tore', 'Aus'], () => repMode, v => { repMode = v; store('replay', v); }],
    wetter: [WETTER, () => nass, v => { store('regen', v); setRegen(v); }],
    ton: [['An', 'Aus'], () => +!tonAn, v => { setTon(!v); store('noton', v); }], musik: [['An', 'Aus'], () => +!musicOn, v => { setMusic(!v); store('nomusic', v); }], pinsel: [['An', 'Aus'], () => +!brushOn, v => { brushOn = !v; store('nobrush', v); }],
    vib: [['An', 'Aus'], () => +!vibAn, v => { vibAn = !v; store('novib', v); if (vibAn) { buzz(40); for (const k of [0, 1]) input.rumpeln(k, .6, .6, 200); } }] };
  // Vollbild oder Fenster. Der Browser erlaubt den Wechsel nur bei Tippen oder Klick; die Wahl wird gemerkt und beim nächsten Besuch mit dem ersten Tippen auf einen Menüknopf wieder eingeschaltet
  let vollWahl = load('voll', 0, 1); const D = document as any, istVoll = () => !!(document.fullscreenElement ?? D.webkitFullscreenElement), darfVoll = () => !!(document.fullscreenEnabled ?? D.webkitFullscreenEnabled);
  const alsApp = () => !istVoll() && matchMedia('(display-mode: fullscreen)').matches; // vom Startbildschirm gestartet: schon Vollbild, ohne unser Zutun
  const vollUi = () => { const v = +(istVoll() || alsApp()); document.querySelectorAll<HTMLElement>('[data-v]').forEach(e => e.setAttribute('aria-pressed', String(+e.dataset.v! === v))); $('#vb').setAttribute('aria-label', v ? 'Fenster' : 'Vollbild'); $('#vb').classList.toggle('in', !!v); if (istVoll()) $('#vh').hidden = true; };
  async function vollbild(an: boolean) { const e = document.documentElement as any; try { if (an !== istVoll()) await (an ? e.requestFullscreen ? e.requestFullscreen({ navigationUI: 'hide' }) : e.webkitRequestFullscreen() : document.exitFullscreen ? document.exitFullscreen() : D.webkitExitFullscreen()); return true; } catch { return false; } }
  const vollSetzen = async (v: number) => { unlock(); sfx.click(); vollWahl = v; store('voll', v); $('#vh').hidden = true; const app = alsApp(); if (await vollbild(!!v) || !v || app) { vollUi(); if (v) { if (app && !menu && !paused) toast('Vollbild ist schon an'); } else setTimeout(() => { vollUi(); if (!alsApp()) return; text('#vh', 'Du spielst noch über das alte App-Symbol, das kennt kein Fenster. Lösche es und öffne den Link im Browser.'); $('#vh').hidden = false; if (!menu && !paused) toast('Geht nur im Browser'); }, app ? 0 : 350); return; } vollWahl = 0; store('voll', 0); const t = darfVoll() ? 'Vollbild startet nur, wenn du selbst tippst oder klickst.' : 'Hier ist Vollbild gesperrt. Öffne den Link direkt in Chrome, auf dem iPad in Safari.'; text('#vh', t); $('#vh').hidden = false; if (!menu && !paused) toast('Kein Vollbild möglich'); };
  document.querySelectorAll<HTMLElement>('[data-v]').forEach(e => e.onclick = () => void vollSetzen(+e.dataset.v!)); $('#vb').onclick = () => void vollSetzen(+!istVoll());
  addEventListener('click', e => { const k = (e.target as HTMLElement).closest?.('button'); if (vollWahl && e.isTrusted && k && !k.matches('[data-v],#vb,[data-b]') && !istVoll() && !alsApp()) void vollbild(true); }, true);
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, vollUi); matchMedia('(display-mode: fullscreen)').addEventListener?.('change', vollUi); vollUi();
  if (self === top) { const k = $('#link'), adr = location.origin + location.pathname; k.hidden = false; k.onclick = async () => { sfx.click(); let ok = false; try { await navigator.clipboard.writeText(adr); ok = true; } catch { /* dann zum Abschreiben anzeigen */ } text('#vh', ok ? 'Link kopiert: ' + adr : adr); $('#vh').hidden = false; }; }
  // Bildschirm wach halten: Controller zählen für das Gerät nicht als Bedienung
  let wach: WakeLockSentinel | null = null; const wecken = async () => { try { if (!wach || wach.released) wach = await navigator.wakeLock.request('screen'); } catch {} };
  // Regen an/aus: Licht, Pfützen, Schirme, Ton; Schmetterlinge, Wäsche und Katze bleiben drinnen
  const rain = new Rain(scene); mk.renderOrder = 2;
  function setRegen(v: number) {
    nass = v; world.life.flocken?.(!!v); if (PITCH.schnee) v = 0; // im Winterdorf schneit es statt zu regnen
    WET.on = !!v; rain.group.visible = !!v; setRain(!!v); applyMood(); if (v) rain.sort();
    const L = world.life; L.dry?.forEach(o => o.visible = !v); if (!v && !world.group.userData.shades) return;
    const S: THREE.Object3D[] = world.group.userData.shades ??= [...world.fans.map((f, i) => { const u = umbrella(i); u.position.y -= .12; f.root.add(u); f.root.userData.schirm = u; return u; }), ...(L.walkers ?? []).map((w, i) => { const u = umbrella(i + 1); u.position.y += .32; w.k.root.add(u); return u; })]; S.forEach(u => u.visible = !!v);
  }
  const optUi = () => { $('#ortb b').textContent = PLACES[load('platz', 0, PLACES.length - 1)].name; document.querySelectorAll<HTMLElement>('[data-o]').forEach(e => { const o = OPT[e.dataset.o!]; e.querySelector('b')!.textContent = o[0][o[1]()]; }); }, tonUi = () => { $('#snd').classList.toggle('no', !tonAn); $('#mus').classList.toggle('no', !musicOn); $('#snd').setAttribute('aria-pressed', String(tonAn)); $('#mus').setAttribute('aria-pressed', String(musicOn)); };
  document.querySelectorAll<HTMLElement>('[data-o]').forEach(e => e.onclick = () => { unlock(); const o = OPT[e.dataset.o!]; o[2]((o[1]() + 1) % o[0].length); optUi(); tonUi(); sfx.click(); }); optUi(); tonUi();
  const text = (q: string, t: string) => { const e = $(q); if (e.textContent !== t) e.textContent = t; };
  const toast = (t: string, c = '') => { const e = $('#toast'); e.textContent = t; e.className = ''; void e.offsetWidth; e.className = 'on ' + c; };
  const NAMES = ['', '', '', '', ...FREUNDE.names], KIND = { head: 'Kopfball', volley: 'Volley', bike: 'Fallrückzieher' };
  const goalText = (g: Match['log'][number]) => (g.who ? NAMES[g.who.id] : g.own ? 'Eigentor' : 'Abgestaubt') + (g.kind ? ' · ' + KIND[g.kind] : '');
  const goalList = () => { const u = $('#tore'); u.replaceChildren(...m.log.map(g => { const l = document.createElement('li'), t = Math.floor(g.t); l.className = g.team ? 'o' : ''; l.textContent = `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}  ${goalText(g)}`; return l; })); u.hidden = !m.log.length; };
  // ---------- Karten: Startseite, Neues Spiel, Einstellungen, Hilfe, Pause und Endstand, Turnier, zu zweit
  const SEITEN = ['main', 'neu', 'ein', 'hil', 'pau', 'cupc', 'duo', 'ort', 'liga', 'verein', 'kader', 'handy', 'abgl', 'streit', 'ende'] as const; type Seite = typeof SEITEN[number]; let auf: Seite = 'main', davor: Seite = 'main';
  function geh(s: Seite) { auf = s; for (const q of SEITEN) $('#' + q).hidden = q !== s; $('#card').hidden = false; $('#card').scrollTop = 0; document.body.classList.add('menu'); }
  document.querySelectorAll<HTMLElement>('[data-geh]').forEach(e => e.onclick = () => { unlock(); sfx.click(); const z = e.dataset.geh as Seite | ''; if (z) { davor = auf; $('#vh').hidden = true; geh(z); } else davor === 'main' ? startseite() : geh(davor); });
  const uhr = (t: number) => { const q = Math.ceil(t); return `${q / 60 | 0}:${String(q % 60).padStart(2, '0')}`; };
  /** ein Satz zum gemerkten Spiel */
  const wieSteht = (s: Spielstand) => s.elfer || !s.time ? `Elfmeterschießen${s.elfer ? ' ' + s.elfer.res.map(r => r.reduce((a, b) => a + b, 0)).join(' : ') : ''}` : `${s.score.join(' : ')}, noch ${uhr(s.time)}`;
  const cupStand = () => { const s = gemerkt('lauf'); return s && s.r === cup.r && s.lost === cup.lost ? s : null; };
  function startseite() {
    const f = gemerkt('frei'), c = cupStand(); shelf(); $('#weiter').hidden = !f; if (f) text('#weiter small', `Gegen Orange: ${wieSteht(f)}`);
    $('#cupf').hidden = !c && !cup.running; text('#cupf small', `${cup.team.runde} gegen ${cup.team.name}${c ? ': ' + wieSteht(c) : ''}`); const l = ligaStand(); $('#ligaf').hidden = !l && !liga.running; text('#ligaf small', liga.fertig ? `Saison ${liga.saison}: Platz ${liga.platz}` : `${liga.tag + 1}. Spieltag, ${l ? wieSteht(l) : 'Platz ' + liga.platz}`); text('#cupf span', $('#ligaf').hidden ? 'Turnier fortsetzen' : 'Turnier'); text('#ligaf span', $('#cupf').hidden ? 'Liga fortsetzen' : 'Liga'); const b = ['#weiter', '#cupf', '#ligaf', '#neub'].map(q => $(q)), erst = b.find(e => !e.hidden); b.forEach(e => e.classList.toggle('haupt', e === erst)); geh('main');
  }
  /** Pause (weiter = wahr) oder Endstand */
  const card = (title: string, sub: string, weiter = false) => { text('#pau h1', title); text('#sub', sub); goalList(); $('#go').hidden = $('#pp').hidden = !weiter; $('#raus small').hidden = !weiter || !!zwei; const n = $('#noch'); n.hidden = weiter && (cup.on || liga.on || !!zwei); n.classList.toggle('haupt', !weiter); n.textContent = weiter ? 'Neu starten' : zwei ? 'Revanche!' : 'Nochmal!'; geh('pau'); };
  const hideCard = () => { $('#card').hidden = true; document.body.classList.remove('menu'); };
  const levelUi = () => document.querySelectorAll<HTMLElement>('[data-l]').forEach(e => e.setAttribute('aria-pressed', String(+e.dataset.l! === level))); levelUi();
  document.querySelectorAll<HTMLElement>('[data-l]').forEach(e => e.onclick = () => { level = +e.dataset.l!; levelUi(); store('level', level); });
  const dauerUi = () => document.querySelectorAll<HTMLElement>('[data-d]').forEach(e => e.setAttribute('aria-pressed', String(+e.dataset.d! === load('dauer', 0, 3)))); dauerUi();
  document.querySelectorAll<HTMLElement>('[data-d]').forEach(e => e.onclick = () => { store('dauer', +e.dataset.d!); dauerUi(); });
  // ---------- Turnier
  const cup = new Cup(), liga = new Liga(); let foe: Team = FREUNDE, cere = -1;
  let mein = lesen((() => { try { return localStorage.getItem('kk-team'); } catch { return null; } })()), punkte = ['#35c4b5', '#ff7a54'], ed = -2, edT = 0, edX = 0, ruck = 0; // ed: Umkleide, -2 zu, -1 Trikot, 0..3 Kind
  // Zwei eigene Teams: das freie („Mein Team“) und das der Liga. mein ist immer das, das gerade dran ist
  const speicher = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }; let frei = mein, ligaTeam: Mein | null = speicher('kk-ligateam') ? lesen(speicher('kk-ligateam'), VEREIN) : null, imLiga = false;
  const ablegen = () => { if (imLiga) ligaTeam = mein; else frei = mein; }, nimm = (l: boolean) => { ablegen(); imLiga = l && !!ligaTeam; mein = imLiga ? ligaTeam! : frei; };
  const an: string[] = [];
  const dress = (i: number, l: Look) => { const w = JSON.stringify(l); if (an[i] === w) return; an[i] = w; const o = kids[i], alt = o.root, neu = new Kid(l, true); neu.root.position.copy(alt.position); neu.root.rotation.copy(alt.rotation); neu.root.visible = alt.visible; neu.t = o.t; neu.cheer = o.cheer; o.weg(); scene.remove(alt); kids[i] = neu; scene.add(neu.root); };
  function setFoe(t: Team) { // Trikots, Namen und Farben beider Teams
    foe = t; const k = einkleiden(mein, t); k.looks.forEach((l, i) => { dress(i, l); const [w, st] = i < 4 ? [mein.kinder[i].werte, mein.kinder[i].stark] : k.kann[i - 4]; m.koennen(i, w, st); kids[i].setMass(groesse([...w], st)); NAMES[i] = i < 4 ? mein.kinder[i].name : t.names[i - 4]; }); punkte = [k.ichPunkt, k.foePunkt];
    const st = document.documentElement.style; st.setProperty('--foe', k.foe); st.setProperty('--me', k.ich); text('#gs i', mein.name.toUpperCase()); $('#gs i').classList.toggle('lang', mein.name.length > 9); text('#gs i:last-child', t.kurz);
  }
  const cupSvg = (c: string, d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5H2.5c0 5 2 7 5 7M18 5h3.5c0 5-2 7-5 7" fill="none" stroke="${d}" stroke-width="2.2"/><path d="M5.500 2.500h13c0 8-2 12-5 13v3h3.500v3H7v-3h3.500v-3c-3-1-5-5-5-13z" fill="${c}" stroke="#22303f" stroke-width="1.700" stroke-linejoin="round"/></svg>`;
  const SCHALE = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#d7e0e8" stroke="#22303f" stroke-width="1.7"/><circle cx="12" cy="12" r="6.6" fill="#ffc52e" stroke="#8b9aa8" stroke-width="1.4"/><path d="M12 7.6l1.4 2.8 3 .4-2.200 2.100.5 3-2.700-1.400-2.700 1.400.5-3-2.200-2.100 3-.4z" fill="#fff"/></svg>`;
  const shelf = () => { const e = $('#pokale'); e.hidden = ![...cup.won, liga.titel[0]].some(n => n); e.innerHTML = (liga.titel[0] ? `<span title="Meister">${SCHALE}${liga.titel[0]}</span>` : '') + cup.won.map((n, i) => n ? `<span title="${MEDAL[i].name}">${cupSvg(MEDAL[i].c, MEDAL[i].d)}${n}</span>` : '').join(''); };
  /** Spielstand festhalten: beim Pausieren, Verlassen und alle paar Sekunden. Zu zweit nicht, da gehören die Geräte dazu */
  function sichern() {
    if (menu || zwei || m.auto) return; const p = cup.on ? 'lauf' : liga.on ? 'liga' : 'frei', P = m.pen; if (m.mode === 'end') return merke(p, null);
    merke(p, { v: 1, lv: cup.on || liga.on ? 0 : level, ort, mood, regen: nass, r: cup.on ? cup.r : liga.on ? liga.tag : 0, lost: cup.on ? cup.lost : liga.on ? liga.saison % 100 : 0, score: [...m.score], time: Math.max(0, m.time), dauer: m.dauer, tore: m.log.map(g => ({ ...g, who: g.who ? g.who.id : -1 })), stats: m.stats, elfer: P && { res: P.res, team: P.phase === 'fertig' && !P.over ? 1 - P.team : P.team }, nurElf });
  }
  function fortsetzen(p: 'frei' | 'lauf' | 'liga') { const s = p === 'lauf' ? cupStand() : p === 'liga' ? ligaStand() : gemerkt(p); if (!s) return startseite(); zwei = 0; cup.on = p === 'lauf'; liga.on = p === 'liga'; if (liga.on) { nimm(true); const t = liga.team(); kickoff(t.lv, t, false, s); } else if (cup.on) kickoff(cup.team.lv, cup.team, s.nurElf, s); else { level = s.lv; levelUi(); kickoff(level, FREUNDE, s.nurElf, s); } }
  addEventListener('pagehide', sichern); let merkT = 0;
  function kickoff(lv: number, t: Team, elfer = false, stand?: Spielstand) { unlock(); if (zwei && !womit.every(d => wahl().includes(d))) geraete(); nurElf = elfer; menu = paused = false; void wecken(); legT = 0; cere = -1; trophy.visible = false; document.body.classList.remove('sieg'); if (inReplay) stopReplay(); input.zuteilen(...(zwei ? echte() : ['alles', 'aus'] as [Dev, Dev])); lagen.clear(); document.body.classList.toggle('zwei', !!zwei); document.body.classList.toggle('finger', !!zwei && !input.pulte.some(p => p.dev === 'touch')); document.body.classList.toggle('halb2', input.pulte[0].dev === 'fl'); setFoe(t); const fest = cup.on || liga.on; m.remis = liga.on; setOrt(fest ? t.ort : stand?.ort ?? load('platz', 0, PLACES.length - 1)); mood = fest ? t.mood : stand?.mood ?? load('mood', 1, 3); setRegen(fest ? t.regen : stand?.regen ?? load('regen', 0, 1)); optUi(); rep.clear(); m.replays = true; merkT = 0; m.dauer = DAUERN[load('dauer', 0, 3)]; m.start(lv, zwei); focus.set(0, 0, 0); if (stand) m.weiter(stand); else if (elfer) m.penalties(); $('#goal').className = ''; hideCard(); if (!m.pen) { toast(stand ? 'Weiter geht’s!' : fest ? t.runde + '!' : 'Anstoß!'); } }
  function cupCard(title: string, sub: string, go: string) {
    text('#cupc h1', title); text('#cups', sub); $('#baum').innerHTML = CUP.map((t, i) => `<li class="${i < cup.r ? 'ok' : i === cup.r ? 'jetzt' : ''}" style="--f:${t.farbe}"><i></i><span><small>${t.runde}${t.ort ? ' · ' + PLACES[t.ort].name : ''}${t.regen ? PLACES[t.ort].schnee ? ' · Schneefall' : ' · Regen' : ''}</small>${t.name}${i === cup.r ? `<small>${LEVELS[t.lv].art} · Star: ${t.names[3]}, ${STARK[KANN[einkleiden(mein, t).looks[7].typ!][1]][0]}</small>` : ''}</span><b>${i < cup.r ? cup.res[i] : i === cup.r ? 'Jetzt' : ''}</b></li>`).join('');
    text('#cupgo', go); $('#cupneu').hidden = !cup.running && !cupStand(); text('#cupm', `Im Moment winkt ${MEDAL[Math.min(2, cup.lost)].name}.`); $('#cupp').innerHTML = cupSvg(MEDAL[Math.min(2, cup.lost)].c, MEDAL[Math.min(2, cup.lost)].d); geh('cupc');
  }
  const cupIntro = () => { const c = cupStand(); cupCard('Bolzplatz-Cup', c ? `Angefangen gegen ${cup.team.name}: ${wieSteht(c)}` : cup.running ? `Als Nächstes: ${cup.team.name}` : 'Sechs Siege auf fünf Plätzen bis zum Pokal. Verlierst du, gibt es eine Revanche, aber Gold ist dann weg.', c ? 'Weiterspielen' : 'Anstoß!'); };
  function home() { sichern(); nimm(false); void wach?.release().catch(() => {}); wach = null; cup.on = liga.on = false; siegArt = 'cup'; zwei = 0; input.zuteilen('alles', 'aus'); document.body.classList.remove('zwei', 'finger', 'halb2'); cere = -1; trophy.visible = false; document.body.classList.remove('sieg'); if (inReplay) stopReplay(); rep.clear(); menu = true; paused = false; setFoe(FREUNDE); mood = load('mood', 1, 3); applyMood(); optUi(); m.replays = false; m.log = []; setOrt(load('platz', 0, PLACES.length - 1)); setRegen(load('regen', 0, 1)); optUi(); m.demo(); $('#goal').className = ''; startseite(); }
  // Beenden: Fenster zu. Browser erlauben das nur manchmal, sonst verabschiedet sich das Spiel und ist still
  $('#aus').onclick = () => { sfx.click(); sichern(); for (const h of funk.da) h.schluss(); void vollbild(false).then(() => { try { window.close(); } catch {} setTimeout(() => { if (auf !== 'ende') return; sleep(true); }, 350); }); geh('ende'); };
  $('#endz').onclick = () => { sleep(false); unlock(); sfx.click(); startseite(); };
  let nurElf = false; $('#new').onclick = () => { cup.on = liga.on = false; zwei = 0; kickoff(level, FREUNDE); }; $('#noch').onclick = () => kickoff(level, FREUNDE, nurElf);
  $('#weiter').onclick = () => fortsetzen('frei'); $('#cupf').onclick = () => { unlock(); sfx.click(); frisch('#cupf small', () => { if (cupStand()) return fortsetzen('lauf'); zurueck = 'main'; cupIntro(); }); }; $('#neub').onclick = () => { unlock(); sfx.click(); geh('neu'); }; $('#neuz').onclick = () => { sfx.click(); startseite(); };
  let zurueck: Seite = 'main'; // wohin „Zurück“ aus Turnier und zu zweit führt
  $('#raus').onclick = () => { sfx.click(); home(); };
  $('#elfb').onclick = () => { cup.on = liga.on = false; zwei = 0; kickoff(level, FREUNDE, true); };
  $('#teamb').onclick = () => { unlock(); sfx.click(); home(); umkleide(-1); };
  $('#cupb').onclick = () => { unlock(); sfx.click(); zurueck = 'neu'; cupIntro(); }; $('#cupz').onclick = () => { sfx.click(); const z = zurueck; zurueck = 'main'; home(); geh(z); }; $('#cupneu').onclick = () => { sfx.click(); cup.reset(); merke('lauf', null); cupIntro(); };
  $('#cupgo').onclick = () => { unlock(); frisch('#cupgo', () => { if (cupStand()) return fortsetzen('lauf'); cup.on = true; liga.on = false; zwei = 0; kickoff(cup.team.lv, cup.team); }); };
  $('#nochmal').onclick = () => { sfx.click(); const l = siegArt === 'liga'; home(); l ? ligaIntro() : cupIntro(); }; $('#heim').onclick = () => { sfx.click(); home(); };
  function cupEnd(a: number, b: number) {
    const t = cup.team, w = cup.result(a, b, m.pen ? ' n. E.' : ''); if (w === 'pokal') return ceremony();
    if (w === 'weiter') { sfx.fanfare(); cupCard(cup.team.runde + '!', `${a} : ${b} gegen ${t.name}. Jetzt wartet: ${cup.team.name}`, 'Anstoß!'); } else cupCard('Knapp daneben', `${a} : ${b} gegen ${t.name}. Kopf hoch, ihr dürft noch mal ran!`, 'Revanche!');
  }
  // ---------- Liga
  let siegArt: 'cup' | 'liga' = 'cup', loeschen = false, vonV: Seite = 'liga'; const DE = document.documentElement.style; DE.setProperty('--plaetze', `url(${PLAETZE})`); DE.setProperty('--kader', `url(${KADERBILD})`); DE.setProperty('--kinder', `url(${LIGAKINDER})`);
  const pb = (e: HTMLElement, i: number) => e.style.backgroundPosition = `${i % 3 * 50}% ${(i / 3 | 0) * 25}%`, vName = (i: number) => i ? VEREINE[i - 1].name : mein.name;
  const ligaStand = () => { const s = gemerkt('liga'); return s && !liga.fertig && s.r === liga.tag && s.lost === liga.saison % 100 ? s : null; };
  /** Tabelle und nächstes Spiel; nach = gerade gespielt, dann mit den anderen Ergebnissen */
  function ligaCard(title: string, sub: string, nach = false) {
    nimm(true); const t = liga.team(), s = ligaStand(), { gegner } = liga.spiel, ende = liga.fertig; loeschen = false; text('#liga h1', title); text('#ligas', sub); text('#ligago', ende ? 'Neue Saison' : s ? 'Weiterspielen' : 'Anstoß!'); $('#liganeu').hidden = ende || !liga.running && !s; text('#liganeu', 'Neu beginnen'); $('#ligag').hidden = ende;
    pb($('#ligag .pb'), t.ort); $('#ligag').style.setProperty('--f', t.farbe); const k = $('#ligag').querySelectorAll('small'); k[0].textContent = `${liga.tag + 1}. Spieltag, ${t.runde}`; text('#ligag b', t.name); k[1].textContent = `${PLACES[t.ort].name}${t.regen ? ', Regen' : ''}. ${LEVELS[t.lv].art}`;
    const u = $('#lerg'); u.hidden = !nach; if (nach) u.innerHTML = paarungen(liga.tag - 1, liga.saison).slice(1).map(([a, b], i) => `<li><span>${vName(a)}</span><b>${liga.erg[liga.tag - 1][i + 1].join(' : ')}</b><span>${vName(b)}</span></li>`).join('');
    $('#tab').replaceChildren(...liga.tabelle().map((z, i) => { const b = document.createElement('button'), f = z.i ? VEREINE[z.i - 1].farbe : FARBEN[mein.trikot][1], c = (k: string, v: string | number, tag = 'span') => { const e = document.createElement(tag); if (k) e.className = k; e.textContent = String(v); return e; }; b.className = z.i ? !ende && z.i === gegner ? 'geg' : '' : 'ich'; b.style.setProperty('--f', String(f)); b.append(c('', i + 1, 'b'), c('', '', 'i'), c('nm', vName(z.i)), c('sp', z.sp), c('tr', `${z.t}:${z.g}`), c('', z.p, 'b')); b.setAttribute('aria-label', `Platz ${i + 1}: ${vName(z.i)}, ${z.p} Punkte`); b.onclick = () => { sfx.click(); z.i ? verein(z.i) : kader(); }; return b; })); geh('liga');
  }
  const ligaIntro = () => { const s = ligaStand(); if (!ligaTeam && !s && !liga.running) return kader(); ligaCard(liga.fertig ? `Saison ${liga.saison}` : 'Bolzplatz-Liga', liga.fertig ? `Geschafft! Ihr seid auf Platz ${liga.platz}.` : s ? `Angefangen: ${wieSteht(s)}` : liga.running ? `Saison ${liga.saison}, ihr seid auf Platz ${liga.platz}` : `Saison ${liga.saison}: zehn Teams, jedes auf seinem eigenen Bolzplatz, mit Hin- und Rückspiel. Tippe ein Team an, um es kennenzulernen.`); };
  // ---------- Liga-Team: Name und vier Kinder aus dem Kader
  let wahlK: (Kind | null)[] = [null, null, null, null], platzK = 0, zeigK = 0; const ROLLE = ['Tor', 'Feld', 'Feld', 'Feld'];
  /** Kleines Bild eines Kindes, wie es gerade aussieht */
  function portrait(l: Look) {
    const N = 116, t = new THREE.WebGLRenderTarget(N, N, { samples: 4 }), s = new THREE.Scene(), k = new Kid(l, true), c = new THREE.PerspectiveCamera(4.9, 1, 1, 20), px = new Uint8Array(N * N * 4), e = document.createElement('canvas'); k.root.rotation.y = .3; k.update(1 / 60, 0, 0, 0, 0); s.add(k.root); c.position.set(0, 1.33, 8); c.lookAt(0, 1.33, 0); c.updateMatrixWorld();
    const alt = R.getClearAlpha(), F = R.getClearColor(new THREE.Color()); R.setClearColor(0, 0); R.setRenderTarget(t); R.clear(); R.render(s, c); R.readRenderTargetPixels(t, 0, 0, N, N, px); R.setRenderTarget(null); R.setClearColor(F, alt); k.weg(); t.dispose(); e.width = e.height = N; const g = e.getContext('2d')!, d = g.createImageData(N, N); for (let y = 0; y < N; y++) d.data.set(px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); g.putImageData(d, 0, 0); return e;
  }
  function kader() { nimm(true); wahlK = ligaTeam ? structuredClone(ligaTeam.kinder) : [null, null, null, null]; platzK = 0; zeigK = -1; ($('#kn') as HTMLInputElement).value = ligaTeam?.name ?? ''; geh('kader'); kaderUi(); }
  const vollK = () => wahlK.every(k => k);
  function kaderUi() {
    const T = ligaTeam ?? frei; $('#ks').replaceChildren(...wahlK.map((k, i) => { const b = document.createElement('button'), s = document.createElement('small'), leer = document.createElement('i'); leer.textContent = '?'; s.textContent = ROLLE[i]; b.append(k ? portrait(tragen(T, k, i)) : leer, k ? k.name : 'Wer?', s); b.setAttribute('aria-pressed', String(i === platzK)); b.onclick = () => { sfx.click(); platzK = i; zeigK = -1; kaderUi(); ($('#ks').children[i] as HTMLElement).focus({ preventScroll: true }); }; return b; }));
    $('#kpool').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(wahlK.some(k => k?.kid === i)))); const k = zeigK >= 0 ? holen(zeigK) : wahlK[platzK], I = $('#ki'), n = wahlK.filter(q => !q).length; I.replaceChildren(); const kopf = document.createElement('span'), B = document.createElement('b');
    if (k) { B.textContent = `${k.name}, ${STARK[k.stark][0]}`; kopf.append(B, ` ${STARK[k.stark][1]}`); const d = document.createElement('div'); d.innerHTML = WERTE.map(([w], j) => `<span>${w}</span><u style="--w:${k.werte[j] * 20}%;--c:${k.werte[j] >= 4 ? '#4fb06a' : k.werte[j] < 2 ? '#e8694a' : '#ffc931'}"></u>`).join(''); I.append(kopf, d); if (n) { const h = document.createElement('span'); h.textContent = !wahlK[0] ? 'Wer geht ins Tor?' : `Noch ${n} ${n > 1 ? 'Kinder' : 'Kind'} fürs Feld`; I.append(h); } }
    else { B.textContent = platzK ? 'Wer spielt im Feld?' : 'Wer geht ins Tor?'; kopf.append(B, platzK ? ' Tippe ein Kind an.' : ' Tippe ein Kind an. Eine gute Abwehr hält mehr Bälle.'); I.append(kopf); }
    for (const q of ['#kgo', '#kt']) $(q).classList.toggle('zu', !vollK());
  }
  $('#kpool').append(...KADER.map((k, i) => { const b = document.createElement('button'), e = document.createElement('i'); e.style.backgroundPosition = `${i % 5 * 25}% ${(i / 5 | 0) * 100 / 3}%`; b.append(e, k.name); b.setAttribute('aria-label', `${k.name}, ${STARK[k.stark][0]}`); b.onclick = () => {
    sfx.click(); const da = wahlK.findIndex(q => q?.kid === i); zeigK = i; if (da >= 0) { if (da !== platzK) { [wahlK[da], wahlK[platzK]] = [wahlK[platzK], wahlK[da]]; } } else { const neu = holen(i); while (wahlK.some((q, j) => q && j !== platzK && q.nr === neu.nr)) neu.nr = neu.nr % 99 + 1; wahlK[platzK] = neu; } const l = wahlK.findIndex(q => !q); if (l >= 0) platzK = l; kaderUi(); }; return b; }));
  /** Übernehmen: aus der Auswahl wird das Liga-Team */
  function gruenden() {
    if (!vollK()) { zeigK = -1; platzK = wahlK.findIndex(q => !q); kaderUi(); return false; } const n = $('#kn') as HTMLInputElement; ligaTeam = { ...(ligaTeam ?? structuredClone(frei)), name: sauber(n.value, ligaTeam?.name ?? ligaName(), VEREIN), kinder: wahlK as Kind[] }; if (imLiga) mein = ligaTeam; try { localStorage.setItem('kk-ligateam', JSON.stringify(ligaTeam)); } catch {} nimm2(); return true;
  }
  const nimm2 = () => { imLiga = true; mein = ligaTeam!; };
  $('#kn').onkeydown = e => { if (e.key === 'Enter') $('#kn').blur(); }; $('#ligat').onclick = () => { unlock(); sfx.click(); kader(); };
  $('#kgo').onclick = () => { unlock(); sfx.click(); if (gruenden()) ligaIntro(); };
  $('#kz').onclick = () => { sfx.click(); if (ligaTeam || liga.running || ligaStand()) return ligaIntro(); $('#ligaz').click(); };
  $('#kw').onclick = () => { sfx.click(); const n = $('#kn') as HTMLInputElement, tor = [0, 1, 2, 3], feld = KADER.map((_, i) => i).slice(4).sort(() => Math.random() - .5); wahlK = [tor[Math.random() * 4 | 0], ...feld.slice(0, 3)].map(holen); n.value = ligaName(); zeigK = -1; platzK = 0; kaderUi(); };
  $('#kt').onclick = () => { sfx.click(); if (!gruenden()) return; home(); nimm(true); setFoe(FREUNDE); umkleide(-1); };
  function verein(i: number) {
    const v = VEREINE[i - 1], w = schnitt(v); $('#verein').style.setProperty('--f', v.farbe); pb($('#verein .pb'), v.ort); text('#verein h1', v.name); text('#vt', v.text); $('#vs').innerHTML = `<span><b>Zu Hause</b> ${PLACES[v.ort].name}</span><span><b>Stark</b> ${v.stark}</span><span><b class="sw">Schwach</b> ${v.schwach}</span>`;
    $('#vw').innerHTML = WERTE.map(([n], j) => `<span>${n}</span><u style="--w:${Math.round(w[j] * 20)}%;--c:${w[j] >= 3.8 ? '#4fb06a' : w[j] <= 2.1 ? '#e8694a' : '#ffc931'}"></u>`).join('');
    $('#vk').innerHTML = v.eigene.map((e, j) => { const n = (i - 1) * 4 + j; return `<div><i style="background-position:${n % 6 * 20}% ${(n / 6 | 0) * 20}%"></i><span><b>${e.name}</b><small>${j ? 'Nummer ' + e.nr : 'Im Tor'}<br>${STARK[e.stark][0]}</small></span></div>`; }).join(''); geh('verein');
  }
  function ligaEnd(a: number, b: number) {
    const t = liga.team(), alt = liga.running ? liga.platz : 0; liga.spielen(a, b, m.dauer / 120); merke('liga', null); const p = liga.platz; if (a > b) sfx.fanfare();
    if (liga.fertig && p < 4) { siegArt = 'liga'; return ceremony(MEDAL[p - 1], ['Meister!', 'Vizemeister!', 'Dritter Platz!'][p - 1], `Saison ${liga.saison}: ${liga.tabelle()[p - 1].p} Punkte. ${['Der Bolzplatz steht kopf!', 'Ganz knapp dran!', 'Das gibt einen Pokal!'][p - 1]}`, 'Zur Tabelle'); }
    ligaCard(a > b ? 'Gewonnen!' : a === b ? 'Unentschieden' : 'Verloren', `${a} : ${b} gegen ${t.name}. ${liga.fertig ? `Die Saison ist vorbei, ihr seid Platz ${p}.` : alt && p < alt ? `Ihr klettert auf Platz ${p}!` : `Ihr seid auf Platz ${p}.`}`, true);
  }
  $('#ligab').onclick = () => { unlock(); sfx.click(); zurueck = 'neu'; ligaIntro(); }; $('#ligaf').onclick = () => { unlock(); sfx.click(); frisch('#ligaf small', () => { if (ligaStand()) return fortsetzen('liga'); zurueck = 'main'; ligaIntro(); }); }; $('#ligag').onclick = () => { sfx.click(); verein(liga.spiel.gegner); }; $('#vz').onclick = () => { sfx.click(); geh('liga'); };
  $('#ligaz').onclick = () => { sfx.click(); const z = zurueck; zurueck = 'main'; home(); geh(z); }; $('#liganeu').onclick = () => { sfx.click(); if (!loeschen) { loeschen = true; return text('#liganeu', 'Wirklich alles?'); } liga.neu(); merke('liga', null); ligaIntro(); };
  $('#ligago').onclick = () => { unlock(); frisch('#ligago', () => { if (ligaStand()) return fortsetzen('liga'); if (liga.fertig) { sfx.click(); liga.neu(); return ligaIntro(); } nimm(true); liga.on = true; cup.on = false; zwei = 0; const t = liga.team(); kickoff(t.lv, t); }); };
  // Platz aussuchen: kleine Bilder aller Plätze
  $('#orte').append(...PLACES.map((q, i) => { const b = document.createElement('button'), e = document.createElement('i'); e.className = 'pb'; pb(e, i); b.dataset.p = String(i); b.append(e, q.name); b.onclick = () => { sfx.click(); OPT.platz[2](i); optUi(); geh('neu'); }; return b; }));
  $('#ortb').onclick = () => { unlock(); sfx.click(); document.querySelectorAll<HTMLElement>('#orte button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === ort))); geh('ort'); }; $('#ortz').onclick = () => { sfx.click(); geh('neu'); };
  // Pokal: gedrehter Kelch mit zwei Henkeln und Stern
  const trophy = new THREE.Group(); trophy.visible = false; scene.add(trophy);
  function ceremony(q = MEDAL[cup.medal], titel = q.name + 'pokal!', satz = q.text, knopf = 'Neues Turnier') {
    for (const c of [...trophy.children] as THREE.Mesh[]) { c.geometry.dispose(); (c.material as THREE.Material).dispose(); trophy.remove(c); }
    const tint = (g: THREE.BufferGeometry, c: string) => { const n = (g.index ? g.toNonIndexed() : g), k = new THREE.Color(c); n.deleteAttribute('uv'); n.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n.attributes.position.count }, () => [k.r, k.g, k.b]).flat(), 3)); return n; };
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .028 : .065, a = i * Math.PI / 5; star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
    const g = mergeGeometries([tint(new THREE.LatheGeometry([[0, .13], [.035, .13], [.03, .2], [.045, .23], [.11, .27], [.165, .36], [.185, .5], [.2, .52], [.185, .53], [.165, .5], [.13, .36], [0, .3]].map(([x, y]) => new THREE.Vector2(x, y)), 26), q.c), tint(new THREE.CylinderGeometry(.1, .125, .13, 20).translate(0, .065, 0), '#4a2f2a'), ...[1, -1].map(s => tint(new THREE.TorusGeometry(.085, .017, 8, 18, Math.PI * 1.15).rotateZ(-Math.PI * .57).scale(s, 1.1, 1).translate(s * .165, .4, 0), q.d)), tint(new THREE.ExtrudeGeometry(star, { depth: .02, bevelEnabled: false }).translate(0, .41, .165), '#fff6d8')])!;
    trophy.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, vertexShader: `varying vec3 n, c, v; void main(){ c=color; n=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); v=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `varying vec3 n, c, v; void main(){ vec3 q=normalize(n); if(dot(q,v)<0.) q=-q; float l=dot(q,normalize(vec3(-.5,.7,.6))), b=smoothstep(-.1,.0,l)*.5+smoothstep(.5,.6,l)*.5, s=smoothstep(.93,.95,dot(q,normalize(normalize(vec3(-.5,.7,.6))+v))); gl_FragColor=vec4(mix(c*vec3(.62,.55,.62),c*1.06,b)+s*.5,1.); }` })), new THREE.Mesh(g, flatShadow())); trophy.children.forEach(c => c.frustumCulled = false); trophy.visible = true; cere = 0; for (const p of m.pl) { p.air = null; p.slide = p.diveT = -1; p.fall = 0; }
    $('#goal').className = ''; $('#toast').className = ''; document.body.classList.add('sieg'); text('#sieg h1', titel); text('#siegt', satz); text('#nochmal', knopf); sfx.fanfare(); sfx.goal(true); buzz([60, 40, 60, 40, 200]);
  }
  const hL = new V3(), hR = new V3();
  const ss01 = (x: number) => smoothstep(x, 0, 1);
  function ceremonyTick(dt: number) { // Mannschaft jubelt am Mittelkreis, das vorderste Kind hält den Pokal
    cam.near = .3; const o = cere; cere += dt; if (Math.floor(o / 5) !== Math.floor(cere / 5)) sfx.goal(true);
    kids.forEach((k, i) => { const me = i < 4, x = [-.95, .95, 0, -1.75][i], z = [-.35, -.35, .25, -.75][i]; k.air = k.slide = k.dive = k.fall = k.hold = k.trick = k.fooled = k.tor = k.fang = k.brust = k.bereit = 0; k.touch = k.kickT = -1; k.griff = i === 2 ? 1 : 0; if (i === 2) { const h = ss01(Math.sin(cere * 1.5) * .9 + .5); k.griffY = .9 + h * .1; k.griffZ = .29 + h * .03; k.griffW = .215; } k.pose = haltung(i === 2 ? 'freude' : reihum(cere, i), cere, i); if (me && i !== 2) k.pose.blick = [.45, -.45, 0, .5][i] * smoothstep(Math.sin(cere * .9 + i), .2, .8); k.cheer = lerp(k.cheer, me ? i === 2 ? .5 : 1 : 0, 1 - Math.exp(-dt * 6)); k.sad = lerp(k.sad, 0, 1 - Math.exp(-dt * 5)); if (me) k.root.position.set(x, 0, z); else k.root.position.set(-3.6 - (i - 4) * .85, 0, -3.2 - (i % 2) * .5); k.root.rotation.y = me ? Math.sin(cere * .3) * .3 : .5; k.update(dt, 0, 0, 0, 0); });
    // Der Pokal hängt an den Händen: beide fassen ihn an den Henkeln, der Stern zeigt nach vorn
    const c = kids[2]; c.root.updateMatrixWorld(true); hL.set(0, -.205, .005).applyMatrix4(c.bones[6].matrixWorld); hR.set(0, -.205, .005).applyMatrix4(c.bones[8].matrixWorld); const gr = .96; trophy.position.lerpVectors(hL, hR, .5); trophy.position.y -= .4 * gr; trophy.rotation.set(0, c.root.rotation.y, Math.atan2(hR.y - hL.y, hL.distanceTo(hR)) * .6); trophy.scale.setScalar(gr);
    if (frame % 2 === 0) for (let i = 0; i < 2; i++) { const q = parts[pi]; q.p.set((Math.random() - .5) * 6, 3 + Math.random() * 1.6, (Math.random() - .5) * 4); q.v.set((Math.random() - .5) * 1.4, .4, (Math.random() - .5) * 1.4); q.g = 2.6; q.l = 1.15; q.s = 1 + Math.random(); q.r = Math.random() * 6; q.w = (Math.random() - .5) * 14; pm.setColorAt(pi, tmpC.set(['#ffc931', '#2fd0b9', '#ec5a3a', '#fff8dc', '#f277a6'][Math.random() * 5 | 0])); pi = (pi + 1) % PN; } pm.instanceColor!.needsUpdate = true;
    ballMesh.position.set(-.55, BALL_R, 1.15); ballSh.position.copy(ballMesh.position); ring.visible = mk.visible = aimRing.visible = aimRing2.visible = false; focus.set(0, 0, 0);
    const port = cam.aspect < 1, an = Math.sin(cere * .28) * .42, D = lerp(port ? 11 : 8.5, port ? 7.6 : 5.6, smoothstep(cere, 0, 2.2)); look.set(port ? 0 : 1.25 * Math.cos(an), port ? .75 : .95, port ? 0 : -1.25 * Math.sin(an)); cam.fov = 34; cam.position.set(look.x + Math.sin(an) * D, 1.5, look.z + Math.cos(an) * D); cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  $('#go').onclick = () => { unlock(); paused = false; hideCard(); };
  const pause = () => { if (menu || paused || m.mode === 'end') return; paused = true; sichern(); card('Pause', `${m.score[0]} : ${m.score[1]}${fps ? ` · ${fps} Bilder pro Sekunde` : ''}`, true); }; $('#pause').onclick = pause;
  document.addEventListener('visibilitychange', () => { last = performance.now(); sleep(document.hidden); if (!document.hidden && !menu) void wecken(); if (document.hidden) pause(); });

  const n0 = new V3(), up = new V3(0, 0, 0);
  const AIRT = { head: 'Kopfball!', volley: 'Volley!', bike: 'Fallrückzieher!' }; let bullet = 0;
  const drall = (p: Player) => p.kick && p.kick.dir !== null ? Math.atan2(Math.sin(p.kick.dir - p.head), Math.cos(p.kick.dir - p.head)) : 0; // Ballrichtung zum Körper
  const volk = new Publikum(), jubel = new Jubel(kids);
  function events() {
    for (const e of m.ev.splice(0)) { if (!menu && m.mode !== 'banner') rep.event(m.clock, e); von(e.p ? (e.p.x - focus.x) / 12 : 0); effect(e); von(0); }
  }
  let knapp = -9; // Schuss knapp vorbei: ein Raunen am Rand, einmal je Schuss
  function raunen() { const b = m.ball, d = m.clock - m.shotClock; if (menu || m.mode !== 'play' && m.mode !== 'aus' || knapp === m.shotClock || d < .1 || d > 1.8 || b.in || Math.abs(b.p.x) < PITCH.x || Math.abs(b.p.z) > PITCH.goalW + 2) return; knapp = m.shotClock; sfx.ooh(); volk.reagiere('knapp', m.shooter?.team ?? 0); if (Math.random() < .5) sfx.klatschen(2, 1.2, .22); }
  let schluss = 0, nachher: (() => void) | null = null; // kurz nach dem Abpfiff kommt die Karte
  function effect(e: Ev, again = false) {
    { const t = e.who?.team ?? 0; if (e.t === 'goal' || again && e.t === 'net') volk.reagiere('tor', m.scorer); else if (!again) { if (e.t === 'save') volk.reagiere('parade', t); else if (e.t === 'post') volk.reagiere('knapp', m.shooter?.team ?? 0); else if (e.t === 'air' || e.t === 'trick' && e.ok) volk.reagiere('schoen'); else if (e.t === 'elfer' && e.who) volk.reagiere(e.ok ? 'tor' : 'knapp', t); else if (e.t === 'end') volk.reagiere('ende', m.final[0] >= m.final[1] ? 0 : 1); } }
    { const p = e.p ?? up, w = e.pow ?? 0, near = Math.abs(p.x - focus.x) < 14; if (again && ['goal', 'end', 'kick', 'aus', 'ruhe', 'anstoss'].includes(e.t)) return;
      if (!again) { const t = e.t; if (t === 'kick') rumms(.35 + w * .4, .5, 130, e.mensch); else if (t === 'pass' && e.who) rumms(0, .3, 45, e.mensch); else if (t === 'tackle') rumms(.6, .4, 150); else if (t === 'rangel') rumms(.2, .35, 90); else if (t === 'save') rumms(.5, .5, 160); else if (t === 'post') rumms(.9, .6, 220); else if (t === 'goal') rumms(1, .8, 600); else if (t === 'elfer' && e.who) rumms(e.ok ? .9 : .3, .5, e.ok ? 400 : 180); }
      if (WET.on && ['slide', 'tackle', 'dash', 'trick'].includes(e.t) && puddle(p.x, p.z) > 0) { sfx.splash(8); rain.ripple(p.x, p.z); puff(n0.set(p.x, .06, p.z), 16, 3.2, 'water'); }
      if (e.t === 'air' && e.air) { if (e.air === 'head') sfx.kopf(); if (!again) { sfx.klatschen(3, 1.6); toast(AIRT[e.air], e.who?.team ? 'o' : ''); if (e.air === 'bike') bullet = .55; } puff(p, 14, 3.4, 'star'); shake = again ? 0 : .14; }
      else if (e.t === 'trick' && e.who) { if (e.trick !== 'step') { const k = kids[e.who.id]; if (!again) k.kick(0, .2, e.trick === 'lob' ? 'chip' : 'pass', Math.max(0, Kid.trefft('chip') - (e.trick === 'lob' ? .12 : .1))); } if (!again && near) { if (e.who.team === 0 || e.ok) toast(e.trick === 'step' ? 'Übersteiger!' : e.trick === 'tunnel' ? e.ok ? 'Tunnel!' : 'Beine zu!' : 'Lupfer!', e.who.team ? 'o' : ''); sfx.trick(); if (e.ok && e.trick !== 'step') sfx.klatschen(2, 1.3, .24); if (e.who.team === 0 && e.ok) buzz(18); } puff(n0.set(p.x, .06, p.z), 7, 2, 'grass'); }
      else if (e.t === 'aus') { if (!menu) { sfx.whistle(1); toast(e.still === 'ecke' ? 'Ecke!' : e.still === 'abstoss' ? 'Abstoß' : 'Einwurf', e.pow ? 'o' : ''); if (e.still === 'ecke') sfx.klatschen(3, 1.5, .24); } }
      else if (e.t === 'anstoss') { if (!e.pow) { rep.clear(); fokus(); if (!zwei) weite = 1; } else if (!menu) { sfx.whistle(1); if (m.score[0] + m.score[1]) toast('Anstoß!', m.attacking ? '' : 'o'); } }
      else if (e.t === 'ruhe') { rep.clear(); fokus(); }
      else if (e.t === 'wurf') sfx.pass(.35);
      else if (e.t === 'kick' && e.who) kids[e.who.id].kick(e.who.wurf ? 1 : 0, w, e.art ?? 'schuss', e.art === 'pass' || e.art === 'chip' ? Kid.trefft(e.art) - TREFF.pass : 0, m.mode === 'pen' ? 0 : drall(e.who));
      else if (e.t === 'pass') { if (w > 1) sfx.kick(w - 1); else sfx.pass(w); if (w > 1) shake = .03 + (w - 1) * .15; puff(n0.set(p.x, .08, p.z), w > 1 ? 18 : 6, 2 + w, 'grass', e.v); }
      else if (e.t === 'step') { if (near) sfx.touch(); if (w > .4) puff(n0.set(p.x, .06, p.z), 3, 1.4, 'grass'); }
      else if (e.t === 'touch') sfx.touch(); else if (e.t === 'bounce') { sfx.bounce(w); if (w > 4) puff(n0.set(p.x, .05, p.z), 5, 1.6, 'grass'); }
      else if (e.t === 'splash') { if (near) sfx.splash(w); rain.ripple(p.x, p.z); puff(n0.set(p.x, .06, p.z), Math.min(14, 3 + w), 1.4 + w * .22, 'water', e.v); }
      else if (e.t === 'wall') { if (near) sfx.wall(w); if (w > 6) { shake = Math.max(shake, .02 + w * .002); puff(n0.set(p.x, Math.max(.1, p.y), p.z), 6, 2.2, 'grass'); } }
      else if (e.t === 'post') { sfx.post(); if (!again) { sfx.ooh(); knapp = m.shotClock; } shake = .16; puff(p, 9, 3, 'star'); if (!again) toast('Alu!'); } else if (e.t === 'net') { sfx.net(); $('#toast').className = ''; puff(p, 26, 4.5, 'star'); }
      else if (e.t === 'tackle') { sfx.tackle(); puff(n0.set(p.x, .1, p.z), 12, 3, 'grass'); shake = .05; } else if (e.t === 'rangel') { sfx.touch(); puff(n0.set(p.x, .06, p.z), 7, 1.8, 'grass'); } else if (e.t === 'slide') { sfx.slide(); puff(n0.set(p.x, .06, p.z), 16, 3, 'grass'); } else if (e.t === 'dash') { sfx.dash(); puff(n0.set(p.x, .05, p.z), 9, 2.4, 'grass'); }
      else if (e.t === 'save') { sfx.save(); if (!again) sfx.klatschen(3, 1.7); shake = .08; puff(p, 8, 2.5, 'star'); if (!again) { toast('Parade!', e.who?.team ? 'o' : ''); buzz(25); } }
      else if (e.t === 'goal' && !menu) { $('#goal').className = 'on' + (m.scorer ? ' o' : ''); text('#gw', goalText(m.log[m.log.length - 1])); text('#gs span', `${m.score[0]} – ${m.score[1]}`); sfx.goal(m.scorer === 0 || zwei === 1); buzz(m.scorer && zwei !== 1 ? 60 : [40, 50, 40, 50, 120]); focus.set(clamp(jubel.blick.x, 4 - PITCH.x, PITCH.x - 4), 0, clamp(jubel.blick.z, PITCH.fz[0], PITCH.fz[1])); }
      else if (e.t === 'elfer' && e.pow) { sfx.whistle(2); toast('Elfmeterschießen!'); rep.clear(); }
      else if (e.t === 'elfer') { const o = e.who!.team ? 'o' : ''; if (e.ok) { sfx.goal(!e.who!.team || zwei === 1); toast('Tor!', o); buzz(e.who!.team ? 40 : [40, 40, 90]); } else if (!['Parade!', 'Alu!'].includes($('#toast').textContent!) || !$('#toast').className) { sfx.ooh(); toast('Daneben!', o); } }
      else if (e.t === 'end' && !menu) { sichern(); sfx.whistle(3); sfx.klatschen(5, 4, .3); const [a, b] = m.final, s = m.stats, ne = m.pen ? ' n. E.' : ''; $('#goal').className = ''; schluss = zwei === 1 || a > b ? 6.4 : 3; if (cup.on) { nachher = () => { if (cere < 0) cupEnd(a, b); }; return; } if (liga.on) { nachher = () => { if (cere < 0) ligaEnd(a, b); }; return; } const pc = (t: number) => s.pass[t] ? Math.round(s.ok[t] / s.pass[t] * 100) : 0; nachher = () => card(zwei === 1 ? (a > b ? mein.name : foe.name) + ' gewinnt!' : a > b ? 'Gewonnen!' : 'Verloren', m.pen && !m.score[0] && !m.score[1] ? `Elfmeterschießen ${a} : ${b}` : `${a} : ${b}${ne} · Schüsse ${s.shot[0]} : ${s.shot[1]} · Passquote ${pc(0)} % : ${pc(1)} % · Tricks ${s.trick[0]} : ${s.trick[1]}`); }
    }
  }
  // ---------- Camcorder
  let inReplay = false, endT = -1;
  function startReplay() {
    if (repMode === 2 || repMode === 1 && m.scorer === 1 && zwei !== 1 || !rep.start(m)) { rep.clear(); return m.resume(); } inReplay = true; volk.reagiere('ruhig'); endT = -1; $('#goal').className = '';
    const g = $('#bk') as HTMLCanvasElement; g.width = 160; g.height = Math.round(160 * innerHeight / innerWidth); cam.position.set(-7, 1.7, 3); cam.fov = 60; cam.lookAt(-7.5, .1, -3); cam.updateProjectionMatrix(); draw(); g.getContext('2d')!.drawImage(canvas, 0, 0, g.width, g.height); // unscharfer Park hinter der Kamera
    document.body.classList.add('rep'); $('#lcd').prepend(canvas); resize(); sfx.click();
  }
  function stopReplay() { inReplay = false; document.body.classList.remove('rep'); HOME.prepend(canvas); resize(); for (const g of goals) { g.load(null); g.rebuild(); } focus.set(0, 0, 0); }
  /** Jubel nach Tor oder Schlusspfiff, der sich überspringen lässt */
  const feier = () => !menu && !paused && !inReplay && cere < 0 && ed === -2 && (m.mode === 'banner' || m.mode === 'end' && !!nachher) && m.modeT > .9;
  const skip = () => { if (feier()) { sfx.click(); if (m.mode === 'end') schluss = 0; else m.modeT = 99; return; } if (!inReplay) return; sfx.click(); stopReplay(); rep.clear(); m.resume(); };
  canvas.addEventListener('pointerdown', () => { if (feier()) skip(); }); addEventListener('keydown', e => { if (!e.repeat && (e.code === 'Enter' || e.code === 'Space') && document.activeElement !== $('#skip') && (feier() ? m.modeT > 1.3 : inReplay && !paused && navT > .6)) { e.preventDefault(); skip(); } }); $('#skip').onclick = skip; $('#kf').onclick = skip; $('#kr').onclick = () => { sfx.click(); rep.again(); endT = -1; }; $('#kp').onclick = () => { sfx.click(); rep.paused = !rep.paused; };
  function replayTick(dt: number) {
    const end = rep.update(dt, e => effect(e, true)); if (end) { if (endT < 0) endT = 0; endT += dt; if (endT > .9) { stopReplay(); rep.clear(); m.resume(); return; } }
    rep.camera(cam, dt, look); cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); focus.set(look.x, 0, look.z);
    text('#spd', rep.label); text('#rec', rep.paused ? '❚❚ PAUSE' : '▶ REPLAY'); $('#kp').classList.toggle('in', !rep.paused); const u = clamp((rep.t - rep.t0) / (rep.t1 - rep.t0), 0, 1); $('#tl i').style.left = u * 100 + '%'; $('#zm i').style.left = (rep.cut ? 30 : 62) + '%'; const el = Math.max(0, Math.floor(m.dauer - m.time - (rep.t1 - rep.t))); text('#sp', `SP ${String(el / 60 | 0).padStart(2, '0')}:${String(el % 60).padStart(2, '0')}`);
  }

  /** Was kann dieser Mensch gerade tun? ball = angreifen, ruhe = nur Pässe (Einwurf, Ecke), tor = er führt den Torwart mit Ball, frei = ein anderer Mensch führt ihn, warte = Gegner legt sich den Ball zurecht, abw = verteidigen */
  type Lage = 'ball' | 'ruhe' | 'tor' | 'frei' | 'warte' | 'abw' | 'elf';
  const lage = (s: Seat | undefined): Lage => { const t = s?.team ?? 0; return m.mode === 'pen' ? 'elf' : m.anstoss ? m.anstoss.who.team === t ? 'ruhe' : 'warte' : m.still ? m.still.who.team === t ? 'ruhe' : 'warte' : !m.att(t) ? 'abw' : m.owner?.gk ? s && s.ctl !== m.owner ? 'frei' : 'tor' : 'ball'; };
  /** Beschriftung je Lage; was fehlt, wird ausgeblendet */
  const LAB: Record<Lage, Partial<Record<Btn, [string, string?]>>> = {
    ball: { pass: ['PASS'], thru: ['STEIL', 'Pass'], chip: ['FLANKE'], shoot: ['FLACH', 'Schuss'], high: ['HOCH', 'Schuss'], trick: ['TRICK'] }, ruhe: { pass: ['PASS'], chip: ['WEIT'] }, tor: { pass: ['KURZ', 'Wurf'], chip: ['WEIT', 'Wurf'], shoot: ['ABSTOSS', 'halten'] }, frei: { dash: ['SPRINT'] }, warte: { chip: ['WECHSEL'] },
    abw: { pass: ['HILFE'], thru: ['GRÄTSCHE'], chip: ['WECHSEL'], shoot: ['KLAUEN'], dash: ['SPRINT'] }, elf: { shoot: ['SCHUSS'] } };
  const lagen = new Map<string, Lage>();

  // ---------- Eingaben
  const input = new Input($('#stick'), $('#knob'), $('#zone'), unlock); let clock = 0;
  const lad = [0, 1].map(() => ({ an: false, seit: 0, b: 'shoot' as 'shoot' | 'high' })); let staerke = 0; // Schuss halten je Mensch
  /** Schuss laden und loslassen; darf = Schütze ist dran */
  function laden(now: number, k: number, darf: boolean, ms: number, los: (pow: number, b: 'shoot' | 'high') => void, sonst: (b: Btn) => void) {
    const p = input.pulte[k], L = lad[k], live = !menu && !paused; for (const b of p.pressed.splice(0)) if (live) { if ((b === 'shoot' || b === 'high') && darf) { L.an = true; L.seit = now; L.b = b; } sonst(b); }
    for (const b of p.released.splice(0)) if (b === L.b && L.an) { L.an = false; if (live && darf) los(clamp((now - L.seit) / ms, .06, 1), L.b); } if (!live || !darf || !p.held[L.b]) L.an = false; return L.an ? clamp((now - L.seit) / ms, 0, 1) : 0;
  }
  const balken = (c: number) => { staerke = c; $('#bar').classList.toggle('on', c > .05); $('#fill').style.transform = `scaleX(${c})`; $('#fill').style.background = c > .82 ? '#e8503a' : '#ffc931'; };
  function schrift(wo: '#btn' | '#fl' | '#fr', l: Lage) {
    const alt = lagen.get(wo); if (alt === l) return; lagen.set(wo, l); $(wo).dataset.lage = l; if ((l === 'ball' || l === 'tor') && alt === 'abw') input.pulte[wo === '#fr' ? 1 : wo === '#fl' ? 0 : Math.max(0, input.pulte.findIndex(p => p.dev === 'touch'))].frisch = performance.now() + 250;
    document.querySelectorAll<HTMLElement>(`${wo} [data-b]`).forEach(e => { const q = LAB[l][e.dataset.b as Btn]; e.classList.toggle('aus', !q); if (q) e.innerHTML = `<span style="--n:${q[0].length}">${q[0]}</span>${q[1] ? `<small>${q[1]}</small>` : ''}`; }); // Ausgeblendete behalten ihr Wort, bis sie verschwunden sind
  }
  function sticks() { m.seats.forEach((s, k) => { const p = input.pulte[k]; s.stick.x = menu || paused ? 0 : p.x; s.stick.z = menu || paused ? 0 : p.z; Object.assign(s.held, p.held); s.weit = p.weit && !menu && !paused; }); if (!m.seats[1]) { input.pulte[1].pressed.length = input.pulte[1].released.length = 0; } }
  function actions(now: number) {
    sticks(); if (m.mode === 'pen') return elferInput(now); const live = !menu && !paused && m.mode === 'play'; for (const p of m.pl) p.charge = 0; let max = 0;
    m.seats.forEach((s, k) => { const c = laden(now, k, live && m.att(s.team), 800, (pow, b) => m.release(b, pow, s), b => { if (live) m.press(b, s); }); s.ctl.charge = c; max = Math.max(max, c); }); balken(max);
    const f = Math.max(0, input.pulte.findIndex(p => p.dev === 'touch')); if (m.mode === 'play') schrift('#btn', lage(m.seats[f])); $('[data-b=trick]').classList.toggle('hot', live && !!chance(m.seats[f]));
    if (zwei && m.mode === 'play') m.seats.forEach((s, k) => schrift(k ? '#fr' : '#fl', lage(s))); $('#stick').classList.toggle('weit', live && !!m.seats[f]?.weit && m.att(m.seats[f].team));
  }

  // ---------- Zu zweit: Spielart und Geräte wählen
  let zwei: 0 | 1 | 2 = 0, art: 1 | 2 = load('duo', 1, 2) === 2 ? 2 : 1, womit: string[] = ['', ''], selbst = false;
  const grob = matchMedia('(pointer:coarse)').matches, wahl = () => [...input.gamepads.map(g => 'g' + g.index), ...(grob || navigator.maxTouchPoints > 0 ? ['touch'] : []), ...(!grob || input.tastatur ? ['tast'] : [])];
  function geraete() { // Vorschlag: Gamepads zuerst, der Rest teilt sich Bildschirm oder Tastatur
    const W = wahl(), g = W.filter(d => d[0] === 'g'), rest = grob ? 'touch' : 'tast'; if (selbst && womit.every(d => W.includes(d))) return; selbst = false; womit = g.length > 1 ? [g[0], g[1]] : g.length ? [rest, g[0]] : [rest, rest];
  }
  const echte = (): [Dev, Dev] => womit[0] === womit[1] ? womit[0] === 'touch' ? ['fl', 'fr'] : ['kl', 'kr'] : womit as [Dev, Dev];
  const GER: Record<string, [string, string]> = {
    kl: ['Tastatur links', 'WASD laufen, G Flachschuss, H Hochschuss, F Pass, T Steilpass, R Flanke, V Trick, linke Umschalttaste Sprint'], kr: ['Tastatur rechts', 'Pfeile laufen, L Flachschuss, N Hochschuss, K Pass, I Steilpass, O Flanke, J Trick, M Sprint'], tast: ['Tastatur', 'WASD oder Pfeile laufen, Leertaste Flachschuss, B Hochschuss, X Pass, V Steilpass, C Flanke, F Trick, Umschalt Sprint'],
    fl: ['Linke Bildhälfte', 'Stick und vier Knöpfe'], fr: ['Rechte Bildhälfte', 'Stick und vier Knöpfe'], touch: ['Bildschirm', 'Stick und Knöpfe wie gewohnt'], g: ['Gamepad', 'Rechts Flachschuss, L2 Hochschuss, unten Pass, oben Steilpass, links Flanke, R1 Trick, R2 Sprint'] };
  function duoUi() {
    geraete(); const d = echte(), g = input.gamepads; document.querySelectorAll<HTMLElement>('[data-art]').forEach(e => e.setAttribute('aria-pressed', String(+e.dataset.art! === art)));
    text('#dus', art === 1 ? `${mein.name} gegen Orange. Beide Teams sind gleich stark.` : 'Ihr spielt im selben Team gegen Orange.'); $('#dlv').hidden = art === 1;
    d.forEach((v, i) => { const [n, h] = GER[v[0] === 'g' ? 'g' : v]; const q = g.find(q => 'g' + q.index === v), gl = q ? g.filter(o => padName(o) === padName(q)) : []; text(`#d${i} b`, q ? padName(q) + (gl.length > 1 ? ` ${gl.indexOf(q) + 1}` : '') : n); const S = $(`#d${i} small`); if (q && istHandy(q)) S.textContent = 'Stick und Knöpfe auf dem Handy'; else if (q) { const r = reihe(marke(q), ANGRIFF); if (S.innerHTML !== r) S.innerHTML = r; } else S.textContent = h; $(`#d${i}`).style.setProperty('--f', SITZ[i]); });
    text('#dh', d[0] === 'fl' ? 'Dreht das Handy quer und legt es zwischen euch.' : g.length < 2 ? 'Controller verbinden und eine Taste drücken, oder ein Handy als Gamepad nehmen.' : ''); $('#dh').hidden = !$('#dh').textContent;
  }
  const SITZ = ['#f7e84f', '#6fe3ff'];
  $('#duob').onclick = () => { unlock(); sfx.click(); duoUi(); geh('duo'); };
  $('#duz').onclick = () => { sfx.click(); home(); geh('neu'); };
  document.querySelectorAll<HTMLElement>('[data-art]').forEach(e => e.onclick = () => { art = +e.dataset.art! as 1 | 2; store('duo', art); sfx.click(); duoUi(); });
  [0, 1].forEach(i => $(`#d${i}`).onclick = () => { sfx.click(); const W = wahl(); let k = W.indexOf(womit[i]); for (let n = 0; n < W.length; n++) { k = (k + 1) % W.length; if (W[k][0] !== 'g' || W[k] !== womit[1 - i]) break; } womit[i] = W[k]; selbst = true; duoUi(); });
  const duoOffen = () => !$('#duo').hidden && !$('#card').hidden;
  const duoStart = (elfer: boolean) => { geraete(); zwei = art; cup.on = liga.on = false; kickoff(level, FREUNDE, elfer); }; $('#dug').onclick = () => duoStart(false); $('#due').onclick = () => duoStart(true);
  addEventListener('gamepadconnected', e => { if (zwei && !menu || zwei && paused) { const da = input.gamepads.map(g => 'g' + g.index), neu = 'g' + e.gamepad.index; if (!input.pulte.some(p => p.dev === neu)) { const k = input.pulte.findIndex(p => p.dev[0] === 'g' && !da.includes(p.dev)); if (k >= 0) { const a = input.pulte.map(p => p.dev) as [Dev, Dev]; a[k] = womit[k] = neu as Dev; input.zuteilen(...a); } } } // andere Nummer nach dem Wiederverbinden
    if (duoOffen()) duoUi(); else if (paused && /ist weg/.test($('#sub').textContent!)) text('#sub', padName(e.gamepad) + ' ist wieder da.'); });
  addEventListener('gamepaddisconnected', e => { if (duoOffen()) duoUi(); else if (!menu && (zwei ? input.pulte.some(p => p.dev === 'g' + e.gamepad.index) : input.mitPad && input.letztes === e.gamepad.index)) { if (!paused) pause(); text('#sub', padName(e.gamepad) + ' ist weg. Wieder verbinden, dann weiter.'); } });
  addEventListener('keydown', () => { if (duoOffen()) duoUi(); }); input.imMenue = () => menu || paused || document.body.classList.contains('sieg'); for (const t of ['pointerup', 'keydown']) addEventListener(t, unlock, true); input.onStart = () => { if (inReplay && !paused || feier()) skip(); else if (paused) { $('#go').click(); input.sperre(); } else pause(); };
  input.onKamera = () => { if (!menu && !paused && !inReplay) $('#cam').click(); };
  input.onWechsel = k => { const s = m.seats[k]; if (s && !menu && !paused && m.mode === 'play' && !m.att(s.team)) m.swap(true, s); };

  // ---------- Handy als Gamepad: koppeln mit zwei QR-Codes, danach zeigt das Handy immer die passenden Knöpfe
  const HTEXT: Record<Stufe, string> = { kamera: 'Bitte erlaube die Kamera. Sie liest nur den Code vom Handy, nichts wird gespeichert.', erlaube: 'Fragt der Browser nach Geräten im lokalen Netzwerk? Tippe auf „Zulassen“.\nSonst geht es gleich von selbst weiter.', warte: '1. Scanne den Code mit der Kamera vom Handy.\n2. Halte dann das Handy vor diese Kamera.', verbinde: 'Code erkannt, verbinde …', geduld: 'Code erkannt, verbinde …\nSchau aufs Handy: Fragt es nach Geräten im lokalen Netzwerk? Tippe dort auf „Zulassen“.', tippen: 'Code erkannt!\nTippe jetzt am Handy auf „Verbinden“.', da: 'Verbunden! Das Handy steuert jetzt auch das Menü.', 'keine-kamera': 'Ohne Kamera geht es nicht. Erlaube sie in den Einstellungen vom Browser und versuche es noch einmal.', fehler: 'Das hat nicht geklappt. Beide Geräte brauchen dasselbe WLAN, ohne VPN. Fragt eins davon nach dem lokalen Netzwerk, muss dort „Zulassen“ gewählt sein.', alt: 'Das ist ein alter Code. Scanne den Code hier noch einmal mit dem Handy.' };
  let hStufe: Stufe | '' = '', hDavor: Seite = 'main'; const adresse = () => new URL('pad/', location.origin + location.pathname.replace(/[^/]*$/, '')).href, funk = new Funk($('#hv') as HTMLVideoElement, (s, svg) => { hStufe = s; if (svg) $('#hq').innerHTML = svg; if (s === 'da') sfx.klatschen(3, 1.2); if (s === 'verbinde' || s === 'tippen') sfx.trick(); handyUi(); }); input.funk = funk as any;
  const hName = (h: Handy) => funk.da.length > 1 ? `Handy ${funk.handys.indexOf(h) + 1}` : 'Handy';
  function handyUi() {
    if (hStufe === 'fehler') { if (funk.handys.at(-1)?.connected) hStufe = 'da'; else void funk.befund().then(t => text('#hi', hStufe === 'fehler' ? t : '')); } $('#hi').hidden = hStufe !== 'fehler'; const geht = Funk.geht(), da = funk.da, sucht = hStufe === 'warte' || hStufe === 'alt'; $('#hc').hidden = !sucht; $('#hdr').hidden = !sucht; text('#ht', !geht ? 'Das klappt nur auf der eigenen Seite des Spiels. Öffne sie am Tablet in Chrome: lebelauter.github.io/Kids-Kick' : hStufe ? HTEXT[hStufe] : da.length ? 'Du kannst noch ein zweites Handy verbinden und zu zweit spielen.' : 'Das Spiel läuft hier, gesteuert wird mit dem Handy. Beide Geräte müssen im selben WLAN sein.');
    $('#hda').hidden = !da.length; text('#hda', da.map(h => `${hName(h)} verbunden${h.ms >= 0 ? `, ${Math.max(1, Math.round(h.ms))} ms` : ''}`).join(' · ')); $('#hgo').hidden = !geht || sucht || ['kamera', 'erlaube', 'verbinde', 'geduld', 'tippen'].includes(hStufe); text('#hgo', hStufe === 'fehler' || hStufe === 'keine-kamera' ? 'Noch einmal' : da.length ? 'Noch ein Handy' : 'Verbinden'); text('#hz', da.length ? 'Fertig' : 'Zurück'); $('#hz').classList.toggle('big', da.length > 0);
  }
  document.querySelectorAll<HTMLElement>('[data-handy]').forEach(e => e.onclick = () => { unlock(); sfx.click(); hDavor = auf; hStufe = ''; handyUi(); geh('handy'); }); $('#hgo').onclick = () => { unlock(); sfx.click(); void wecken(); void funk.start(adresse()); }; $('#hdr').onclick = () => { sfx.click(); void funk.drehen(); };
  $('#hz').onclick = () => { sfx.click(); funk.stopp(); hStufe = ''; if (hDavor === 'duo') duoUi(); hDavor === 'main' ? startseite() : geh(hDavor); };
  setInterval(() => { if (auf === 'handy' && !$('#card').hidden) handyUi(); }, 1000);
  /** Jedem Handy sagen, welche Knöpfe es gerade zeigen soll */
  function handysZeigen() {
    for (const h of funk.da) {
      const k = Math.max(0, input.pulte.findIndex(p => p.dev === 'g' + h.index)), s = seite(), l = inReplay && !paused || feier() && m.modeT > 1.3 ? 'rep' : s ? 'menu' : m.mode === 'pen' && !menu ? m.pen && !m.pen.mine ? 'halt' : 'elf' : m.mode === 'end' ? 'halt' : lage(m.seats[k]);
      const w: Record<string, [string, string, number]> = {}; if (l === 'menu') { w.shoot = ['OK', '', 0]; w.pass = ['ZURÜCK', '', 1]; if (s?.id === 'umk') w.chip = ['NÄCHSTES', 'Kind', 5]; } else if (l === 'rep') w.shoot = ['WEITER', '', 0]; else if (l !== 'halt') for (const [b, q] of Object.entries(LAB[l]) as [Btn, [string, string?]][]) w[b] = [q[0], q[1] ?? '', TASTE[b]];
      h.zeige({ l, w, n: hName(h), f: zwei ? SITZ[k] : '#ffc931', hot: l === 'ball' && !!chance(m.seats[k]) });
    }
  }
  const TASTE: Record<Btn, number> = { pass: 0, shoot: 1, chip: 2, thru: 3, trick: 5, high: 6, dash: 7 };

  // ---------- Controller: Menüs, Tastenhilfe, Vibration
  const seite = () => !$('#umk').hidden ? $('#umk') : !$('#card').hidden ? $('#card') : document.body.classList.contains('sieg') ? $('#sieg') : null;
  const sichtbar = (e: Element | null): e is HTMLElement => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const start0 = (s: HTMLElement) => ['#ut [aria-pressed=true]', '#dug', '#cupgo', '#hz', '#ligago', '#kpool button', '#vz', '#orte [aria-pressed=true]', '#go', '#noch', '#weiter', '#cupf', '#ligaf', '#neub', '#new', '#ein .fertig', '#hil .fertig', '#nochmal'].map(q => s.querySelector(q)).find(sichtbar);
  const zeige = (e?: HTMLElement | null) => { e?.focus({ preventScroll: true }); e?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  let navT = 9, navS = 'karte'; function navTick(dt = 0) { const s = seite(), wo = inReplay ? 'rep' : s ? 'karte' : ''; navT += dt; if (wo !== navS) { navS = wo; navT = 0; } if (!input.mitPad) return; const a = document.activeElement; if (s && !(s.contains(a) && sichtbar(a))) { const e = start0(s); auf === 'hil' && s.id === 'card' ? e?.focus({ preventScroll: true }) : zeige(e); } else if (!s && a instanceof HTMLElement && a !== document.body) a.blur(); }
  input.onNav = (a: Nav) => {
    const drin = a === 'ok' || a === 'zurück'; if (feier()) { if (drin && m.modeT > 1.3) skip(); return drin; } if (inReplay && !paused) { if (drin && navT > .6) skip(); return drin; } const s = seite(); if (!s) return false; navTick(); if (drin && !paused && navT < .6) return true; // wer beim Abpfiff noch Tasten drückt, soll nichts auslösen
    const jetzt = document.activeElement as HTMLElement;
    if (a === 'ok') { if (jetzt.matches('button') && sichtbar(jetzt)) jetzt.click(); }
    else if (a === 'zurück') { const e = ['#uo', '#duz', '#cupz', '#vz', '#kz', '#ligaz', '#ortz', '#hz', '#endz', '#go', '#ein .fertig', '#hil .fertig', '#neuz'].map(q => s.querySelector(q)).find(sichtbar); e?.click(); }
    else if (a === 'vor' || a === 'davor') { if (s.id === 'umk') { const t = [...document.querySelectorAll<HTMLElement>('#ut button')], i = (ed + 1 + (a === 'vor' ? 1 : 4)) % 5; t[i].click(); zeige(t[i]); } }
    else { const [x, z] = { hoch: [0, -1], runter: [0, 1], links: [-1, 0], rechts: [1, 0] }[a], e = naechster(jetzt.getBoundingClientRect(), [...s.querySelectorAll<HTMLElement>('button')].filter(q => q !== jetzt && sichtbar(q)), x, z); if (e) { zeige(e); sfx.touch(); } else if (z) (s.id === 'umk' ? $('#uf') : s).scrollBy({ top: z * 160, behavior: 'smooth' }); }
    return true;
  };
  input.onQuelle = pad => { document.body.classList.toggle('pad', pad); if (!pad && !input.imMenue()) (document.activeElement as HTMLElement | null)?.blur?.(); legTxt = ''; };
  /** Tastenworte in Tipps durch die Namen auf dem Controller ersetzen */
  const taste = (t: string) => { const k = m.seats.map((_, i) => input.markeVon(i)); if (!k[0] || k.some(q => q !== k[0])) return t; const W: Record<string, Taste> = { FLACH: 'shoot', SCHUSS: 'shoot', KLAUEN: 'shoot', HOCH: 'high', PASS: 'pass', STEIL: 'thru', FLANKE: 'chip', WEIT: 'chip', KURZ: 'pass', ABSTOSS: 'shoot', TRICK: 'trick' }; return t.replace(/\b(FLACH|SCHUSS|KLAUEN|HOCH|PASS|STEIL|FLANKE|WEIT|KURZ|ABSTOSS|TRICK)\b/g, w => wort(k[0]!, W[w])).replace(/^(Pfeiltasten oder WASD|Daumen links aufs Bild)/, 'Linker Stick'); };
  let maus = 0; addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || !input.mitPad) return; document.body.classList.add('maus'); clearTimeout(maus); maus = window.setTimeout(() => document.body.classList.remove('maus'), 2000); });
  let legT = 0, legTxt = ''; function legende(dt: number) { // am Anfang jedes Spiels und in der Pause
    const im = !menu && !paused && m.mode === 'play' && !inReplay; if (im) legT += dt; const M = m.seats.map((_, i) => input.markeVon(i)), da = im && legT < 14 && M.some(k => k); $('#leg').classList.toggle('on', da);
    const pau = paused && M.some(k => k); $('#leg2').hidden = !pau; if (!da && !pau) return; const w = M.map((k, i) => { if (!k || !pau && i && M[0] === k && m.att(m.seats[0].team) === m.att(m.seats[1].team)) return ''; const nr = zwei ? `<b style="--f:${SITZ[i]}">${i + 1}</b>` : ''; return pau ? i && M[0] === k ? '' : `<div>${reihe(k, ANGRIFF)}</div><small>Ohne Ball</small><div>${reihe(k, ABWEHR.filter(q => q[0] !== 'chip'))}</div>` : `<div>${nr}${reihe(k, (l => l === 'ruhe' ? RUHE : l === 'tor' ? TOR : l === 'warte' ? ABWEHR.filter(q => q[0] === 'l1') : l === 'ball' || l === 'elf' ? ANGRIFF : ABWEHR.filter(q => q[0] !== 'chip'))(lage(m.seats[i])))}</div>`; }).join('') + (klingt() ? '' : '<small>Für Ton einmal klicken oder eine Taste auf der Tastatur drücken.</small>');
    if (w !== legTxt) { legTxt = w; (pau ? $('#leg2') : $('#leg')).innerHTML = w; (pau ? $('#leg') : $('#leg2')).innerHTML = ''; }
  }
  /** Vibration: wer = Nummer des Menschen; ohne Angabe spüren es alle */
  const rumms = (stark: number, fein: number, ms: number, wer?: number) => { if (!vibAn || menu) return; m.seats.forEach((_, k) => { if (wer === undefined || k === wer) input.rumpeln(k, stark, fein, ms); }); };

  // ---------- Kamera
  let weite = 1, camMode = 0, netX = 18; const names = ['Seite', 'Nah', 'Weit'], focus = new V3(), look = new V3();
  $('#cam').onclick = () => { camMode = (camMode + 1) % 3; $('#cam').textContent = names[camMode]; };
  for (const [q, o] of [['#snd', 'ton'], ['#mus', 'musik']]) $(q).onclick = () => { unlock(); const [n, get, set] = OPT[o]; set(1 - get()); optUi(); tonUi(); sfx.click(); toast((o === 'ton' ? 'Geräusche ' : 'Musik ') + n[get()].toLowerCase()); };
  /** Bei ruhendem Ball rückt der Strafraum bzw. das Spielfeld mit ins Bild */
  const zf = new V3(), zielFokus = (o: THREE.Vector3) => { const S = m.still!, p = cam.aspect < 1; return o.set(clamp(S.k === 'ecke' ? S.x - S.sx * (p ? 1.9 : 1.7) : S.x + m.side(S.who.team) * (p ? .6 : 1.6), 1 - PITCH.x, PITCH.x - 1), 0, S.z * (S.sz > 0 ? S.k === 'ecke' ? .74 : .78 : S.k === 'ecke' ? .42 : .55)); };
  function fokus() { if (m.still) zielFokus(focus); else focus.set(clamp(m.ball.p.x, 4 - PITCH.x, PITCH.x - 4), 0, 0); }
  let blende = 0;
  function camera(dt: number, bp: THREE.Vector3) {
    const portrait = cam.aspect < 1, halb = !!zwei && input.pulte[0].dev === 'fl', net = m.mode === 'net' && !menu, c = m.ctl;
    if (m.mode === 'pen') return elferCam(dt, portrait);
    if (cam.near > .3) cam.near = .3;
    if (net) {
      const s = m.goalSide, w = smoothstep(m.modeT, 0, 1.6), bx = Math.max(PITCH.x + .7, bp.x * s); cam.fov = portrait ? 40 : 30; netX = m.modeT < .05 ? bx : lerp(netX, bx, 1 - Math.exp(-dt * 7));
      cam.position.set(s * (netX + .75), .85 + w * .1, Math.max(bp.z, -.5) + (portrait ? 6 : 5.4) - w * .4); look.set(s * (netX + .1), Math.max(1.25, bp.y * .5 + .75), bp.z);
      if (PITCH.yard) { cam.fov = portrait ? 50 : 36; cam.position.set(s * (PITCH.x + 3.4 - w * .2), 1 + w * .1, bp.z + (portrait ? 4 : 3.6) - w * .3); look.x = s * (netX - .1); look.y = Math.max(1.05, bp.y * .5 + .65); } // hinter der Mauer, schräg ins Netz
    } else {
      cam.fov = 34; const e = 1 - Math.exp(-dt * 4), k = menu ? 0 : zwei ? .22 : clamp(1.15 - Math.hypot(c.p.x - bp.x, c.p.z - bp.z) / 14, .25, .55), ld = m.mode === 'play' ? .4 : 0, dir = m.attacking ? 1 : zwei === 1 ? -1 : -.6, c2 = m.seats[1]?.ctl ?? c, cx = (c.p.x + c2.p.x) / 2, cz = (c.p.z + c2.p.z) / 2;
      if (m.mode !== 'banner' && m.mode !== 'end') weite = lerp(weite, zwei ? clamp(1 + (Math.max(Math.abs(c.p.x - c2.p.x) / (portrait ? 1 : 2), Math.abs(c.p.z - c2.p.z)) - 5) * .045, 1.06, 1.42) : 1, 1 - Math.exp(-dt * 1.8));
      const vx = lerp(clamp(ball.v.x, -9, 9), c.v.x, k), vz = lerp(clamp(ball.v.z, -9, 9), c.v.z, k);
      if (m.still) focus.lerp(zielFokus(zf), e); else if (m.mode === 'banner' || m.mode === 'end') { const j = jubel.blick, s = 1 - Math.exp(-dt * 2.6), X = PITCH.x - (portrait ? 1 : 4); focus.x = lerp(focus.x, clamp(j.x, -X, X), s); focus.z = lerp(focus.z, clamp(j.z, PITCH.fz[0], PITCH.fz[1]), s); weite = lerp(weite, .72, 1 - Math.exp(-dt * .9)); } else { focus.x = lerp(focus.x, clamp(lerp(bp.x, cx, k) + vx * ld + dir * (portrait ? .7 : 1.8), (portrait ? 1 : 4) - PITCH.x, PITCH.x - (portrait ? 1 : 4)), e); focus.z = lerp(focus.z, clamp(lerp(bp.z, cz, k) + vz * ld * .5, PITCH.fz[0], PITCH.fz[1]), e); }
      const D = (portrait ? 23.5 : 16) * [1, .76, 1.35][camMode] * weite * (halb ? 1.1 : 1) * PITCH.nah, el = .5; look.set(focus.x, .4, focus.z + (portrait ? 1.3 : halb ? 2.6 : -.2)); cam.position.set(look.x, look.y + Math.sin(el) * D, look.z + Math.cos(el) * D);
    }
    if (shake > .002) { cam.position.x += (Math.random() - .5) * shake; cam.position.y += (Math.random() - .5) * shake; shake *= Math.exp(-dt * 9); }
    cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }

  // ---------- Umkleide: Die vier Kinder stehen auf dem Platz, unten (oder rechts) wird ausgesucht
  const REIHE: Record<string, [string, readonly (readonly [string, string])[]]> = { trikot: ['Trikot', FARBEN], zweit: ['Zweite Farbe', FARBEN], hose: ['Hose', FARBEN], tor: ['Tor-Trikot', FARBEN], haut: ['Haut', HAUT], haar: ['Haarfarbe', HAAR], schuhe: ['Schuhe', SCHUHE] }, WAHL: Record<string, [string, readonly string[]]> = { muster: ['Muster', MUSTER], frisur: ['Frisur', FRISUR.map(f => f[0])], extra: ['Extra', EXTRA] };
  const merken = () => { ablegen(); try { localStorage.setItem(imLiga ? 'kk-ligateam' : 'kk-team', JSON.stringify(mein)); } catch {} setFoe(foe); };
  const wo = () => (ed < 0 ? mein : mein.kinder[ed]) as any;
  function umkleide(i: number) { // Seite wechseln und Felder neu aufbauen
    const neu = ed === -2; ed = i; if (neu) { edT = 0; edX = 0; $('#card').hidden = true; $('#umk').hidden = false; for (let q = 4; q < 8; q++) kids[q].root.visible = false; ballMesh.visible = ballSh.visible = false; } if (i < 0) edT = 0; else ruck = 0;
    const felder = i < 0 ? ['trikot', 'zweit', 'muster', 'hose', 'tor'] : ['frisur', 'haar', 'haut', 'extra', 'schuhe'], o = wo(), wer = i < 0 ? '' : `<div class="ur" role="group" aria-label="Kind"><h3>Kind</h3><div>${KINDER.map((k, n) => `<button class="kb" data-f="typ" data-k="${n}" aria-label="${k.text}"><img src="${BILD[n]}" alt=""></button>`).join('')}</div></div>`;
    const kann = i < 0 ? '' : `<div class="ur" role="group" aria-label="Fähigkeiten"><h3>Fähigkeiten <em id="frei" aria-live="polite"></em></h3><div class="wt">${WERTE.map(([n, t], k) => `<span title="${t}">${n}</span><button data-w="${k}" data-d="-1" aria-label="${n} weniger">−</button><b role="img"></b><button data-w="${k}" data-d="1" aria-label="${n} mehr">+</button>`).join('')}</div></div><div class="ur" role="group" aria-label="Besondere Stärke"><h3>Besondere Stärke</h3><div>${STARK.map(([n], k) => `<button class="wa" data-f="stark" data-k="${k}">${n}</button>`).join('')}</div><p id="skt" aria-live="polite"></p></div>`;
    $('#uf').innerHTML = `<div class="uk"><label>${i < 0 ? 'Teamname' : 'Name'}<input id="un" maxlength="12" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"></label>${i < 0 ? '' : '<div class="nr"><span id="unl">Nummer</span><div role="group" aria-labelledby="unl"><button data-n="-1" aria-label="Nummer kleiner">−</button><b id="unr" aria-live="polite"></b><button data-n="1" aria-label="Nummer größer">+</button></div></div>'}</div>` + wer + kann + felder.map(f => `<div class="ur" role="group" aria-label="${(REIHE[f] ?? WAHL[f])[0]}"><h3>${(REIHE[f] ?? WAHL[f])[0]}</h3><div>${REIHE[f] ? REIHE[f][1].map(([n, c], k) => `<button class="fa" data-f="${f}" data-k="${k}" style="--c:${c}" aria-label="${n}"></button>`).join('') : WAHL[f][1].map((n, k) => `<button class="wa" data-f="${f}" data-k="${k}">${n}</button>`).join('')}</div></div>`).join('');
    const n = $('#un') as HTMLInputElement; n.value = o.name; const lang = imLiga && i < 0 ? VEREIN : 12; n.maxLength = lang; n.oninput = () => { o.name = sauber(n.value, standardName(i), lang); merken(); umkUi(); }; n.onblur = () => { n.value = o.name; }; n.onkeydown = e => { if (e.key === 'Enter') n.blur(); };
    $('#uf').scrollTop = 0; umkUi();
  }
  const standardName = (i: number) => i >= 0 && mein.kinder[i].kid !== undefined ? KADER[mein.kinder[i].kid!].name : i < 0 ? standard().name : standard().kinder[i].name;
  function umkUi() {
    const o = wo(); document.querySelectorAll<HTMLElement>('#uf [data-f]').forEach(e => e.setAttribute('aria-pressed', String(o[e.dataset.f!] === +e.dataset.k!))); if (ed >= 0) { text('#unr', '' + o.nr); const fr = SUMME - summe(o.werte); $('#frei').classList.remove('nein'); text('#frei', fr ? `noch ${fr} ${fr === 1 ? 'Punkt' : 'Punkte'} frei` : 'alle Punkte verteilt'); text('#skt', STARK[o.stark][1]); document.querySelectorAll<HTMLElement>('.wt b').forEach((e, k) => { e.innerHTML = '★'.repeat(o.werte[k]) + `<i>${'★'.repeat(5 - o.werte[k])}</i>`; e.setAttribute('aria-label', `${o.werte[k]} von 5`); }); document.querySelectorAll<HTMLButtonElement>('[data-w]').forEach(e => { const v = o.werte[+e.dataset.w!], d = +e.dataset.d!; e.classList.toggle('zu', d > 0 ? v >= 5 || !fr : v <= 1); }); }
    document.querySelectorAll<HTMLElement>('#ut button').forEach((e, i) => { e.setAttribute('aria-pressed', String(i - 1 === ed)); if (i) e.textContent = mein.kinder[i - 1].name; });
    const L = $('#ut'), e = L.children[ed + 1] as HTMLElement; L.scrollLeft = e.offsetLeft - L.offsetLeft - (L.clientWidth - e.offsetWidth) / 2;
  }
  $('#uf').onclick = e => {
    const b = (e.target as HTMLElement).closest('button'), o = wo(); if (!b) return; sfx.click();
    if (b.dataset.w) { if (!geben(o.werte, +b.dataset.w, +b.dataset.d!)) { if (+b.dataset.d! > 0 && o.werte[+b.dataset.w] < 5) { const e = $('#frei'); text('#frei', 'erst woanders einen Punkt wegnehmen'); e.classList.remove('nein'); void e.offsetWidth; e.classList.add('nein'); } return; } } else if (b.dataset.n) { do o.nr = (o.nr - 1 + +b.dataset.n + 99) % 99 + 1; while (mein.kinder.some(k => k !== o && k.nr === o.nr)); ruck = 2.6; } else if (b.dataset.f === 'typ') { const n = +b.dataset.k!, q = mein.kinder.find(k => k !== o && k.typ === n); if (q) { const f = ['typ', 'haut', 'haar', 'frisur', 'schuhe', 'extra', 'stark', 'werte', 'kid'] as const; for (const e of f) [(q as any)[e], o[e]] = [o[e], q[e]]; } else wechseln(o, n); kids[ed].cheer = 1; kids[ed].pose = haltung('faust', 0, ed); } else { o[b.dataset.f!] = +b.dataset.k!; if (b.dataset.f === 'muster') edT = 0; } merken(); umkUi();
  };
  document.querySelectorAll<HTMLElement>('#ut button').forEach((e, i) => e.onclick = () => { sfx.click(); umkleide(i - 1); });
  $('#uz').onclick = () => { sfx.click(); if (ed < 0) wuerfelTrikot(mein); else { wuerfelKind(mein, ed); kids[ed].cheer = 1; } merken(); umkleide(ed); };
  let sicher = 0; const urText = () => { text('#ur', sicher ? 'Wirklich?' : 'Zurücksetzen'); }; $('#ur').onclick = () => { sfx.click(); clearTimeout(sicher); if (sicher) { sicher = 0; mein = imLiga ? { ...standard(), name: mein.name, kinder: mein.kinder.map(k => k.kid === undefined ? k : holen(k.kid)) } : standard(); merken(); umkleide(-1); } else sicher = window.setTimeout(() => { sicher = 0; urText(); }, 2500); urText(); };
  $('#uo').onclick = () => { sfx.click(); clearTimeout(sicher); sicher = 0; urText(); ed = -2; $('#umk').hidden = true; kids.forEach(k => k.root.visible = true); ballMesh.visible = ballSh.visible = true; const l = imLiga; home(); if (l) kader(); };
  function studio(dt: number) {
    edT += dt; ruck -= dt; edX = lerp(edX, Math.max(0, ed), 1 - Math.exp(-dt * 9)); const eng = ed < 0, land = innerWidth > innerHeight;
    for (let i = 0; i < 4; i++) { const k = kids[i], w = (edT + 20 - i * .35) % 8, dreh = eng ? Math.PI * 2 * smoothstep(w, 4, 7)  : ruck > 0 && ed === i ? Math.PI : Math.sin(edT * .7) * .45; k.air = k.slide = k.dive = k.fall = k.hold = k.trick = k.fooled = k.griff = 0; k.kickT = -1; k.cheer = lerp(k.cheer, 0, 1 - Math.exp(-dt * 1.6)); k.sad = lerp(k.sad, 0, 1 - Math.exp(-dt * 5));
      const x = eng ? (i - 1.5) * .62 : (i - edX) * 1.7; k.root.position.set(neuX(k, x, dt), 0, 0); let d = dreh - k.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); k.root.rotation.y += d * (1 - Math.exp(-dt * 8)); k.update(dt, 0, 0, 0, 0); }
    ring.visible = mk.visible = aimRing.visible = aimRing2.visible = false; focus.set(0, 0, 0); cam.fov = 34; cam.near = .3; const T2 = 2 * Math.tan(17 * Math.PI / 180), r = $('#umk').getBoundingClientRect();
    const fw = land ? r.left / innerWidth : 1, fh = land ? 1 : r.top / innerHeight, D = Math.max((eng ? 1.9 : 1.8) / (T2 * fh), (eng ? 2.55 : .95) / (T2 * cam.aspect * fw)), ox = (1 - fw) / 2 * T2 * cam.aspect * D, oy = (1 - fh) / 2 * T2 * D;
    look.set(ox, .8 - oy, 0); cam.position.set(ox, .8 - oy + D * .13, D); cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  const neuX = (k: Kid, x: number, dt: number) => edT < .06 && ed < 0 ? x : lerp(k.root.position.x, x, 1 - Math.exp(-dt * 10));

  // ---------- Elfmeterschießen: Kamera hinter dem Schützen oder hinter dem eigenen Tor, Zielkreuz, Punkte
  const kreuz = new THREE.Group(), kr = (r0: number, r1: number, c: string) => { const q = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 36).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .95, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); q.renderOrder = 5; q.layers.set(1); kreuz.add(q); return q; }, kreuz1 = kr(.86, 1, '#ffd23a'), kreuz0 = kr(0, .16, '#fffbe8'); kreuz.visible = false; scene.add(kreuz);
  const punkt = new THREE.Mesh(new THREE.CircleGeometry(.13, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fbf7e6', transparent: true, opacity: .85, depthWrite: false })); punkt.position.y = .035; punkt.renderOrder = 2; punkt.layers.set(1); punkt.visible = false; scene.add(punkt);
  let cutNo = 0, elfTxt = '';
  function elferCam(dt: number, portrait: boolean) {
    const P = m.pen!, back = P.guard, b = ballMesh.position, e = cutNo === P.cut ? 1 - Math.exp(-dt * 5) : 1; cutNo = P.cut; focus.set(PITCH.x - 5, 0, 0); cam.fov = portrait ? 56 : 34;
    if (back) { const d = portrait ? 8.6 : 8.2; cam.near = PITCH.yard ? 3.3 : 1; cam.position.set(PITCH.x + d, portrait ? 2.7 : 2.3, 0); look.set(PITCH.x - 4, portrait ? -.9 : .55, lerp(look.z, clamp(b.z * .12, -.3, .3), e)); }
    else { const h = zwei && input.pulte[0].dev === 'fl' && !portrait, d = portrait ? 13 : h ? 16.5 : 13.6; cam.near = .3; cam.position.set(PITCH.x - d, portrait ? 2.9 : 2.5, portrait ? .3 : .6); look.set(PITCH.x, portrait ? -.75 : h ? -.55 : .5, lerp(look.z, P.mine && !P.duell ? P.aim.z * .1 : 0, e)); }
    if (shake > .002) { cam.position.y += (Math.random() - .5) * shake; shake *= Math.exp(-dt * 9); } cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  function elferInput(now: number) {
    const P = m.pen!, live = !menu && !paused && P.mine && !P.duell && P.phase === 'ziel'; let c = 0; m.seats.forEach((s, k) => { c = Math.max(c, laden(now, k, P.phase === 'ziel' && s === P.sa, 900, pow => P.shoot(pow), () => {})); }); balken(c); schrift('#btn', 'elf'); for (const p of m.pl) p.charge = 0;
    if (zwei) { schrift('#fl', 'elf'); schrift('#fr', 'elf'); }
    const ring = P.guard && P.phase === 'flug' && P.t > .02 + (m.level.save - .5) * .1, on = !menu && (live || ring); kreuz.visible = on; if (on) { const q = live ? P.aim : P.target, r = live ? Math.max(.17, P.spread(c) + .1) : .3 + Math.max(0, .1 - P.t) * 4; kreuz.position.set(PITCH.x + (live ? -.1 : .05), q.y, q.z); kreuz1.scale.setScalar(r); kreuz0.scale.setScalar(live ? .5 : .9); (kreuz1.material as THREE.MeshBasicMaterial).color.set(live ? c > .82 ? '#ff5a3c' : '#ffd23a' : '#ff5a3c'); }
  }
  function elferUi() {
    const P = m.mode === 'pen' || m.mode === 'end' && m.pen && !menu ? m.pen : null; document.body.classList.toggle('elf', !!P); document.body.classList.toggle('halt', !!P && !P.mine); punkt.visible = !!P; if (!P) { kreuz.visible = false; elfTxt = ''; return; } punkt.position.x = P.spot;
    const n = Math.max(5, P.res[0].length, P.res[1].length), t = [0, 1].map(k => `<div>${Array.from({ length: Math.min(5, n) }, (_, i) => { const v = P.res[k][i + n - 5]; return `<i class="${v === 1 ? 'ja' : v === 0 ? 'nein' : i + n - 5 === P.res[k].length && P.team === k && P.phase !== 'fertig' ? 'dran' : ''}"></i>`; }).join('')}</div>`).join(''); if (t !== elfTxt) $('#elf').innerHTML = elfTxt = t;
  }

  // ---------- Größe & automatische Qualität
  let q = 2; const Q = [{ dpr: 1, brush: 0, g: 5000, px: 1.3e6 }, { dpr: 1.35, brush: 1, g: 9000, px: 2.4e6 }, { dpr: 2, brush: 1, g: 15000, px: 4.2e6 }]; // px = Obergrenze, damit 4K-Fernseher flüssig bleiben
  const resize = () => { const box = inReplay ? $('#lcd') : null, w = box ? box.clientWidth : innerWidth, h = box ? box.clientHeight : innerHeight, d = Math.min(devicePixelRatio || 1, Q[q].dpr, Math.sqrt(Q[q].px / Math.max(1, w * h))); R.setPixelRatio(d); R.setSize(w, h, false); rt.setSize(Math.round(w * d), Math.round(h * d)); rain.size(w * d * .45, h * d * .45); cam.aspect = w / h; U.vh.value = h * d; post.uniforms.asp.value = w / h; post.uniforms.px.value.set(1 / (w * d), 1 / (h * d)).multiplyScalar(d > 1.6 ? 1.15 : .8); world.grass.instanceCount = Q[q].g; };
  addEventListener('resize', resize); resize();
  // Tipps im ersten Spiel: verschwinden, sobald man es gemacht hat
  const touch = matchMedia('(pointer:coarse)').matches, TIPS: [string, () => boolean, () => boolean][] = [
    [touch ? 'Daumen links aufs Bild: laufen' : 'Pfeiltasten oder WASD: laufen', () => true, () => Math.hypot(input.x, input.z) > .5],
    ...(touch ? [['Stick weit ziehen: Sprint!', () => m.owner === m.ctl && !input.mitPad, () => !!m.seats[0].weit && m.attacking] as [string, () => boolean, () => boolean]] : []),
    ['PASS: flach zum Mitspieler', () => m.owner === m.ctl, () => input.held.pass && m.attacking],
    ['FLACH halten, loslassen: Schuss!', () => m.owner === m.ctl && m.ctl.p.x > 2, () => input.held.shoot && m.attacking],
    ['HOCH zielt unter die Latte: nicht bis Rot!', () => m.owner === m.ctl && m.ctl.p.x > 2, () => input.held.high && m.attacking],
    ['STEIL: Pass in den freien Raum', () => m.owner === m.ctl, () => input.held.thru && m.attacking],
    ['KLAUEN: Ball wegspitzeln', () => m.owner?.team === 1 && !m.owner.gk, () => input.held.shoot && !m.attacking],
    ['FLANKE, dann HOCH: Fallrückzieher!', () => m.owner === m.ctl && m.ctl.p.x > 2, () => input.held.chip && m.attacking],
    ['TRICK schräg vorbei: Übersteiger!', () => nearFoe('step'), () => input.held.trick && m.attacking],
    ['TRICK auf ihn zu: Tunnel!', () => nearFoe('tunnel') || nearFoe('lob'), () => input.held.trick && m.attacking]];
  function chance(s = m.seats[0]) { const o = m.owner; if (!o || o !== s.ctl || o.gk || o.trickCd > 0 || m.auto) return null; const h = Math.hypot(s.stick.x, s.stick.z) > .25, c = m.trickFor(o, h ? s.stick.x : Math.sin(o.head), h ? s.stick.z : Math.cos(o.head)); return c.foe ? c : null; }
  function nearFoe(k: string) { return chance()?.k === k; }
  let tip = load('tipps', 0, TIPS.length), tipT = 0, tipOn = 0;
  function tips(dt: number) {
    if (m.mode === 'pen') { const P = m.pen!, t = menu || paused ? '' : P.phase === 'fertig' ? '' : P.duell ? P.phase === 'los' || P.phase === 'ziel' && !staerke ? `Spieler ${m.seats.indexOf(P.sa!) + 1} schießt: Ecke halten, SCHUSS. Spieler ${m.seats.indexOf(P.sk!) + 1} hält.` : '' : zwei && P.phase === 'los' ? `Spieler ${m.seats.indexOf((P.sa ?? P.sk)!) + 1} ${P.sa ? 'schießt' : 'hält'}` : P.guard ? 'Halten: Stick in die Ecke!' : P.mine && !staerke && P.phase === 'ziel' && P.res[0].length < 2 ? 'Stick zielt, SCHUSS halten: Kraft' : ''; if (t) text('#tip', taste(t)); $('#tip').className = t ? 'paper on' : ''; return; }
    if (m.anstoss && !menu) { const A = m.anstoss, ja = A.pfiff > .5 && !A.los && !zwei && !paused && !inReplay && m.human(A.who); if (ja) text('#tip', taste('PASS stößt an, WEIT schlägt lang')); $('#tip').className = ja ? 'paper on' : ''; return; }
    if (m.still && m.still.act < 0 && !zwei && !menu && !paused && !inReplay && m.mode === 'play' && m.human(m.still.who)) { if (m.still.t > .9) { text('#tip', taste(m.still.k === 'ecke' ? 'Stick zielt, WEIT flankt, PASS kurz' : 'Stick zielt, PASS wirft kurz, WEIT wirft weit')); $('#tip').className = 'paper on'; } else $('#tip').className = ''; return; }
    { const o = m.owner, s = o?.gk && m.seat(o); if (s && !m.still && !menu && !paused && !inReplay && m.mode === 'play') { const rest = Math.ceil(TORWART_ZEIT - o!.hold), wer = zwei ? `Spieler ${m.seats.indexOf(s) + 1}: ` : ''; if (o!.wurf || o!.hold < .9) $('#tip').className = ''; else { text('#tip', wer + (rest <= 3 ? `Schnell abwerfen: ${Math.max(1, rest)}` : taste('Stick zielt. KURZ, WEIT oder ABSTOSS halten'))); $('#tip').className = 'paper on'; } return; } }
    const el = $('#tip'), q = TIPS[tip], live = !!q && !zwei && !menu && !paused && m.mode === 'play' && !inReplay; if (!live) { el.className = ''; return; }
    tipT += dt; if (tipT < .8) { el.className = ''; return; } if (q[1]()) tipOn = 1.2; else tipOn -= dt; const on = tipOn > 0; if (on) { text('#tip', taste(q[0])); el.className = 'paper on'; } else el.className = '';
    if (tipT > 1.6 && q[2]() || tipT > 25) { tip++; tipT = 0; tipOn = 0; store('tipps', tip); el.className = ''; }
  }
  let slow = 0, fpsA = 0, fpsN = 0;

  const mini = ($('#mini') as HTMLCanvasElement).getContext('2d')!;
  function minimap() {
    const w = 220, h = 144, k = 97 / PITCH.x, X = (x: number) => w / 2 + x * k, Z = (z: number) => h / 2 + z * k, dot = (x: number, z: number, r: number, c: string) => { mini.fillStyle = c; mini.beginPath(); mini.arc(X(x), Z(z), r, 0, 7); mini.fill(); }; mini.fillStyle = '#28435c'; mini.fillRect(0, 0, w, h); mini.strokeStyle = '#a9bfce'; mini.lineWidth = 2.5;
    mini.strokeRect(X(-PITCH.x), Z(-PITCH.z), PITCH.x * 2 * k, PITCH.z * 2 * k); mini.beginPath(); mini.moveTo(X(0), Z(-PITCH.z)); mini.lineTo(X(0), Z(PITCH.z)); mini.moveTo(X(0) + 16, Z(0)); mini.arc(X(0), Z(0), 16, 0, 7); mini.stroke();
    mini.fillStyle = '#fff'; mini.fillRect(X(-PITCH.x) - 4, Z(-2.1), 5, 4.2 * k); mini.fillRect(X(PITCH.x) - 1, Z(-2.1), 5, 4.2 * k);
    for (const p of m.pl) dot(p.p.x, p.p.z, 7, punkte[p.team]); mini.strokeStyle = '#fff'; mini.lineWidth = 3; m.seats.forEach((s, i) => { if (zwei) mini.strokeStyle = SITZ[i]; mini.beginPath(); mini.arc(X(s.ctl.p.x), Z(s.ctl.p.z), 9.5, 0, 7); mini.stroke(); }); dot(ball.p.x, ball.p.z, 4.5, '#fff');
  }
  const bubbles = [...document.querySelectorAll<HTMLElement>('.call')], bub = bubbles.map(() => ({ id: -1, t: 0, x: -999, y: 0 }));
  function calls(dt: number) { // "PASS!"-Rufe freier Mitspieler, am Bildrand festgehalten
    const mb = $('#fps').getBoundingClientRect(); const portrait = cam.aspect < 1; bub.forEach((b, i) => {
      b.t -= dt; const el = bubbles[i], ok = !menu && m.mode === 'play' && !!m.owner && m.crew(m.owner.team).length > 0; if (b.id >= 0 && (b.t <= 0 || !ok)) { b.id = -1; b.t = 1.1 + i * .9; el.classList.remove('on'); }
      if (b.id < 0 && b.t <= 0 && ok) { const p = m.pl.find(q => q.team === m.owner!.team && !q.gk && !m.human(q) && q.call > 0 && !bub.some(o => o.id === q.id)); if (p) { b.id = p.id; b.t = 1.15; el.classList.add('on'); } }
      if (b.id >= 0) { n0.copy(m.pl[b.id].p); n0.y = 1.95; n0.project(cam); let x = clamp((n0.x * .5 + .5) * innerWidth, portrait ? 48 : mb.right + 48, innerWidth - 48), y = clamp((.5 - n0.y * .5) * innerHeight, portrait && x < mb.left + 175 ? mb.bottom + 58 : 110, innerHeight * .7); const o = bub[0]; if (i && o.id >= 0 && Math.abs(o.x - x) < 80 && Math.abs(o.y - y) < 46) { if (portrait) y = o.y + 46; else x = o.x + 84; } b.x = x; b.y = y; el.style.transform = `translate(${x}px,${y}px)`; }
    });
  }

  // ---------- Hauptschleife
  function draw() { const zaun = world.group.userData.fang as THREE.Object3D[] | undefined; if (zaun) zaun.forEach((z, i) => z.visible = (i ? 1 : -1) * cam.position.x < PITCH.wx + .7); R.info.reset(); U.reflOn.value = +(WET.on && q > 0); if (U.reflOn.value) rain.mirror(R, cam); R.setRenderTarget(rt); R.clear(); R.render(scene, cam); R.setRenderTarget(null); R.render(ps, pc); }
  const ib = new V3(), ip = new V3(), ax = new V3(), dq = new THREE.Quaternion(), M = new THREE.Matrix4(), sc = new V3(), eq = new THREE.Quaternion(), ee = new THREE.Euler(); const STEP = 1 / 120; let acc = 0, last = performance.now(), frame = 0;
  function tick(now: number, forced = 0) {
    const raw = forced || Math.min(.1, (now - last) / 1000); last = now; const dt = Math.min(raw, .05); frame++;
    { const f = feier(); if (f !== document.body.classList.contains('feier')) { document.body.classList.toggle('feier', f); if (!f) $('#skip').blur(); } }
    navTick(dt); input.poll(dt); navTick(); handysZeigen(); if (!paused) { clock += dt * 1000; if (!menu && (merkT += dt) > 4) { merkT = 0; sichern(); } } actions(clock);
    const net = m.mode === 'net' && !menu, P = m.mode === 'pen' ? m.pen! : null, want = P ? P.phase === 'flug' ? P.guard ? .38 : P.duell ? .5 : .7 : P.phase === 'fertig' && P.t < .22 ? .5 : 1 : net ? (m.modeT < .16 ? .55 : m.modeT < 1 ? .2 : .45) : bullet > 0 ? .3 : 1; bullet -= dt; warp = lerp(warp, want, 1 - Math.exp(-dt * 14)); const gdt = paused ? 0 : dt * warp;
    if (!inReplay && cere < 0 && ed === -2 && !paused) { jubel.tick(m, gdt); if (jubel.patsch && !menu) sfx.abklatschen(); }
    acc += gdt; if (inReplay || ed > -2) acc = 0; while (acc >= STEP) { m.step(STEP); acc -= STEP; } const a = acc / STEP; if (!paused && ed === -2) m.flow(dt); events(); raunen(); if (nachher) { if (m.mode !== 'end' || menu) nachher = null; else if ((schluss -= dt) <= 0) { const f = nachher; nachher = null; f(); } } if (m.mode === 'replay' && !inReplay) startReplay();
    if (m.mode !== 'banner' || m.modeT > 1.55) { if ($('#goal').className) $('#goal').className = ''; }
    ib.lerpVectors(ball.prev, ball.p, a); if (ball.prev.distanceToSquared(ball.p) > 4) ib.copy(ball.p); U.time.value += gdt; U.rt.value += paused || inReplay && rep.paused ? 0 : inReplay ? dt * rep.speed : gdt; U.focus.value.set(focus.x, focus.z - 2.5);
    if (inReplay && !paused) replayTick(dt);
    const vis = m.mode === 'play' && !menu && !inReplay; soundMood(menu || paused || m.mode === 'end' || inReplay, mood === 3);
    world.life.update(paused || inReplay && rep.paused ? 0 : inReplay ? dt * rep.speed : gdt, ballMesh.position, m.pl, m.mode === 'banner' || cere >= 0, menu || inReplay);
    if (ed === -2) { const x = Math.abs(ballMesh.position.x); volk.update(world.fans, paused || inReplay && rep.paused ? 0 : inReplay ? dt * Math.max(.45, rep.speed) : m.mode === 'net' ? dt * .6 : dt, ballMesh.position, cere >= 0 ? 0 : m.mode === 'pen' ? .8 : smoothstep(x, PITCH.x - 9, PITCH.x - 3), focus.x, q > 0); }
    if (!vis) ring2.visible = schild2[0].visible = schild2[1].visible = ring.visible = mk.visible = aimRing.visible = aimRing2.visible = false;
    // Figuren
    if (cere >= 0 && !menu) ceremonyTick(dt);
    if (ed > -2) studio(dt);
    if (!inReplay && cere < 0 && ed === -2) {
    const party = m.mode === 'banner' || m.mode === 'end' || m.mode === 'pen' && m.pen!.phase === 'fertig' && m.pen!.t > .25;
    m.pl.forEach((p, i) => {
      const k = kids[i], own = m.owner === p, won = party && (m.pen ? m.mode === 'pen' ? m.pen.ok ? m.pen.team : 1 - m.pen.team : +(m.final[0] < m.final[1]) : m.mode === 'end' ? (m.score[0] > m.score[1] ? 0 : 1) : m.scorer) === p.team; ip.lerpVectors(p.prev, p.p, a); const fx = Math.sin(p.head), fz = Math.cos(p.head), fwd = p.v.x * fx + p.v.z * fz; let la = Math.atan2(ib.x - ip.x, ib.z - ip.z) - p.head; la = Math.atan2(Math.sin(la), Math.cos(la)); if (own && p.gk) la = p.wurf || p.diveT >= 0 || p.auf >= 0 ? 0 : Math.sin((p.hold - .7) * 1.7) * .6 * smoothstep(p.hold, .7, 1.1); // hält er den Ball, schaut er sich um
      { const h = jubel.haltung(i); if (h) k.pose = h; k.cheer = lerp(k.cheer, h ? 1 : 0, 1 - Math.exp(-gdt * (m.mode === 'net' ? 14 : 8))); if (!h && k.cheer < .02) k.pose = null; } k.sad = 0;
      k.slide = p.slide >= 0 ? 1 : 0; k.fall = p.fall > .15 ? 1 : 0; k.hold = own && p.gk ? 1 : 0; k.wurf = p.wurf?.k ?? null; if (p.wurf) k.wurfT = p.wurf.t; k.zeigen = own && p.gk && p.diveT < 0 && p.auf < 0 && !m.still ? zeigt(p.hold) : 0; { const S = m.still, w = S?.who === p && S.k === 'einwurf'; k.griff = w ? 1 : 0; if (w) { k.griffY = ball.p.y / k.mass; k.griffZ = ((ball.p.x - p.p.x) * fx + (ball.p.z - p.p.z) * fz) / k.mass; k.griffW = .15; } } k.dive = p.diveT >= 0 && p.diveT < .8 ? -p.dive * (Math.sin(p.head) < 0 ? -1 : 1) : 0; k.diveT = p.diveT; k.diveY = p.diveY / k.mass;
      const A = p.air; k.air = A ? (A.k === 'head' ? 1 : A.k === 'volley' ? 2 : 3) : 0; if (A) { k.airT = A.t < A.dur ? A.t / A.dur : 1 + (A.t - A.dur) / (A.k === 'bike' ? .5 : .32); k.airY = A.y / k.mass; if (A.k === 'volley' && k.kickT < 0 && A.dur - A.t < .15 && !A.done) { k.kick(1, .8, 'schuss', .15 - (A.dur - A.t)); } }
      { const T = p.trick, st = T?.k === 'step'; k.trick = st ? 1 : 0; if (st) { k.trickT = T!.t / .46; k.trickSide = -T!.side; } k.fooled = p.fooled > .12 && !k.slide ? 1 : 0; }
      duell(m, p, m.clock, k.duell); if (p.poke > 0 && k.kickT < 0) k.kick(0, .15, 'spitz', p.poke);
      let lxx = 0; { // was der Ball gerade macht: Dribbeltakt, Annahme, Blick
        const bx = ib.x - ip.x, bz = ib.z - ip.z, d = Math.hypot(bx, bz), S = m.still, ecke = S?.k === 'ecke' && S.who === p, spiel = m.mode === 'play' && !S, lx = p.v.x * fz - p.v.z * fx; k.ball.set(bx * fz - bz * fx, ib.y, bx * fx + bz * fz).divideScalar(k.mass);
        k.touch = own && !p.gk && !S && !m.anstoss && !p.kick && p.had && !p.trick ? 1 : -1; k.touchT = lerp(.36, .5, clamp((p.speed - 5) / 3, 0, 1)); if (k.touch > 0) k.touch = (p.touch - .05 / k.touchT + 1) % 1; /* der Ball folgt dem Takt mit kleiner Verzögerung */ if (p.kick) k.kickA = lerp(k.kickA, drall(p), .5);
        const nah = -((ball.v.x - p.v.x) * bx + (ball.v.z - p.v.z) * bz) / (d || 1), kommt = spiel && !m.owner && m.target === p && !p.air && k.ball.z > -.15 && nah > .5 && d - .5 < nah * .16; k.fang = !p.kick && (kommt && ib.y < .6 || own && !p.gk && !S && p.ownT < .16 && ib.y < .6) ? 1 : 0; k.brust = kommt && ib.y >= .6 && ib.y < 1.35 ? 1 : 0;
        k.bereit = spiel && !own && (p.gk ? d < 14 : d < 6 && m.owner?.team !== p.team) && p.speed < 4.5 ? 1 : 0;
        { // Torwart: Grundstellung, Hände zum Ball, wenn er auf den Körper kommt; Schütze atmet durch
          const Pe = m.mode === 'pen' ? m.pen! : null, wach = p.gk && !own && p.diveT < 0 && (spiel ? d < 14 : !!Pe && p === Pe.keeper && Pe.phase !== 'fertig'), vb = (ball.v.x * bx + ball.v.z * bz) / -(d || 1), an = wach && !m.owner && ball.in === 0 && vb > 3 && d < vb * .2 + .35 && Math.abs(k.ball.x) < .62 && ib.y < 1.8; k.tor = wach ? 1 : 0; if (Pe) k.bereit = p === Pe.shooter && Pe.phase === 'ziel' ? .45 : 0; if (p.gk && !S) { k.griff = an ? 1 : 0; if (an) { k.griffX = clamp(k.ball.x, -.5, .5); k.griffY = clamp(k.ball.y, .2, 1.62); k.griffZ = clamp(k.ball.z, .2, .36); k.griffW = .13; } } else k.griffX = 0; }
        k.nick = own && !p.gk ? .12 + .22 * (Math.sin(clock * .0021 + i * 2) > -.2 ? 1 : 0) * (p.speed > 6.5 ? .6 : 1) : d < 3 ? clamp(.35 - ib.y * .3, -.3, .3) : -.02;
        if (ecke && S!.act >= .24 - Kid.trefft(S!.b === 'pass' ? 'pass' : 'chip') && k.kickT < 0) k.kick(0, .5, S!.b === 'pass' ? 'pass' : 'chip'); lxx = lx; }
      k.root.position.copy(ip); k.root.rotation.y = p.head; if (k.footDown && p.speed > 2.5 && !menu && (own || m.human(p)) && !p.air) { von((ip.x - focus.x) / 12); sfx.schritt(clamp((p.speed - 2.5) / 6, 0, 1), PITCH.boden); von(0); } k.update(gdt, p.slide >= 0 || p.diveT >= 0 || (jubel.haltung(i)?.knie ?? 0) > .2 ? 0 : p.speed / k.mass, p.accX * fz - p.accZ * fx, p.accX * fx + p.accZ * fz, clamp(la, -.9, .9) * (own && !p.gk ? .3 : 1), lxx, fwd);
      if (!paused && !menu) { if (k.footDown && p.speed > 1.5 && !p.air && p.slide < 0) spuren.schritt(ip.x, ip.z, p.head, k.phase < .5 ? -1 : 1, p.speed); if (p.slide > 0 && p.slide < .7) spuren.rutscht(i, ip.x, ip.z, p.v.x, p.v.z, gdt); }
      if (WET.on && (k.footDown && p.speed > 2 || p.slide > 0 && p.slide < .4 && frame % 4 === 0) && puddle(ip.x, ip.z) > 0) { rain.ripple(ip.x, ip.z); puff(n0.set(ip.x, .05, ip.z), 3 + p.speed * .6, 1.2 + p.speed * .22, 'water'); if (Math.abs(ip.x - focus.x) < 12) sfx.splash(p.speed * .5); } else if (k.footDown && p.speed > 6.5) puff(n0.set(ip.x, .04, ip.z), 2, 1.5, 'grass'); if (p.slide > 0 && p.slide < .4 && frame % 2) puff(n0.set(ip.x, .05, ip.z), 2, 2, 'grass');
    });
    const c = kids[m.ctl.id].root.position; ring.visible = vis; mk.visible = vis && !zwei; ring.position.set(c.x, .045, c.z); mk.position.set(c.x, 1.96 + Math.sin(now * .006) * .04, c.z);
    ring.geometry.setDrawRange(0, zwei || input.mitPad ? Math.ceil(m.ctl.stam * 40) * 6 : Infinity); ring2.visible = vis && !!zwei; const elf = !!zwei && m.mode === 'pen' && !menu;
    schild2.forEach((q, i) => { const s = m.seats[i], P = m.pen, da = !!zwei && !!s && (vis || elf && (s === P!.sa || s === P!.sk)); q.visible = da; if (!da) return; const o = kids[s.ctl.id].root.position; q.position.set(o.x, (s.ctl.air ? 2.2 : 2) + Math.sin(now * .006 + i) * .03, o.z); q.quaternion.copy(cam.quaternion); q.scale.setScalar(elf && s === P!.sk && !P!.guard ? .75 : elf ? .5 : weite); if (i) { ring2.position.set(o.x, .045, o.z); ring2.geometry.setDrawRange(0, Math.ceil(s.ctl.stam * 40) * 6); } });
    const TW = vis && m.owner?.gk && m.human(m.owner) ? m.owner : null; if (TW) { aimRing.visible = aimRing2.visible = false; if (!TW.wurf && m.bereit(TW)) { if (TW.charge > 0) { aimRing.visible = aimRing2.visible = true; const { L } = m.landung(TW, TW.charge); aimRing.position.set(L.x, .045, L.z); aimRing2.position.copy(aimRing.position); } else for (const [R2, w] of [[aimRing, false], [aimRing2, true]] as const) { const q = m.empfaenger(TW, w); if (q) { const c = kids[q.id].root.position; R2.visible = true; R2.position.set(c.x, .045, c.z); } } } }
    else { const tgt = vis && m.owner && m.human(m.owner) ? m.aim(m.owner) : vis && m.target && !m.human(m.target) && m.crew(m.target.team).length ? m.target : null; aimRing.visible = aimRing2.visible = !!tgt; if (tgt) { const q = kids[tgt.id].root.position; aimRing.position.set(q.x, .045, q.z); aimRing2.position.copy(aimRing.position); } }
    // Ball
    ballMesh.position.copy(ib); ballSh.position.copy(ib); ax.set(ball.v.z, 0, -ball.v.x); const w = ax.length(); if (w > .05) ballMesh.quaternion.premultiply(dq.setFromAxisAngle(ax.divideScalar(w), w * gdt / BALL_R));
    if (!menu && !paused && (m.mode === 'play' || m.mode === 'net')) rep.record(m, ib);
    }
    for (const G of goals) if (!inReplay && (ball.in === G.side || frame % 8 === 0)) G.rebuild();
    const pdt = inReplay ? dt * rep.speed * (rep.paused ? 0 : 1) : gdt; parts.forEach((p, i) => { p.l -= pdt; p.v.y -= p.g * pdt; p.v.multiplyScalar(1 - 1.5 * pdt); p.p.addScaledVector(p.v, pdt); if (p.p.y < .02) p.p.y = .02; p.r += p.w * pdt; M.compose(p.p, eq.setFromEuler(ee.set(p.r, p.r * .7, p.r * .4)), sc.setScalar(p.l > 0 ? p.s * Math.min(1, p.l * 3) : 0)); pm.setMatrixAt(i, M); }); pm.instanceMatrix.needsUpdate = true;
    if (!paused && !inReplay && cere < 0 && ed === -2) camera(dt, ib); calls(gdt); tips(dt); if (frame % 3 === 0) minimap(); mk.quaternion.copy(cam.quaternion);
    { const z = m.pen ? m.pen.goals : m.score; text('#s1', '' + z[0]); text('#s2', '' + z[1]); } const sec = Math.ceil(menu ? m.dauer : m.time); text('#clock', m.pen ? 'Elfer' : `${String(sec / 60 | 0).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`); $('#time').classList.toggle('hot', !menu && !m.pen && sec <= 10); legende(dt); { const p = m.ctl; text('#wer', zwei || m.pen ? '' : p.team ? '' : NAMES[p.id] + ' · ' + STARK[mein.kinder[p.id].stark][0]); } $('#stam').style.transform = `scaleX(${m.ctl.stam})`;
    { const B = m.mode === 'aus' ? smoothstep(m.modeT, .56, .78) : Math.max(0, blende - (paused ? 0 : dt / .22)); if (B !== blende) $('#blende').style.opacity = '' + (blende = B); }
    document.body.classList.toggle('cine', !menu && m.mode !== 'play' && m.mode !== 'aus' && m.mode !== 'pen'); elferUi(); post.uniforms.close.value = net ? 1 : 0;
    for (const k of kids) k.linie!.visible = q > 0; // Tuschelinie nur, solange das Gerät flott genug ist
    post.uniforms.brush.value = brushOn && Q[q].brush ? 1 : 0; post.uniforms.rush.value = lerp(post.uniforms.rush.value, vis && m.ctl.speed > 7.4 ? .4 : net ? .5 * (1 - smoothstep(m.modeT, 0, .5)) : 0, 1 - Math.exp(-dt * 8));
    spuren.tick(kids, ballMesh.position, cam, paused || inReplay && rep.paused ? 0 : inReplay ? dt * rep.speed : gdt, !menu && !inReplay && ed === -2 && ballMesh.visible); draw();
    if (!forced) { fpsA += raw; fpsN++; if (fpsA > 1.5) { const f = fpsN / fpsA; fps = Math.round(f); text('#fps', fps + ' fps'); fpsA = fpsN = 0; if (f < 48 && now > 3000) { if (++slow >= 2 && q > 0) { q--; slow = 0; resize(); } } else slow = 0; } }
  }
  // ---------- Liga und Turnier auf mehreren Geräten und neueste Fassung, nur auf der eigenen Seite
  const LS: Record<Fach, Record<keyof Daten, string>> = { liga: { liga: 'kk-ligastand', team: 'kk-ligateam', spiel: 'kk-liga' }, cup: { liga: 'kk-cup', team: 'kk-team', spiel: 'kk-lauf' } }, eigen = self === top, offen = () => !$('#card').hidden;
  const hier = (F: Fach): Daten => ({ liga: speicher(LS[F].liga), team: speicher(LS[F].team), spiel: speicher(LS[F].spiel) });
  /** Stand vom anderen Gerät übernehmen: nie mitten im Spiel oder beim Umziehen; ein pausiertes Spiel derselben Art wird dabei verlassen, dort geht es ja schon weiter */
  function uebernehmen(F: Fach, d: Daten) {
    const dran = paused && (F === 'liga' ? liga.on : cup.on); if (ed !== -2 || !offen() || auf === 'kader' || document.body.classList.contains('sieg') || dran && auf !== 'pau') return false;
    if (dran) { menu = true; home(); } const inLiga = imLiga; ablegen(); try { for (const k of ['liga', 'team', 'spiel'] as const) { const v = d[k]; v === null ? localStorage.removeItem(LS[F][k]) : localStorage.setItem(LS[F][k], v); } } catch { return false; }
    if (F === 'liga') { liga.laden(); if (inLiga) nimm(false); ligaTeam = d.team ? lesen(d.team, VEREIN) : null; if (inLiga) nimm(true); } else { cup.laden(); frei = lesen(d.team); if (!imLiga) { mein = frei; setFoe(foe); } }
    if (auf === 'main') startseite(); else if (F === 'liga' && (auf === 'liga' || auf === 'verein')) ligaIntro(); else if (F === 'cup' && auf === 'cupc') cupIntro(); toast('Neuester Stand geladen'); return true;
  }
  const js = (t: string | null) => { try { return JSON.parse(t ?? 'null'); } catch { return null; } };
  const kurz = (F: Fach, d: Daten) => { const s = js(d.liga), p = js(d.spiel), n = F === 'liga' ? Array.isArray(s?.erg) ? s.erg.length : 0 : clamp(+s?.r || 0, 0, CUP.length - 1), P = F === 'cup' && Array.isArray(s?.won) ? s.won.reduce((a: number, b: number) => a + (+b || 0), 0) : 0; return (F === 'liga' ? `Saison ${+s?.saison || 1}, ${n >= TAGE ? 'fertig' : `${n + 1}. Spieltag`}` : `${CUP[n].runde}${+s?.lost ? `, ${+s.lost}× verloren` : ''}${P ? `, ${P} ${P > 1 ? 'Pokale' : 'Pokal'}` : ''}`) + (Array.isArray(p?.score) && p.r === n ? `, angefangen ${p.score.map(Number).join(' : ')}` : '') + (d.team ? `, Team ${lesen(d.team, F === 'liga' ? VEREIN : undefined).name}` : ''); };
  const leer = (F: Fach, d: Daten) => { if (d.team || d.spiel) return false; const s = js(d.liga); return !s || !(F === 'liga' ? s.erg?.length || s.saison > 1 || s.titel?.some((n: number) => n) : s.r || s.lost || s.won?.some((n: number) => n)); };
  /** gewonnene Pokale gehen bei der Wahl nicht verloren: je Farbe zählt die höhere Zahl */
  const misch = (F: Fach, d: Daten, o: Daten): Daten => { const a = js(d.liga), b = js(o.liga), k = F === 'liga' ? 'titel' : 'won'; if (!Array.isArray(b?.[k]) || !b[k].some((n: number, i: number) => n > (+a?.[k]?.[i] || 0))) return d; const m = [0, 1, 2].map(i => Math.max(+a?.[k]?.[i] || 0, +b[k][i] || 0)); return { ...d, liga: JSON.stringify(a ? { ...a, [k]: m } : F === 'liga' ? { v: 1, saison: 1, erg: [], titel: m } : { v: 2, r: 0, lost: 0, res: [], won: m }) }; };
  const abgl = new Abgleich(hier, uebernehmen, leer, misch, () => abglUi()), scanner = new Scanner($('#av') as HTMLVideoElement); let aus2 = false, zeigQr = false, scannt = false, warnA = '';
  const wann = (t: number) => { const s = (Date.now() - t) / 1000; return s < 90 ? 'gerade eben' : s < 5400 ? `vor ${Math.round(s / 60)} Minuten` : new Date(t).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' Uhr'; };
  function abglUi() {
    const z = abgl.zustand, an = abgl.an; text('#abs', warnA || (!an ? z === 'schluessel' ? 'Dieser Schlüssel stimmt nicht. Kopiere ihn bei GitHub noch einmal ganz.' : z === 'rechte' ? 'Der Schlüssel darf keine Notizen schreiben. Lege über den Knopf einen neuen an.' : z === 'offline' ? 'Keine Verbindung zu GitHub. Bist du online?' : z === 'fehler' ? 'GitHub antwortet gerade nicht richtig. Versuche es gleich noch einmal.' : 'Spiele Liga und Turnier auf Handy und Tablet weiter. Der Stand liegt dafür als geheime Notiz in deinem GitHub-Konto.'
      : z === 'laeuft' ? 'Gleicht ab …' : z === 'offline' ? 'Kein Internet. Der Stand wird später abgeglichen.' : z === 'schluessel' ? 'Der Schlüssel gilt nicht mehr. Schalte aus und richte neu ein.' : z === 'rechte' ? 'GitHub erlaubt das Speichern nicht. Schalte aus und richte neu ein.' : z === 'fehler' ? 'GitHub antwortet gerade nicht. Es wird gleich noch einmal versucht.' : z === 'streit' ? 'Auf beiden Geräten wurde weitergespielt.' : z === 'wartet' ? 'Ein neuer Stand wartet, bis du im Menü bist.' : `Eingeschaltet. Zuletzt abgeglichen: ${wann(abgl.zeit)}`));
    $('#aaus').hidden = an || scannt; $('#aan').hidden = !an || scannt; $('#ascan').hidden = !scannt; $('#aqr').hidden = !zeigQr || !an; if (zeigQr && an && !$('#aq').firstChild) $('#aq').innerHTML = qr(abgl.code, ''); if (!zeigQr) $('#aq').replaceChildren(); text('#ageraet', zeigQr ? 'Code ausblenden' : 'Anderes Gerät verbinden'); text('#aweg', aus2 ? 'Wirklich ausschalten?' : 'Hier ausschalten'); ($('#ajetzt') as HTMLButtonElement).disabled = z === 'laeuft'; $('#acode').hidden = !Scanner.geht();
  }
  /** Vor dem Weiterspielen kurz nachsehen, ob es anderswo schon weiterging; ohne Netz geht es nach spätestens 2,5 s los */
  function frisch(q: string, f: () => void) {
    if (abgl.dort) return streit(); if (!abgl.an || abgl.alter < 15000 || !navigator.onLine) return f(); if (wartend) return; wartend = true; const da = auf; text(q, 'Gleicht ab …'); abgl.wach();
    void Promise.race([abgl.los(), new Promise(r => setTimeout(r, 2500))]).then(() => { wartend = false; if (auf !== da || !offen()) return; if (abgl.dort) return streit(); da === 'main' ? startseite() : da === 'cupc' ? cupIntro() : ligaIntro(); f(); });
  } let wartend = false;
  const streit = () => { const d = abgl.dort; if (!d) return; const F = d.fach; text('#streit h1', F === 'liga' ? 'Welche Liga?' : 'Welches Turnier?'); text('#streit p', F === 'liga' ? 'Die Liga ist auf beiden Geräten verschieden. Einer der beiden Stände wird überschrieben, Titel bleiben.' : 'Turnier und Team sind auf beiden Geräten verschieden. Einer der beiden Stände wird überschrieben, Pokale bleiben.'); text('#shier small', kurz(F, hier(F))); text('#sdort small', `${kurz(F, d.daten)} · ${wann(d.zeit)}`); geh('streit'); };
  if (eigen) {
    $('#abgb').hidden = false; ($('#ahol') as HTMLAnchorElement).href = HOLEN; const ak = $('#ak') as HTMLInputElement, zu = () => { scanner.stopp(); scannt = zeigQr = aus2 = false; warnA = ''; ak.value = ''; };
    $('#abgb').onclick = () => { unlock(); sfx.click(); zu(); abglUi(); geh('abgl'); }; $('#abz').onclick = () => { sfx.click(); if (scannt) { zu(); return abglUi(); } zu(); geh('ein'); };
    const ein = async (t: string) => { warnA = 'Verbinde mit GitHub …'; abglUi(); const ok = await abgl.ein(t); warnA = ''; if (ok) { ak.value = ''; sfx.klatschen(3, 1.2); } abglUi(); if (abgl.dort && auf === 'abgl') streit(); };
    $('#aein').onclick = () => { sfx.click(); ak.blur(); void ein(ak.value); }; ak.onkeydown = e => { if (e.key === 'Enter') $('#aein').click(); };
    $('#acode').onclick = async () => { sfx.click(); scannt = true; warnA = 'Zeige auf dem anderen Gerät unter „Anderes Gerät verbinden“ den Code und halte ihn vor die Kamera.'; abglUi(); try { const t = await scanner.los(); if (!t) return; sfx.trick(); scannt = false; await ein(t); } catch { scannt = false; warnA = 'Die Kamera ist nicht erlaubt. Du kannst den Schlüssel auch einfügen.'; abglUi(); } };
    $('#adreh').onclick = () => { sfx.click(); void scanner.drehen(); }; $('#ajetzt').onclick = () => { sfx.click(); abgl.wach(); void abgl.los().then(() => { if (abgl.dort && auf === 'abgl') streit(); }); }; $('#ageraet').onclick = () => { sfx.click(); zeigQr = !zeigQr; aus2 = false; abglUi(); };
    $('#aweg').onclick = () => { sfx.click(); if (!aus2) { aus2 = true; return abglUi(); } zu(); abgl.aus(); }; for (const [q, h] of [['#shier', true], ['#sdort', false]] as const) $(q).onclick = () => { sfx.click(); void abgl.waehle(h).then(() => { if (abgl.dort) streit(); else if (auf === 'streit') startseite(); }); };
    // solange nach dem Abpfiff das Ergebnis noch nicht eingetragen ist, bleibt der Stand hier
    const darf = () => !((liga.on || cup.on) && m.mode === 'end' && !offen()); setInterval(() => { if (document.hidden) return; abgl.tick(darf() && (offen() || liga.on || cup.on), offen() && ed === -2 && auf !== 'kader'); if (abgl.dort && offen() && ed === -2 && ['main', 'liga', 'cupc'].includes(auf)) streit(); }, 1000);
    document.addEventListener('visibilitychange', () => { if (!darf()) return; abgl.wach(); void abgl.los(); }); addEventListener('online', () => { abgl.wach(); void abgl.los(); });
    // Neueste Fassung: beim Zurückkommen und ab und zu nachsehen; geladen wird nur auf der Startseite, nie im Spiel und nicht, solange ein Handy verbunden ist
    const stand = document.querySelector<HTMLMetaElement>('meta[name=stand]')?.content; let getippt = 0, gesucht = -1e9, laedt = false; for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { getippt = performance.now(); }, true);
    const frei = () => auf === 'main' && offen() && menu && ed === -2 && !wartend && !funk.da.length && !document.hidden && performance.now() - getippt > 1500;
    const neueste = async () => {
      if (!stand || laedt || !frei() || performance.now() - gesucht < 60000) return; gesucht = performance.now(); laedt = true; try {
        const n = (await (await fetch('stand.txt?' + Date.now(), { cache: 'no-store' })).text()).trim(); if (!/^[0-9a-f]{12}$/.test(n) || n === stand) return;
        const t = await (await fetch(location.pathname, { cache: 'reload' })).text(); if (!t.includes(`name="stand" content="${n}"`)) return; // die neue Seite ist noch nicht überall angekommen
        await abgl.los(); for (let i = 0; i < 40 && !frei(); i++) await new Promise(r => setTimeout(r, 500)); if (frei()) { toast('Neue Version wird geladen'); setTimeout(() => location.reload(), 500); }
      } catch { /* ohne Netz bleibt es bei dieser Fassung */ } finally { laedt = false; } };
    if (stand && isSecureContext) { void navigator.serviceWorker?.register('sw.js').catch(() => {}); void navigator.storage?.persist?.().catch(() => {}); } // startet auch ohne Internet; Spielstände nicht wegräumen, wenn der Speicher knapp wird
    setInterval(() => void neueste(), 2000); document.addEventListener('visibilitychange', () => { if (!document.hidden) gesucht = -1e9; });
  }
  setOrt(load('platz', 0, PLACES.length - 1)); setRegen(load('regen', 0, 1)); optUi(); setFoe(FREUNDE); m.demo(); R.compile(scene, cam); startseite(); if (eigen) { abglUi(); void abgl.los(); }
  (window as any).__g = { funk, abgl, uebernehmen, leser, volk, jubel, ceremony, get ligaTeam() { return ligaTeam; }, kaderLooks: () => KADER.map((_, i) => tragen(standard(), holen(i), 1)), V3, PITCH, scene, m, kids, rep, cup, cups: CUP, liga, vereine: VEREINE, verein, ligaEnd, fig: (l: Look) => new Kid(l, true), kleid, freunde: FREUNDE, zeichne: draw, foe: () => foe.name, einkleiden, wechseln, lesen, get mein() { return mein; }, set mein(v) { mein = v; ablegen(); setFoe(foe); }, measure, get life() { return world.life; }, setOrt(i: number) { setOrt(i); setRegen(nass); m.demo(); }, setRegen, rain, setMood(i: number) { mood = i; applyMood(); }, input, cam, tick, R, post, setQ(n: number) { q = n; resize(); }, get draw() { return { tris: R.info.render.triangles, calls: R.info.render.calls }; } };
  // Android nimmt Spielen im Hintergrund manchmal die Grafik weg: Stand sichern, anhalten, und wenn sie nicht zurückkommt, neu laden – die Partie steht dann unter „Weiterspielen“
  canvas.addEventListener('webglcontextlost', () => { sichern(); pause(); const seh = () => { if (!R.getContext().isContextLost()) return; if (document.hidden) document.addEventListener('visibilitychange', () => setTimeout(seh, 3000), { once: true }); else location.reload(); }; setTimeout(seh, 5000); }); canvas.addEventListener('webglcontextrestored', () => { last = performance.now(); resize(); });
  R.setAnimationLoop(t => { if (!(window as any).__pause) tick(t); });
  $('#load').remove();
}
setTimeout(() => { try { start(); } catch (e) { console.error(e); $('#load').textContent = 'Der Bolzplatz konnte nicht geladen werden (' + (e as Error).message + '). Dein Browser braucht WebGL 2.'; } }, 50);
