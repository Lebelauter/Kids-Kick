import * as THREE from 'three';
import { U, PITCH, initPaint, paint, flatShadow, COMMON } from './paint';
import { buildWorld } from './world';
import { Goal } from './goal';
import { Kid } from './kid';
import { Input, Btn } from './input';
import { sfx, unlock, muted, setMuted } from './sound';

const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const { clamp, lerp, smoothstep } = THREE.MathUtils, V3 = THREE.Vector3;
THREE.ColorManagement.enabled = false;

function start() {
  const canvas = $('#c') as HTMLCanvasElement;
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  R.outputColorSpace = THREE.LinearSRGBColorSpace; R.info.autoReset = false;
  initPaint();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .3, 260), world = buildWorld(scene);
  const goals = [new Goal(-1, scene), new Goal(1, scene)];

  // ---------- Nachbearbeitung: Pinsel-Filter, Farbstimmung, Vignette
  const rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, stencilBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedInt248Type) }); rt.depthTexture!.format = THREE.DepthStencilFormat;
  const post = new THREE.ShaderMaterial({
    uniforms: { t: { value: rt.texture }, dp: { value: rt.depthTexture }, px: { value: new THREE.Vector2() }, brush: { value: 1 }, close: { value: 0 }, rush: { value: 0 }, time: U.time, asp: { value: 1 } }, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `varying vec2 u; uniform sampler2D t, dp; uniform vec2 px; uniform float brush, close, rush, time, asp;
      vec4 sec(vec2 a, vec2 b){ vec3 m=vec3(0.), s=vec3(0.); for(int i=0;i<=2;i++) for(int j=0;j<=2;j++){ vec3 c=texture2D(t,u+(a*float(i)+b*float(j))*px).rgb; m+=c; s+=c*c; } m/=9.; s=abs(s/9.-m*m); return vec4(m,s.r+s.g+s.b); }
      float h(float n){ return fract(sin(n)*43758.5); }
      float dist(vec2 p){ float z=texture2D(dp,p).r; return .3*260./(260.-z*259.7); }
      void main(){ vec3 c;
        if(close>.01){ // Nahaufnahme: Hintergrund weich wie nasse Farbe
          float r=smoothstep(6.8,15.,dist(u))*close*.035; c=vec3(0.); float w=0.;
          for(int i=0;i<40;i++){ float f=float(i)+.5, a=f*2.39996; vec2 p=u+vec2(cos(a),sin(a)*asp)*sqrt(f/40.)*r; float k=.02+smoothstep(6.,8.,dist(p)); vec3 q=texture2D(t,p).rgb; k*=1.+dot(q,q)*.8; c+=q*k; w+=k; } c/=w; }
        else if(brush>.5){ vec4 q[4]; q[0]=sec(vec2(1,0),vec2(0,1)); q[1]=sec(vec2(-1,0),vec2(0,1)); q[2]=sec(vec2(1,0),vec2(0,-1)); q[3]=sec(vec2(-1,0),vec2(0,-1));
          vec3 a=vec3(0.); float w=0.; for(int i=0;i<4;i++){ float k=1./(1e-4+pow(q[i].w*60.,3.)); k=min(k,1e4); a+=q[i].rgb*k; w+=k; } c=mix(a/w,texture2D(t,u).rgb,.18); }
        else c=texture2D(t,u).rgb;
        float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,1.09); c=mix(c,c*c*(3.-2.*c),.28);
        vec2 d=u-vec2(.02,1.02); c+=vec3(1.,.74,.38)*.15*exp(-dot(d,d)*2.2);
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
  const ball = { p: new V3(), v: new V3(), prev: new V3(), curl: 0, in: 0 as number };

  // ---------- Spielfigur
  const kid = new Kid({ skin: '#d9976b', hair: '#2f2024', style: 'wild', shirt: '#1f9c93', trim: '#f6efd8', shorts: '#25364b', socks: '#f6efd8', shoes: '#ec6a3a' }); scene.add(kid.root);
  const me = { p: new V3(), prev: new V3(), v: new V3(), head: 0, dash: 0, dashCd: 0, stam: 1, touchCd: 0, free: 0, own: false, charge: 0, kick: null as null | { t: number; pow: number; chip: boolean; done: boolean }, buffer: 0 };
  const ring = new THREE.Mesh(new THREE.RingGeometry(.43, .52, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f7e84f', transparent: true, opacity: .95, depthWrite: false, side: THREE.DoubleSide })); ring.renderOrder = 2; scene.add(ring);
  const mk = new THREE.Mesh(new THREE.CircleGeometry(.17, 3).rotateZ(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f7e84f' })); scene.add(mk);

  // ---------- Partikel (Grasfetzen, Funken)
  const PN = 140, parts = Array.from({ length: PN }, () => ({ p: new V3(0, -9, 0), v: new V3(), l: 0, s: 1, r: 0, w: 0 })); let pi = 0;
  const pm = new THREE.InstancedMesh(new THREE.PlaneGeometry(.05, .13), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), PN); pm.frustumCulled = false; for (let i = 0; i < PN; i++) pm.setColorAt(i, new THREE.Color('#fff')); scene.add(pm);
  const cols = { grass: ['#8fb347', '#5f8f3c', '#c2cc62'], star: ['#fff8dc', '#ffe06a', '#8fe0cf'] }, tmpC = new THREE.Color();
  const puff = (p: THREE.Vector3, n: number, pow: number, kind: keyof typeof cols, dir?: THREE.Vector3) => { for (let i = 0; i < n; i++) { const q = parts[pi]; q.p.copy(p); q.v.set((Math.random() - .5) * pow, Math.random() * pow * .8 + .6, (Math.random() - .5) * pow); if (dir) q.v.addScaledVector(dir, Math.random() * .25); q.l = .5 + Math.random() * .6; q.s = .5 + Math.random(); q.r = Math.random() * 6; q.w = (Math.random() - .5) * 20; pm.setColorAt(pi, tmpC.set(cols[kind][i % 3])); pi = (pi + 1) % PN; } pm.instanceColor!.needsUpdate = true; };

  // ---------- Spielzustand
  let mode: 'play' | 'net' | 'banner' = 'play', modeT = 0, hitGoal = goals[1], score = 0, shots = 0, shake = 0, attack = 1, warp = 1;
  const reset = (side = 1) => {
    const z = (Math.random() - .5) * 8; me.p.set(side * 3.5, 0, z); me.prev.copy(me.p); me.v.set(0, 0, 0); me.head = side * Math.PI / 2; me.kick = null; me.own = true; me.free = 0; me.charge = 0;
    ball.p.set(me.p.x + side * .6, ballR, z); ball.prev.copy(ball.p); ball.v.set(0, 0, 0); ball.curl = 0; ball.in = 0; mode = 'play'; attack = side; warp = 1; $('#goal').className = '';
  };
  const hud = () => { $('#s1').textContent = '' + score; $('#s2').textContent = '' + shots; };

  function strike(pow: number, chip: boolean) {
    const sx = input.x, sz = input.z, fx = Math.sin(me.head), fz = Math.cos(me.head), has = Math.hypot(sx, sz) > .2;
    let dx = has ? sx : fx, dz = has ? sz : fz; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    const side = Math.abs(dx) > .12 ? Math.sign(dx) : attack, gx = side * PITCH.x - ball.p.x, dist = Math.abs(gx);
    // Zielhilfe: Stick oben/unten wählt die Ecke, je genauer die Richtung, desto mehr Hilfe
    const tz = clamp(ball.p.z + dz / Math.max(.25, Math.abs(dx)) * dist * .8, -PITCH.goalW * .8, PITCH.goalW * .8), ax = gx, az = tz - ball.p.z, al = Math.hypot(ax, az);
    const dot = (dx * ax + dz * az) / al, help = al < 24 ? smoothstep(dot, .4, .82) * .94 : .25 * smoothstep(dot, .8, 1);
    dx = lerp(dx, ax / al, help); dz = lerp(dz, az / al, help); const err = (Math.random() - .5) * lerp(.02, .13, pow * pow); const a = Math.atan2(dz, dx) + err;
    if (chip) { const s = lerp(6.5, 11, pow); ball.v.set(Math.cos(a) * s, lerp(5.2, 7.2, pow), Math.sin(a) * s); }
    else {
      const s = lerp(14, 27, pow), t = al / s, aimY = pow < .82 ? lerp(.35, 1.65, pow / .82) : lerp(1.65, 3, (pow - .82) / .18);
      ball.v.set(Math.cos(a) * s, clamp((aimY - ball.p.y) / t + 4.9 * t + s * t * .035, .6, 11), Math.sin(a) * s);
      ball.curl = has ? clamp((sz * Math.cos(a) - sx * Math.sin(a)) * 1.2, -1, 1) * pow : 0;
    }
    me.own = false; me.free = .35; shake = .05 + pow * .16; sfx.kick(pow); puff(new V3(ball.p.x, .08, ball.p.z), 10 + pow * 14, 2.4 + pow * 2, 'grass', ball.v); shots++; hud();
  }

  const n = new V3(), rel = new V3(), dir = new V3();
  let leadA = 0, touch = 0, accX = 0, accZ = 0;
  function step(dt: number) {
    me.prev.copy(me.p); ball.prev.copy(ball.p); me.touchCd -= dt; me.free -= dt; me.dashCd -= dt; me.dash -= dt; me.buffer -= dt;
    // --- Laufen: schnell am Stick, schwerer bei hohem Tempo
    const live = mode === 'play', ix = live ? input.x : 0, iz = live ? input.z : 0, sprint = live && input.held.dash && me.stam > .02, il = Math.hypot(ix, iz);
    me.stam = clamp(me.stam + (sprint && il > .3 ? -dt / 5 : dt / 4), 0, 1);
    let top = (sprint ? 8.1 : 5.7) * (me.own ? .94 : 1); if (me.charge > 0 && input.held.shoot) top *= .82; if (me.kick) top *= .7; if (me.dash > 0) top = 10.5;
    const tx = ix * top - me.v.x, tz = iz * top - me.v.z, tl = Math.hypot(tx, tz), sp0 = Math.hypot(me.v.x, me.v.z), acc = (il > .1 ? lerp(38, 23, clamp(sp0 / 8, 0, 1)) : 20) * (me.dash > 0 ? 2.4 : 1), k = Math.min(1, acc * dt / Math.max(tl, 1e-4));
    me.v.x += tx * k; me.v.z += tz * k; accX = lerp(accX, tx * k / dt, dt * 14); accZ = lerp(accZ, tz * k / dt, dt * 14);
    me.p.x = clamp(me.p.x + me.v.x * dt, -20.5, 20.5); me.p.z = clamp(me.p.z + me.v.z * dt, -13, 13);
    for (const s of [-1, 1]) for (const z of [-PITCH.goalW, PITCH.goalW]) { const dx = me.p.x - s * PITCH.x, dz = me.p.z - z, d = Math.hypot(dx, dz); if (d < .3) { me.p.x += dx / d * (.3 - d); me.p.z += dz / d * (.3 - d); } }
    const sp = Math.hypot(me.v.x, me.v.z);
    if (sp > .5) { const w = Math.atan2(me.v.x, me.v.z); let d = w - me.head; d = Math.atan2(Math.sin(d), Math.cos(d)); me.head += d * Math.min(1, dt * 15); }

    // --- Ballführung: echte Berührungen, dazwischen rollt der Ball frei
    rel.copy(ball.p).sub(me.p); rel.y = 0; const dist = rel.length(); const was = me.own;
    me.own = live && me.free <= 0 && ball.p.y < .75 && (dist < (was ? 1.9 : .72)) && ball.in === 0;
    if (me.own && !was) { ball.v.multiplyScalar(.25); ball.curl = 0; sfx.touch(); }
    if (me.own && !me.kick) {
      if (il > .15) dir.set(ix / il, 0, iz / il); else dir.set(Math.sin(me.head), 0, Math.cos(me.head));
      // Berührungs-Rhythmus: Ball wird angetippt, rollt ein Stück vor, wird eingeholt. Haken schwenken ihn schnell um den Fuß.
      const fast = clamp((sp - 5) / 3, 0, 1), run = clamp(sp / 3, 0, 1);
      if (!was) { leadA = Math.atan2(rel.x, rel.z); touch = .5; }
      let da = Math.atan2(dir.x, dir.z) - leadA; da = Math.atan2(Math.sin(da), Math.cos(da)); leadA += clamp(da, -dt * 15, dt * 15);
      touch += dt / lerp(.36, .5, fast); if (touch >= 1) { touch = 0; if (sp > 2) { sfx.touch(); if (fast > .4) puff(new V3(ball.p.x, .06, ball.p.z), 3, 1.4, 'grass'); } }
      const lead = lerp(.4, .5 + lerp(.24, .75, fast) * 4 * touch * (1 - touch) * Math.max(0, Math.cos(da)), run);
      const wx = me.p.x + Math.sin(leadA) * lead - ball.p.x, wz = me.p.z + Math.cos(leadA) * lead - ball.p.z, q = 1 - Math.exp(-dt * 26);
      ball.v.x = lerp(ball.v.x, me.v.x + clamp(wx * 16, -9, 9), q); ball.v.z = lerp(ball.v.z, me.v.z + clamp(wz * 16, -9, 9), q);
    }

    // --- Schuss: Treffmoment kurz nach dem Ausholen
    if (me.kick) {
      const q = me.kick; q.t += dt;
      if (!q.done && q.t < .13 && dist < 1.4) { const a = 1 - Math.exp(-dt * 22), fx = Math.sin(me.head), fz = Math.cos(me.head); ball.p.x = lerp(ball.p.x, me.p.x + fx * .5, a); ball.p.z = lerp(ball.p.z, me.p.z + fz * .5, a); ball.v.x = me.v.x; ball.v.z = me.v.z; }
      if (!q.done && q.t >= .13) { q.done = true; if (dist < 1.5 && ball.p.y < 1.5 && live) strike(q.pow, q.chip); }
      if (q.t > .34) me.kick = null;
    } else if (me.buffer > 0 && dist < 1.25 && ball.p.y < 1.4 && live) { me.buffer = 0; me.kick = { t: 0, pow: bufPow, chip: bufChip, done: false }; kid.kick(1, bufPow); }

    // --- Ball
    const b = ball; const air = b.p.y > ballR + .01, s = b.v.length();
    b.v.multiplyScalar(1 - Math.min(.5, .0075 * s * dt)); b.v.y -= 9.81 * dt;
    if (Math.abs(b.curl) > .01) { const h = Math.hypot(b.v.x, b.v.z); if (h > 1) { const cx = -b.v.z / h, cz = b.v.x / h, f = b.curl * h * .42 * dt; b.v.x += cx * f; b.v.z += cz * f; } b.curl *= Math.exp(-dt * .9); }
    b.p.addScaledVector(b.v, dt);
    if (b.p.y < ballR) { b.p.y = ballR; if (b.v.y < -1.1) { sfx.bounce(-b.v.y); if (b.v.y < -4) puff(new V3(b.p.x, .05, b.p.z), 5, 1.6, 'grass'); b.v.y *= -.56; b.v.x *= .86; b.v.z *= .86; b.curl *= .4; } else b.v.y = 0; }
    if (!air) { const h = Math.hypot(b.v.x, b.v.z), f = Math.max(0, 1 - (1.7 + h * .1) * dt / Math.max(h, .01)); b.v.x *= f; b.v.z *= f; }
    // Pfosten und Latte
    for (const G of goals) {
      const gx = G.side * PITCH.x, rr = ballR + .055;
      const hit = (dx: number, dy: number, dz: number) => { const d = Math.hypot(dx, dy, dz); if (d < rr && d > 1e-5) { n.set(dx / d, dy / d, dz / d); b.p.addScaledVector(n, rr - d); const vn = b.v.dot(n); if (vn < 0) { b.v.addScaledVector(n, -vn * 1.62); if (vn < -3) { sfx.post(); shake = .15; puff(b.p, 9, 3, 'star'); } } } };
      for (const z of [-PITCH.goalW, PITCH.goalW]) if (b.p.y < PITCH.goalH) hit(b.p.x - gx, 0, b.p.z - z);
      if (Math.abs(b.p.z) < PITCH.goalW) hit(b.p.x - gx, b.p.y - PITCH.goalH, 0);
      const out = b.p.x * G.side - PITCH.x, po = b.prev.x * G.side - PITCH.x, dep = G.depth(b.p);
      if (b.in === 0 && po <= ballR && out > ballR && Math.abs(b.p.z) < PITCH.goalW && b.p.y < PITCH.goalH) {
        b.in = G.side; if (mode === 'play') { mode = 'net'; modeT = 0; hitGoal = G; score++; hud(); me.own = false; $('#bar').classList.remove('on'); }
      }
      if (b.in === G.side) {
        if (dep > -ballR) { // Netz fängt den Ball weich ab
          G.normal(n); const q = dep + ballR, vn = b.v.dot(n), f = q * 105 + vn * 5; b.v.addScaledVector(n, -Math.max(0, f) * dt); const tan = Math.exp(-dt * 7), nn = b.v.dot(n); b.v.multiplyScalar(tan).addScaledVector(n, nn * (1 - tan));
          G.push(b.p, q + .02); if (vn > 6 && !netSnd) { netSnd = true; sfx.net(); puff(b.p, 26, 4.5, 'star'); }
        } else netSnd = false;
        if (Math.abs(b.p.z) > PITCH.goalW - ballR) { b.p.z = Math.sign(b.p.z) * (PITCH.goalW - ballR); b.v.z *= -.2; }
        if (out < .3 && b.v.x * G.side < 0) b.v.x *= .8;
        if (out < .25) { b.p.x = G.side * (PITCH.x + .25); b.v.x = 0; }
      } else if (out > ballR && Math.abs(b.p.z) < PITCH.goalW + ballR && dep < ballR) { // von außen ans Netz
        if (Math.abs(b.prev.z) >= PITCH.goalW) { b.p.z = Math.sign(b.prev.z) * (PITCH.goalW + ballR + .01); b.v.z *= -.3; }
        else if (G.depth(b.prev) > 0) { G.normal(n); const vn = b.v.dot(n); if (vn < 0) b.v.addScaledVector(n, -vn * 1.25); b.p.addScaledVector(n, ballR - dep); }
      }
    }
    // Hecke rundum: Ball federt zurück, kein Aus
    if (Math.abs(b.p.x) > 21.5) { b.p.x = Math.sign(b.p.x) * 21.5; b.v.x *= -.45; } if (Math.abs(b.p.z) > 13.3) { b.p.z = Math.sign(b.p.z) * 13.3; b.v.z *= -.45; }
    for (const G of goals) G.step(dt);
  }
  let netSnd = false, bufPow = 0, bufChip = false;

  // ---------- Eingaben
  const input = new Input($('#stick'), $('#knob'), $('#zone'), () => { unlock(); $('#hint').classList.add('off'); });
  const tapT: Partial<Record<Btn, number>> = {};
  function actions(now: number) {
    for (const b of input.pressed.splice(0)) {
      tapT[b] = now; if (mode !== 'play') continue;
      if (b === 'dash' && me.dashCd <= 0 && me.stam > .15) { me.dash = .17; me.dashCd = .9; me.stam -= .1; sfx.dash(); puff(new V3(me.p.x, .05, me.p.z), 9, 2.4, 'grass'); }
    }
    for (const b of input.released.splice(0)) if (b !== 'dash' && mode === 'play' && !me.kick) { bufPow = clamp((now - (tapT[b] ?? now)) / 800, .06, 1); bufChip = b === 'chip'; me.buffer = .45; }
    const held = mode === 'play' && (input.held.shoot || input.held.chip), t = input.held.shoot ? tapT.shoot : tapT.chip;
    me.charge = held ? clamp((now - (t ?? now)) / 800, 0, 1) : 0; $('#bar').classList.toggle('on', me.charge > .05); $('#fill').style.transform = `scaleX(${me.charge})`; $('#fill').style.background = me.charge > .82 ? '#e8503a' : '#ffc931';
  }

  // ---------- Kamera
  let camMode = 0, netX = 18; const names = ['Side', 'Close', 'Wide'], focus = new V3(3.5, 0, 0), look = new V3(), cp = new V3();
  $('#cam').onclick = () => { camMode = (camMode + 1) % 3; $('#cam').textContent = names[camMode]; };
  $('#snd').onclick = () => { unlock(); setMuted(!muted); $('#snd').classList.toggle('no', muted); }; $('#fx').onclick = () => { brushOn = !brushOn; $('#fx').classList.toggle('no', !brushOn); };
  function camera(dt: number, p: THREE.Vector3, bp: THREE.Vector3) {
    const portrait = cam.aspect < 1;
    if (mode === 'net') {
      const s = hitGoal.side, w = smoothstep(modeT, 0, 1.6); cam.fov = portrait ? 40 : 30;
      const bx = Math.max(PITCH.x + .7, bp.x * s); netX = modeT < .05 ? bx : lerp(netX, bx, 1 - Math.exp(-dt * 7)); cp.set(s * (netX + .75), .85 + w * .1, Math.max(bp.z, -.5) + (portrait ? 6 : 5.4) - w * .4); look.set(s * (netX + .1), Math.max(1.25, bp.y * .5 + .75), bp.z); cam.position.copy(cp);
    } else {
      cam.fov = 34; const e = 1 - Math.exp(-dt * 4.2), ld = mode === 'play' ? .42 : 0;
      focus.x = lerp(focus.x, clamp(p.x * .62 + bp.x * .38 + me.v.x * ld + (portrait ? attack * .6 : attack * 1.6), portrait ? -17 : -14, portrait ? 17 : 14), e); focus.z = lerp(focus.z, clamp(p.z * .75 + bp.z * .25 + me.v.z * ld * .5, -7.5, 8), e);
      const D = (portrait ? 21.5 : 15.5) * [1, .74, 1.35][camMode], el = .5; look.set(focus.x, .4, focus.z + (portrait ? 1.1 : -.3)); cam.position.set(look.x, look.y + Math.sin(el) * D, look.z + Math.cos(el) * D);
    }
    if (shake > .002) { cam.position.x += (Math.random() - .5) * shake; cam.position.y += (Math.random() - .5) * shake; shake *= Math.exp(-dt * 9); }
    cam.lookAt(look); cam.updateProjectionMatrix();
  }

  // ---------- Größe & automatische Qualität
  let q = 2, brushOn = true; const Q = [{ dpr: 1, brush: 0, g: 5000 }, { dpr: 1.35, brush: 1, g: 9000 }, { dpr: 2, brush: 1, g: 15000 }];
  const resize = () => { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, Q[q].dpr); R.setPixelRatio(d); R.setSize(w, h, false); rt.setSize(Math.round(w * d), Math.round(h * d)); cam.aspect = w / h; post.uniforms.asp.value = w / h; post.uniforms.px.value.set(1 / (w * d), 1 / (h * d)).multiplyScalar(d > 1.6 ? 1.15 : .8); world.grass.instanceCount = Q[q].g; };
  addEventListener('resize', resize); resize();
  let slow = 0, fpsA = 0, fpsN = 0;

  const mini = ($('#mini') as HTMLCanvasElement).getContext('2d')!;
  function minimap() {
    const w = 220, h = 144, X = (x: number) => w / 2 + x * 5.4, Z = (z: number) => h / 2 + z * 5.4; mini.fillStyle = '#28435c'; mini.fillRect(0, 0, w, h); mini.strokeStyle = '#a9bfce'; mini.lineWidth = 2.5;
    mini.strokeRect(X(-18), Z(-11.5), 36 * 5.4, 23 * 5.4); mini.beginPath(); mini.moveTo(X(0), Z(-11.5)); mini.lineTo(X(0), Z(11.5)); mini.moveTo(X(3), Z(0)); mini.arc(X(0), Z(0), 16, 0, 7); mini.stroke();
    mini.fillStyle = '#fff'; mini.fillRect(X(-18) - 4, Z(-2.1), 5, 23); mini.fillRect(X(18) - 1, Z(-2.1), 5, 23);
    mini.fillStyle = '#35c4b5'; mini.beginPath(); mini.arc(X(me.p.x), Z(me.p.z), 7.5, 0, 7); mini.fill(); mini.strokeStyle = '#fff'; mini.stroke(); mini.fillStyle = '#fff'; mini.beginPath(); mini.arc(X(ball.p.x), Z(ball.p.z), 4.5, 0, 7); mini.fill();
  }

  // ---------- Hauptschleife
  const ip = new V3(), ib = new V3(), ax = new V3(), dq = new THREE.Quaternion(), M = new THREE.Matrix4(), sc = new V3(), eq = new THREE.Quaternion(), ee = new THREE.Euler(); const STEP = 1 / 120; let acc = 0, last = performance.now(), frame = 0;
  function tick(now: number, forced = 0) {
    const raw = forced || Math.min(.1, (now - last) / 1000); last = now; const dt = Math.min(raw, .05); frame++;
    input.poll(); actions(clock += dt * 1000);
    const want = mode === 'net' ? (modeT < .16 ? .55 : modeT < 1 ? .2 : .45) : 1; warp = lerp(warp, want, 1 - Math.exp(-dt * 14)); const gdt = dt * warp;
    acc += gdt; while (acc >= STEP) { step(STEP); acc -= STEP; } const a = acc / STEP;
    ip.lerpVectors(me.prev, me.p, a); ib.lerpVectors(ball.prev, ball.p, a); U.time.value += gdt; U.focus.value.set(focus.x, focus.z - 2.5);
    if (mode !== 'play') {
      modeT += dt;
      if (mode === 'net' && modeT > 1.7) { mode = 'banner'; modeT = 0; $('#goal').className = 'on'; sfx.goal(); focus.set(clamp(me.p.x, -14, 14), 0, clamp(me.p.z, -6, 6)); }
      else if (mode === 'banner' && modeT > 2.3) reset(-hitGoal.side);
    }
    // Figur
    const sp = Math.hypot(me.v.x, me.v.z), fx = Math.sin(me.head), fz = Math.cos(me.head); let la = Math.atan2(ib.x - ip.x, ib.z - ip.z) - me.head; la = Math.atan2(Math.sin(la), Math.cos(la));
    kid.cheer = lerp(kid.cheer, mode === 'banner' ? 1 : 0, 1 - Math.exp(-dt * 8)); if (mode === 'banner') { let d = -me.head; d = Math.atan2(Math.sin(d), Math.cos(d)); me.head += d * Math.min(1, dt * 6); }
    kid.root.position.copy(ip); kid.root.rotation.y = me.head; kid.update(gdt, sp, accX * fz - accZ * fx, accX * fx + accZ * fz, clamp(la, -.9, .9) * (me.own ? .3 : 1));
    if (kid.footDown && sp > 6.5) puff(new V3(ip.x, .04, ip.z), 2, 1.5, 'grass');
    for (const f of world.fans) { const y = mode === 'banner' ? Math.abs(Math.sin(now * .012 + f.root.position.x)) * .22 : 0; f.root.position.y = y; }
    const vis = mode === 'play'; ring.visible = mk.visible = vis; ring.position.set(ip.x, .035, ip.z); mk.position.set(ip.x, 1.82 + Math.sin(now * .006) * .04, ip.z);
    // Ball
    ballMesh.position.copy(ib); ballSh.position.copy(ib); ax.set(ball.v.z, 0, -ball.v.x); const w = ax.length(); if (w > .05) ballMesh.quaternion.premultiply(dq.setFromAxisAngle(ax.divideScalar(w), w * gdt / ballR));
    const st = clamp((ball.v.length() - 13) / 40, 0, .3); ballMesh.scale.setScalar(1 + st * .3);
    for (const G of goals) if (G.side === hitGoal.side || frame % 8 === 0) G.rebuild();
    parts.forEach((p, i) => { p.l -= gdt; p.v.y -= 7 * gdt; p.v.multiplyScalar(1 - 1.5 * gdt); p.p.addScaledVector(p.v, gdt); if (p.p.y < .02) p.p.y = .02; p.r += p.w * gdt; M.compose(p.p, eq.setFromEuler(ee.set(p.r, p.r * .7, p.r * .4)), sc.setScalar(p.l > 0 ? p.s * Math.min(1, p.l * 3) : 0)); pm.setMatrixAt(i, M); }); pm.instanceMatrix.needsUpdate = true;
    camera(dt, ip, ib); if (frame % 3 === 0) minimap();
    mk.quaternion.copy(cam.quaternion); post.uniforms.close.value = mode === 'net' ? 1 : 0; document.body.classList.toggle('cine', mode !== 'play'); post.uniforms.brush.value = brushOn && Q[q].brush ? 1 : 0; post.uniforms.rush.value = lerp(post.uniforms.rush.value, mode === 'play' && sp > 7 ? .55 : mode === 'net' ? .5 * (1 - smoothstep(modeT, 0, .5)) : 0, 1 - Math.exp(-dt * 8));
    R.setRenderTarget(rt); R.clear(); R.render(scene, cam); R.setRenderTarget(null); R.render(ps, pc);
    if (!forced) { fpsA += raw; fpsN++; if (fpsA > 1.5) { const f = fpsN / fpsA; $('#fps').textContent = Math.round(f) + ' fps'; fpsA = fpsN = 0; if (f < 48 && now > 3000) { if (++slow >= 2 && q > 0) { q--; slow = 0; resize(); } } else slow = 0; } }
  }
  let clock = 0; reset(1); hud(); (window as any).__g = { V3, scene, me, ball, kid, input, cam, tick, goals, get mode() { return mode; }, R, setQ(n: number) { q = n; resize(); } };
  R.setAnimationLoop(t => { if (!(window as any).__pause) tick(t); });
  document.addEventListener('visibilitychange', () => { last = performance.now(); });
  $('#load').remove();
}
setTimeout(() => { try { start(); } catch (e) { console.error(e); $('#load').textContent = 'Der Bolzplatz konnte nicht geladen werden (' + (e as Error).message + '). Dein Browser braucht WebGL 2.'; } }, 50);
