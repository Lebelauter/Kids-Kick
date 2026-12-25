// Hinterhof: Asphalt mit Kreidebildern, Graffitimauer, Banden, Häuser ringsum, Wäsche, Katze, Lichterkette
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { U, COMMON, WATER, WET, PLACES, paint, flatShadow } from './paint';
import { bricks, chalk, yardMask, rnd, rr } from './textures';
import { Kid, Look } from './kid'; import { lights, parts } from './life'; import { sfx } from './sound';
import { tools } from './world';
export function buildYard(root: THREE.Object3D, fc: { map: THREE.Texture; glow: THREE.Texture }, looks: Look[]) {
  const { col, box, cyl, ball, norm, clusterInto, leafMesh, greens } = tools, group = new THREE.Group(); root.add(group); const P = PLACES[1], BX = P.wx + .15, BZ = P.wz + .15, WALL = 2.9;
  // ---- Boden: Asphalt im Käfig, Pflaster drumherum
  const inks = { value: chalk(P.x, BZ) }, floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 80).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { ...U, art: inks }, vertexShader: `varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: COMMON + WATER + `uniform sampler2D art; varying vec3 w;
    void main(){ vec2 p=w.xz; vec3 a=texture2D(tile,p/5.1).rgb, b=texture2D(tile,p.yx/14.+.3).rgb, c=texture2D(tile,p*vec2(.03,.041)+.2).rgb; float v=a.r*.5+b.g*.5;
      float lit=smoothstep(.44,.56,maskAt(p).r+(a.b-.5)*.16);
      vec3 L=mix(vec3(.74,.66,.55),vec3(.90,.82,.68),smoothstep(.25,.75,v)); L=mix(L,vec3(.80,.62,.50),smoothstep(.5,.7,c.g+(a.b-.5)*.3)*.45); vec3 S=mix(vec3(.33,.34,.46),vec3(.45,.44,.54),smoothstep(.25,.8,v)); S=mix(S,vec3(.28,.36,.44),smoothstep(.5,.7,c.r)*.5);
      float cr=abs(sin(p.x*.62+b.g*5.)+sin(p.y*.9+a.b*1.6+b.r*4.)); float crack=(1.-smoothstep(.0,.035,cr))*step(.52,b.b); L*=1.-crack*.3; S*=1.-crack*.25;   // Risse
      vec2 q=abs(p); float out_=max(step(${BX.toFixed(2)},q.x),step(${BZ.toFixed(2)},q.y)); vec2 s=vec2(p.x/.62+step(1.,mod(p.y/.42,2.))*.5,p.y/.42); vec2 f=abs(fract(s)-.5); float joint=smoothstep(.40,.47,max(f.x,f.y)); float r=fract(sin(dot(floor(s),vec2(12.9,78.2)))*43758.5);
      L=mix(L,mix(vec3(.72,.56,.46),vec3(.84,.70,.56),r)*(1.-joint*.35),out_); S=mix(S,mix(vec3(.30,.29,.40),vec3(.40,.37,.47),r)*(1.-joint*.35),out_);
      if(wet>.5){ L*=vec3(.66,.68,.72); S*=vec3(.78,.80,.84); }
      L*=tl; S*=ts; vec3 k=mix(S,L,lit); k=mix(k,vec3(.78,.55,.46)*mix(ts,tl,.6),(1.-abs(lit*2.-1.))*.3);
      vec4 t=texture2D(art,vec2(p.x/28.+.5,.5-p.y/16.)); float on=t.a*(1.-out_)*(.5+.5*smoothstep(.2,.6,a.g)); vec3 ink=t.rgb/max(t.a,.01); k=mix(k,ink*mix(vec3(.70,.74,.88)*ts,vec3(1.)*tl,lit),clamp(on,0.,1.)*.85);
      k*=1.+lampAt(vec3(p.x,0.,p.y))*1.25; if(wet>.5) k*=1.-.42*smoothstep(-.42,-.02,pudAt(p)+(a.b-.5)*.3); if(wet>.5) k=water(k,w,smoothstep(.015,.075,pudAt(p)+(a.b-.5)*.2+(b.g-.5)*.2-.02),.16+.26*smoothstep(.35,.65,c.g));
      gl_FragColor=vec4(k,1.); }`,
  })); floor.renderOrder = -2; group.add(floor);

  // ---- Mauern: hinten hoch mit Graffiti, an den Seiten Banden, davor nur eine Kante mit Zaun
  const uvBox = (w: number, h: number, d: number, x: number, y: number, z: number) => { const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < u.count; i++) { const nx = Math.abs(n.getX(i)) > .5, ny = Math.abs(n.getY(i)) > .5; u.setXY(i, u.getX(i) * (nx ? d : w) / 4, u.getY(i) * (ny ? d : h) / 2); } return col(g.translate(x, y, z), '#ffffff'); };
  const brick = bricks(false), solid: THREE.BufferGeometry[] = [], cast: THREE.BufferGeometry[] = [], walls: THREE.BufferGeometry[] = [], add = (...g: THREE.BufferGeometry[]) => { solid.push(...g); cast.push(...g.map(q => q.clone())); };
  const graf = paint({ map: bricks(true), noShade: true, rough: .14 }), mural = new THREE.Mesh(col(new THREE.PlaneGeometry(39, 3).translate(0, 1.4, -BZ), '#ffffff'), graf); group.add(mural);
  // Schriften kommen evtl. erst nach dem Start an: dann Graffiti und Kreide neu malen
  const ctx = document.createElement('canvas').getContext('2d')!, size = () => ['Bangers', '"Caveat Brush"'].map(f => { ctx.font = `40px ${f}, serif`; return ctx.measureText('Hinterhof 8').width; }).join(), before = size();
  Promise.all([document.fonts.load('40px Bangers'), document.fonts.load('40px "Caveat Brush"')]).then(() => { if (size() === before) return; const a = graf.uniforms.map, o = a.value as THREE.Texture, c = inks.value; a.value = bricks(true); inks.value = chalk(P.x, BZ); o.dispose(); c.dispose(); }).catch(() => {});
  solid.push(box(39, .14, .62, 0, WALL + .07, -BZ - .24, '#d9c6a4'), box(39, .16, .06, 0, .08, -BZ + .03, '#6d6470'));
  for (const s of [-1, 1]) { const L = BZ - 2.3; for (const t of [-1, 1]) { walls.push(uvBox(.26, .95, L, s * (BX + .13), .475, t * (2.3 + L / 2))); add(box(.36, .09, L + .04, s * (BX + .13), .99, t * (2.3 + L / 2), '#e2d2b0')); } }
  solid.push(box(BX * 2 + .5, .14, .2, 0, .07, BZ + .1, '#d8c7a6'));
  for (let x = -14; x <= 14; x += 3.5) add(cyl(.03, .03, 1, x, .5, BZ + .1, '#4e6a72', 6)); solid.push(col(new THREE.CylinderGeometry(.025, .025, 28, 6).rotateZ(Math.PI / 2).translate(0, 1, BZ + .1), '#4e6a72'));
  for (const s of [-1, 1]) for (const z of [-7.7, -5, -2.3, 2.3, 5, 7.7]) add(cyl(.035, .035, 2.3, s * (BX + .13), 2.1, z, '#4e6a72', 6)); for (const s of [-1, 1]) solid.push(col(new THREE.CylinderGeometry(.03, .03, BZ * 2, 6).rotateX(Math.PI / 2).translate(s * (BX + .13), 3.25, 0), '#4e6a72'));
  const wire = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `varying vec2 q; void main(){ vec4 w=modelMatrix*vec4(position,1.); q=vec2(abs(normal.x)>.5?w.z:w.x,w.y); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `uniform vec3 tl, ts; varying vec2 q; void main(){ vec2 p=vec2(q.x+q.y,q.x-q.y)*5.5, f=abs(fract(p)-.5), w=fwidth(p); float aa=max(w.x,w.y), l=max(smoothstep(.5-.05-aa,.5-.02,f.x),smoothstep(.5-.05-aa,.5-.02,f.y)); gl_FragColor=vec4(vec3(.60,.68,.68)*mix(ts,tl,.5),mix(l,.16,smoothstep(.25,.7,aa))*.62); }` });
  const F: THREE.BufferGeometry[] = [new THREE.PlaneGeometry(BX * 2, .86).translate(0, .57, BZ + .1)]; for (const s of [-1, 1]) { for (const t of [-1, 1]) F.push(new THREE.PlaneGeometry(BZ - 2.3, 2.25).rotateY(Math.PI / 2).translate(s * (BX + .13), 2.13, t * (2.3 + (BZ - 2.3) / 2))); F.push(new THREE.PlaneGeometry(4.6, 1.05).rotateY(Math.PI / 2).translate(s * (BX + .13), 2.72, 0)); }
  const fence = new THREE.Mesh(mergeGeometries(F)!, wire); fence.renderOrder = 3; group.add(fence);

  // ---- Häuser ringsum: Ziegelsockel, darüber Fenster
  const houses: THREE.BufferGeometry[] = [], face = (w: number, h: number, k: number, place: (g: THREE.BufferGeometry) => THREE.BufferGeometry) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let j = 0; j < 4; j++) u.setXY(j, (k + .004 + u.getX(j) * .992) / 4, .395 + u.getY(j) * .605); houses.push(col(place(g), '#ffffff')); };
  const roof = (w: number, x: number, y: number, z: number, i: number) => solid.push(col(new THREE.CylinderGeometry(3, 3, w, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, .5, 1).translate(x, y + .7, z - 2.2), i % 2 ? '#c4573a' : '#a9482f'), box(w, .16, .4, x, y, z + .1, '#f0dcb4'), box(.6, 1.5, .6, x + w * .25, y + 2, z - 2, '#a8553d'));
  [[-24, 9], [-15.2, 8.4], [-6.9, 8], [1.2, 8.2], [9.6, 8.6], [18.4, 9]].forEach(([x, w], i) => { const h = 6.2 + (i % 3) * .7, z = -9.4 - (i % 2) * .35; face(w, h, (i * 3 + 1) % 4, g => g.translate(x + w / 2, 2.3 + h / 2, z)); roof(w + .2, x + w / 2, 2.3 + h, z, i); solid.push(box(.05, h, 1, x, 2.3 + h / 2, z - .4, '#b98a66'), box(.09, h, .09, x + .25, 2.3 + h / 2, z + .1, '#7f8f8f')); });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z = -4.6 + i * 7.6; walls.push(uvBox(.3, 3, 7.6, s * 19.4, 1.5, z)); face(7.6, 6, (i + (s > 0 ? 2 : 0)) % 4, g => g.rotateY(-s * Math.PI / 2).translate(s * 19.22, 5.9, z)); solid.push(box(1.2, .2, 7.8, s * 19.7, 8.95, z, '#b0492f'), box(.09, 8.9, .09, s * 19.15, 4.45, z + 3.8, '#7f8f8f')); }
  group.add(new THREE.Mesh(mergeGeometries(houses)!, paint({ map: fc.map, glow: fc.glow, noShade: true, rough: .12 })), new THREE.Mesh(mergeGeometries(walls)!, paint({ map: brick, rough: .16 })));

  // ---- Kram: Tonnen, Kisten, Fahrrad, Blumentöpfe, Baum, Efeu
  ['#4f7f5c', '#c8973a', '#4b6f96'].forEach((c, i) => { const x = -17.9, z = 2.6 + i * 1.05; add(box(.78, 1, .82, x, .56, z, c), box(.86, .1, .9, x + .02, 1.1, z, '#38434a'), cyl(.1, .1, .84, x + .3, .1, z, '#2b2b30')); });
  for (const [x, y, z, r] of [[16.4, .22, 5.2, .2], [17, .22, 5.9, -.1], [16.65, .66, 5.5, .5]]) for (const k of [-1, 0, 1]) add(col(new THREE.BoxGeometry(.72, .11, .5).rotateY(r).translate(x, y + k * .14, z), k ? '#c9995c' : '#b5834a'));
  const tree = new THREE.CatmullRomCurve3([new THREE.Vector3(16.9, -.1, -5.4), new THREE.Vector3(16.7, 2.2, -5.4), new THREE.Vector3(16.9, 4.8, -5.3)]); solid.push(col(new THREE.TubeGeometry(tree, 6, .22, 8), '#6b4636'), cyl(.9, 1, .3, 16.9, .15, -5.4, '#a86a4c', 14));
  const leaves: Parameters<typeof leafMesh>[0] = [], cluster = clusterInto(leaves); cluster(16.9, 5.6, -5.3, 2.1, 80, 1.4, greens[1]); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; cluster(16.9 + Math.cos(a) * 1.8, 5.3 + rr(-.4, .7), -5.3 + Math.sin(a) * 1.5, 1.2, 30, 1.1, greens[k % 2]); }
  for (const [x, w, d] of [[-13.4, 2.6, 2.4], [-17.5, 1.6, 1.6], [13.6, 2, 2], [4.9, 1.5, .9], [-5.6, 1.2, .8]]) for (let k = 0; k < w * 14; k++) { const u = rr(-1, 1), y = WALL + .15 - Math.abs(rnd() * rnd()) * d * (1 - u * u * .6); cluster(x + u * w, y, -BZ + .1, .22, 3, .42, greens[(k + 1) % 3], .8); }
  for (const x of [-10.8, -1.7, 1.4, 6.6, 11]) { add(cyl(.17, .12, .26, x, WALL + .27, -BZ - .28, '#c4643f')); cluster(x, WALL + .55, -BZ - .28, .26, 12, .26, x > 0 ? ['#ef6f5e', '#f7a3a0', '#6f9a35'] : ['#ffd94f', '#fff3d8', '#5b8a37'], .8); }
  for (const s of [-.5, .5]) add(col(new THREE.TorusGeometry(.32, .025, 6, 20).translate(-16.2 + s, .33, -7.2), '#30373d')); for (const [a, b, c, d] of [[-.5, .33, -.1, .75], [-.1, .75, .35, .72], [-.1, .3, .35, .72], [-.1, .3, -.5, .33], [-.1, .3, -.15, .85], [.5, .33, .32, .9]]) add(col(new THREE.CylinderGeometry(.022, .022, Math.hypot(c - a, d - b), 6).rotateZ(-Math.atan2(c - a, d - b)).translate(-16.2 + (a + c) / 2, (b + d) / 2, -7.2), '#d8503f'));
  for (const x of [-12, -4, 4, 12]) solid.push(box(.08, .08, .5, x, 3.5, -BZ + .1, '#33474d'), cyl(.05, .2, .2, x, 3.42, -BZ + .36, '#33474d', 8), ball(.1, x, 3.3, -BZ + .36, '#ffeebb')); // Wandlampen
  group.add(leafMesh(leaves), new THREE.Mesh(mergeGeometries(solid.map(norm))!, paint({ double: true }))); const cs = new THREE.Mesh(mergeGeometries(cast.map(norm))!, flatShadow()); cs.frustumCulled = false; group.add(cs);

  // ---- Wäsche: flattert im Vertex-Shader
  const cp: number[] = [], cc: number[] = [], cw: number[] = [], rope: number[] = [], cloth = ['#f4efe2', '#e2604a', '#3f9d95', '#f3c24b', '#7fa6cf', '#f2a3b5', '#f4efe2'];
  for (const [x0, x1, y, z] of [[-13.5, -5.2, 5.6, -8.6], [3.2, 12.4, 6, -8.7]]) { let x = x0 + .7, i = 0; const Y = (q: number) => y - Math.sin((q - x0) / (x1 - x0) * Math.PI) * .45; for (let k = 0; k < 16; k++) { const a = x0 + (x1 - x0) * k / 16, b = x0 + (x1 - x0) * (k + 1) / 16; rope.push(a, Y(a), z, b, Y(b), z); }
    while (x < x1 - 1.2) { const w = rr(.5, 1.15), h = rr(.65, 1.15), k = new THREE.Color(cloth[(i * 3 + (x0 > 0 ? 2 : 0)) % 7]), shirt = i % 3 === 1, Q = (ax: number, ay: number, bx: number, by: number) => { for (let r = 0; r < 4; r++) { const t = r / 4, u = (r + 1) / 4; for (const [px, f] of [[ax, t], [ax, u], [bx, t], [bx, t], [ax, u], [bx, u]]) { cp.push(px, ay + (by - ay) * f, z); cc.push(k.r, k.g, k.b); cw.push(Y(px) - ay - (by - ay) * f); } } }; const top = Y(x + w / 2); Q(x, top, x + w, top - h); if (shirt) { Q(x - .22, top, x, top - .32); Q(x + w, top, x + w + .22, top - .32); } x += w + rr(.3, .6); i++; } }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); cg.setAttribute('hang', new THREE.Float32BufferAttribute(cw, 1));
  const cm = new THREE.Mesh(cg, new THREE.ShaderMaterial({ uniforms: U, vertexColors: true, side: THREE.DoubleSide, vertexShader: `attribute float hang; uniform float time; varying vec3 c; varying float f; void main(){ c=color; vec3 p=position; float a=time*1.8+p.x*1.3; float s=(sin(a)+.5*sin(a*2.1+1.))*.16*max(hang,0.); p.z+=s+hang*.12; f=cos(a+hang*2.)*.5+.5; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.); }`, fragmentShader: COMMON + `varying vec3 c; varying float f; void main(){ gl_FragColor=vec4(mix(c*vec3(.66,.68,.82)*ts,c*vec3(1.05,1.,.9)*tl,smoothstep(.25,.45,f))*(1.+lamp*.35),1.); }` })); cm.frustumCulled = false; group.add(cm);
  // Lichterketten quer über den Hof
  const bp: number[] = [], bc: number[] = [], bs: number[] = [], C = [[1, .82, .45], [1, .55, .4], [.55, .95, .8], [1, .92, .7]];
  for (const [ax, ay, az, bx, by, bz] of [[-19, 5.2, -5, -9, 4.5, -8.2], [-9, 4.5, -8.2, 0, 4.8, -8.3], [0, 4.8, -8.3, 9, 4.5, -8.2], [9, 4.5, -8.2, 19, 5.2, -5]]) { let o: number[] | null = null; for (let k = 0; k <= 16; k++) { const t = k / 16, q = [ax + (bx - ax) * t, ay + (by - ay) * t - Math.sin(t * Math.PI) * .6, az + (bz - az) * t]; if (o) rope.push(...o, ...q); o = q; if (k && k < 16) { bp.push(q[0], q[1] - .1, q[2]); bc.push(...C[k % 4]); bs.push(1); } } }
  for (const x of [-12, -4, 4, 12]) { bp.push(x, 3.3, -BZ + .5); bc.push(1, .8, .45); bs.push(9); } group.add(lights(bp, bc, bs, rope));

  // ---- Katze auf der Mauer, Kinder auf der Mauer
  const { tint, egg } = parts, cat = new THREE.Group(), tail = new THREE.Group(), cmat = paint({ double: true, noShade: true }), O = '#e08a3c', W = '#fbeed6'; cat.add(new THREE.Mesh(mergeGeometries([egg(0, .24, 0, .085, .095, .2, O), egg(0, .23, .1, .07, .08, .09, W), egg(0, .37, .22, .085, .08, .08, O), egg(0, .345, .285, .04, .03, .03, W), egg(-.035, .385, .29, .014, .018, .01, '#2a2226'), egg(.035, .385, .29, .014, .018, .01, '#2a2226'), tint(new THREE.ConeGeometry(.035, .08, 4).translate(-.05, .465, .21), O), tint(new THREE.ConeGeometry(.035, .08, 4).translate(.05, .465, .21), O)])!, cmat));
  const lg = egg(0, -.09, 0, .026, .1, .03, O), legs = [[-.045, .12], [.045, .12], [-.045, -.13], [.045, -.13]].map(([x, z]) => { const m = new THREE.Mesh(lg, cmat); m.position.set(x, .2, z); cat.add(m); return m; }); tail.position.set(0, .27, -.19); tail.add(new THREE.Mesh(egg(0, .15, -.03, .024, .17, .026, O), cmat)); cat.add(tail); group.add(cat); const K = { x: -3, d: 1, t: 3, sit: false, ph: 0, miau: 9, h: 0 };
  const fans = ([[-9, 0], [-8, 2], [8.6, 1], [9.5, 0]] as const).map(([x, k]) => { const f = new Kid(looks[k]); f.root.position.set(x, WALL - .36, -BZ - .16); f.root.userData.y = WALL - .36; f.sit(); group.add(f.root); return f; });
  const life = { dry: [cm, cat] as THREE.Object3D[], update(dt: number, b: THREE.Vector3, _p: unknown, party: boolean, quiet: boolean) {
    if ((K.t -= dt) < 0) { K.sit = !K.sit; K.t = K.sit ? rr(2, 6) : rr(3, 8); if (!K.sit && rnd() > .5) K.d *= -1; } if (Math.abs(K.x) > 6 && K.x * K.d > 0) K.d *= -1; if (!K.sit) { K.x += K.d * dt * .75; K.ph += dt * 7; } const look = K.sit ? Math.atan2(b.x - K.x, 8) : K.d * Math.PI / 2; K.h += (look - K.h) * Math.min(1, dt * 5);
    cat.position.set(K.x, WALL + .13 + (party ? Math.abs(Math.sin(U.time.value * 9)) * .08 : 0), -BZ - .02); cat.rotation.y = K.h; cat.rotation.x = K.sit ? -.3 : 0; legs.forEach((l, i) => l.rotation.x = K.sit ? .3 : Math.sin(K.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * .5); tail.rotation.z = Math.sin(U.time.value * 2.2) * .5; tail.rotation.x = K.sit ? -1 : -.35; if ((K.miau -= dt) < 0) { K.miau = rr(14, 30); if (!quiet && !WET.on) sfx.meow(); }
  } };
  return { group, fans, life, mask: yardMask() as THREE.Texture };
}
