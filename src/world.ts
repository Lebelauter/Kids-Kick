// Wiese, Gras, Bäume, Straße, Häuser, Bänke, Auto, Himmel
import * as THREE from 'three';
import { U, PLACES, LIGA, COMMON, GROUND, WATER, TREES, paint, flatShadow } from './paint';
import { facades, rnd, rr } from './textures';
import { Kid, Look } from './kid';
import { buildLife } from './life';
import { tools, grasMat, type Life } from './teile';
import { buildYard } from './yard';
import { buildBolz } from './bolz';
import { buildStrand, buildWinter, buildStadion } from './orte';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const STREET = -20.5, { col, box, cyl, ball, norm, clusterInto, leafMesh, greens } = tools;
type Leaf = Parameters<typeof leafMesh>[0][number];
export function buildWorld(root: THREE.Scene) {
  const scene = new THREE.Group(); root.add(scene); // alles vom Park
  // ---- Boden
  const gmat = new THREE.ShaderMaterial({
    uniforms: U, vertexShader: `varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: COMMON + GROUND + WATER + `varying vec3 w;
    void main(){ float lit; vec3 c=ground(w.xz,lit); vec3 a=texture2D(tile,w.xz/9.).rgb, b=texture2D(tile,w.zx/23.).rgb;
      float edge=(a.b-.5)*.7+(b.b-.5)*.6;
      float path=smoothstep(.0,.12,${STREET.toFixed(1)}-w.z+edge);
      vec3 s=mix(vec3(.80,.57,.38),vec3(.95,.75,.51),a.g*.6+b.r*.4); s=mix(s,vec3(.88,.66,.50),smoothstep(.5,.7,b.g)*.6)*tl;
      vec3 d=mix(vec3(.40,.34,.40),vec3(.52,.42,.44),a.g)*ts;
      c=mix(c,mix(d,s,lit)*(1.+lampAt(w)*1.5),path);
      float kerb=smoothstep(.0,.08,-28.2-w.z)*smoothstep(.0,.08,w.z+28.6); c=mix(c,mix(vec3(.5,.43,.45),vec3(.97,.87,.68),lit)*mix(ts,tl,lit),kerb*.8);
      if(wet>.5){ float k=smoothstep(.015,.075,pudAt(w.xz)+(a.b-.5)*.22-.02); c*=mix(1.,.80,path); c=water(c,w,k,path*.3*smoothstep(.3,.7,a.g)); }
      gl_FragColor=vec4(c,1.); }`,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(260, 200).rotateX(-Math.PI / 2), gmat); floor.renderOrder = -2; scene.add(floor);

  // ---- Himmel
  const sky = new THREE.Mesh(new THREE.SphereGeometry(170, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: `varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
    fragmentShader: COMMON + `uniform vec3 skyA, skyB, cloud; uniform float night; varying vec3 d; void main(){ vec3 n=normalize(d); float h=n.y; vec2 p=n.xz/(h+.22);
      vec3 a=texture2D(tile,p*.09+time*.0006).rgb, b=texture2D(tile,p*.031+vec2(time*.0004,.3)).rgb;
      vec3 c=mix(skyA,skyB,smoothstep(.0,.6,h+(a.g-.5)*.12));
      float k=smoothstep(.52,.64,b.g*.65+a.g*.35+.05); c=mix(c,mix(cloud*.8+skyA*.15,cloud,a.r),k*(.9-night*.45)); vec2 st=floor(n.xz/(h+.5)*90.); float r1=fract(sin(dot(st,vec2(12.98,78.23)))*43758.5); c+=vec3(1.,.95,.8)*step(.988,r1)*night*step(.05,h)*(1.-k)*(.6+.4*sin(time*2.+r1*900.)); vec2 mo=n.xy-vec2(.2,.42); if(n.z<0.) c=mix(c,vec3(1.,.96,.82),smoothstep(.075,.068,length(mo))*smoothstep(.055,.062,length(mo-vec2(.03,.02)))*step(.9,night)); gl_FragColor=vec4(c,1.); }`,
  })); sky.renderOrder = -3; root.add(sky);

  // ---- Grasbüschel: wandern im Vertex-Shader mit der Kamera mit
  const verts: number[] = [], tip: number[] = [];
  for (let i = 0; i < 6; i++) { const a = rnd() * 6.28, r = rnd() * .11, x = Math.cos(a) * r, z = Math.sin(a) * r, l = rr(-.09, .09), w = rr(.012, .02), h = rr(.6, 1.1); verts.push(x - w, 0, z, x + w, 0, z, x + l, h, z + rr(-.05, .05)); tip.push(0, 0, 1); }
  const gg = new THREE.InstancedBufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); gg.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
  const N = 15000, off = new Float32Array(N * 3); for (let i = 0; i < N; i++) off.set([rnd(), rnd(), rnd()], i * 3);
  gg.setAttribute('off', new THREE.InstancedBufferAttribute(off, 3)); gg.instanceCount = N;
  const grass = new THREE.Mesh(gg, grasMat(GROUND, `outer=max(smoothstep(18.6,20.,abs(r.x)),smoothstep(11.8,13.2,abs(r.y))); h=mix(.055,.15,off.z*off.z)*(1.-smoothstep(.35,.6,m.g))+outer*(.10+.2*off.z);
        h*=1.-smoothstep(-.12,.1,pudAt(r)); h*=smoothstep(${STREET.toFixed(1)}+.1,${STREET.toFixed(1)}+.9,r.y);`)); grass.frustumCulled = false; grass.userData.dry = true; scene.add(grass);

  // ---- Laubkarten für Bäume, Büsche, Blumen
  const leaves: Leaf[] = [], cluster = clusterInto(leaves);
  const solid: THREE.BufferGeometry[] = [], cast: THREE.BufferGeometry[] = [];
  TREES.forEach((t, i) => {
    const h = t.r * 1.25 + 1.6, curve = new THREE.CatmullRomCurve3([new THREE.Vector3(t.x, -.1, t.z), new THREE.Vector3(t.x + rr(-.2, .2), h * .4, t.z), new THREE.Vector3(t.x + rr(-.4, .4), h, t.z)]);
    solid.push(col(new THREE.TubeGeometry(curve, 6, .24, 8), '#6b4636'), cyl(.2, .46, .7, t.x, .3, t.z, '#6b4636'));
    for (const s of [-1, 1]) solid.push(col(new THREE.CylinderGeometry(.07, .14, t.r * .9, 6).rotateZ(s * -.8).translate(t.x + s * .55, h * .82, t.z), '#5f3f33'));
    const g = greens[i % 3];
    cluster(t.x, h + .5, t.z, t.r * .85, 95, 1.55, g);
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + rnd(); cluster(t.x + Math.cos(a) * t.r * .72, h + rr(-.4, .9), t.z + Math.sin(a) * t.r * .72, t.r * .5, 34, 1.2, g); }
  });
  // Büsche und Blumenbeete am Rand
  for (let x = -27; x < 28; x += rr(1.4, 3)) if (rnd() > .25) { const z = STREET + rr(.9, 1.7); cluster(x, .3, z, rr(.5, .85), 22, .62, greens[(rnd() * 3) | 0], .7); cluster(x + rr(-.4, .4), .55, z + .35, .6, 14, .17, [['#fff3d8', '#f5d34f'], ['#ef6f5e', '#f7a3a0'], ['#f0e9ff', '#b79ad8']][(rnd() * 3) | 0], .5); }
  for (let i = 0; i < 46; i++) { const e = rnd(), x = e < .6 ? rr(-26, 26) : (rnd() > .5 ? 1 : -1) * rr(21, 26), z = e < .6 ? rr(-18.5, -13) : rr(-12, 13); cluster(x, .17, z, .75, 12, .13, [['#fff6e0', '#ffe07a'], ['#ffffff', '#f7e9c8'], ['#f2a13a', '#f7c65b'], ['#ee7d6a', '#ffd0bd']][i % 4], .16); }
  for (const s of [-1, 1]) for (let z = -13; z < 14; z += 1.5) cluster(s * rr(31, 33), 1, z, 1.7, 26, 1.2, greens[1], .9);

  scene.add(leafMesh(leaves));

  // ---- Häuserzeile
  const fc = facades(), fm = paint({ map: fc.map, glow: fc.glow, noShade: true, rough: .12 }), houses: THREE.BufferGeometry[] = [], roofs: THREE.BufferGeometry[] = [];
  let hx = -46; for (let i = 0; i < 12; i++) {
    const w = rr(7, 9), h = rr(7.2, 9.4), z = -33.5 - (i % 3) * .5, k = (i * 3) % 4, b = new THREE.PlaneGeometry(w, h).translate(hx + w / 2, h / 2, z);
    const uv = b.attributes.uv; for (let j = 0; j < 4; j++) uv.setX(j, (k + uv.getX(j)) / 4); houses.push(col(b, '#ffffff'));
    roofs.push(box(.05, h, 6, hx + .03, h / 2, z - 3, '#cfa070'), box(.05, h, 6, hx + w, h / 2, z - 3, '#cfa070'));
    const r = new THREE.CylinderGeometry(3.4, 3.4, w + .5, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, .55, 1).translate(hx + w / 2, h + .9, z - 2.4); roofs.push(col(r, i % 2 ? '#c4573a' : '#b0492f'));
    roofs.push(box(w + .3, .16, .4, hx + w / 2, h, z + .1, '#f0dcb4'), box(.6, 1.5, .6, hx + w * .7, h + 2.2, z - 2, '#a8553d')); hx += w + (i % 4 === 3 ? 1.6 : .1);
  }
  scene.add(new THREE.Mesh(mergeGeometries(houses)!, fm), new THREE.Mesh(mergeGeometries(roofs)!, paint({ noShade: true, double: true })));

  // ---- Laternen, Bänke, Auto, Zaun, Kegel
  const add = (...g: THREE.BufferGeometry[]) => { solid.push(...g); cast.push(...g.map(q => q.clone())); };
  for (const x of [-18, -8.5, 1.5, 11.5, 21]) { const z = -19.4; add(cyl(.05, .08, 3.4, x, 1.7, z, '#33474d'), cyl(.13, .17, .4, x, .2, z, '#2b3d43'), cyl(.2, .12, .42, x, 3.6, z, '#ffeebb', 6), cyl(.04, .26, .18, x, 3.9, z, '#2b3d43', 6)); }
  const bench = (x: number, z: number) => { for (let i = 0; i < 3; i++) add(box(2, .05, .12, x, .45, z - .14 + i * .15, '#c65a41'), box(2, .11, .04, x, .62 + i * .14, z - .26, '#c65a41')); for (const s of [-.85, .85]) add(box(.07, .95, .07, x + s, .47, z - .29, '#3b3f42'), box(.07, .45, .07, x + s, .22, z + .15, '#3b3f42')); };
  const benches = [-19, -9.8, 3.6, 12.6]; benches.forEach(x => bench(x, -14.3));
  const car = (x: number, z: number, c: string, dir = 1) => { const out: THREE.BufferGeometry[] = [], add = (...g: THREE.BufferGeometry[]) => out.push(...g);
    add(col(new THREE.BoxGeometry(3.3, .62, 1.55, 4, 2, 2).translate(x, .68, z), c), box(2.7, .16, 1.5, x - .1 * dir, 1.02, z, c), box(1.95, .5, 1.36, x - .3 * dir, 1.3, z, '#3f5966'), box(2, .1, 1.42, x - .3 * dir, 1.58, z, '#f8efd9'));
    for (const s of [-1, .02, 1]) add(box(.09, .5, 1.4, x - .3 * dir + s * .95, 1.3, z, c));
    for (const s of [-1, 1]) add(col(new THREE.CylinderGeometry(.33, .33, 1.64, 14).rotateX(Math.PI / 2).translate(x + s * 1.02, .33, z), '#2c2c33'), col(new THREE.CylinderGeometry(.18, .18, 1.68, 12).rotateX(Math.PI / 2).translate(x + s * 1.02, .33, z), '#e9e0cc'));
    add(box(3.45, .12, 1.6, x, .45, z, '#efe3c8'), ball(.13, x + 1.63 * dir, .75, z + .5, '#fff2c0'), ball(.13, x + 1.63 * dir, .75, z - .5, '#fff2c0'));
    return out; };
  add(...car(8.6, -27.2, '#e2662f'), ...car(-15, -27.3, '#4d9a94', -1), ...car(24, -27.2, '#e8c35a', -1));
  for (const s of [-1, 1]) for (const t of [-1, 1]) add(cyl(.022, .022, 1.15, s * 18, .57, t * 11.5, '#fff4dc', 6), box(.36, .24, .02, s * 18 + .19, 1.02, t * 11.5, '#ec5a3a')); // Eckfahnen
  for (const [x, z] of [[-20.6, 9], [20.8, -9.6], [20.4, 10], [-20.6, -9.4]]) add(cyl(.03, .17, .42, x, .23, z, '#ef6a35'), cyl(.09, .115, .1, x, .25, z, '#fff4dc'), box(.4, .04, .4, x, .03, z, '#d9572c'));
  // Rucksäcke und Trinkflaschen am Tor
  add(ball(.24, 20.9, .22, 3.6, '#d8463e', 1.15), ball(.15, 21.05, .17, 3.8, '#a93432'), cyl(.05, .05, .24, 20.5, .12, 3.9, '#3fa39a'), ball(.24, -21, .22, 3.4, '#38698a', 1.15));
  // Fahrrad
  for (const s of [-.5, .5]) add(col(new THREE.TorusGeometry(.32, .025, 6, 20).translate(-5.6 + s, .33, -14.4), '#30373d'));
  for (const [a, b, c, d] of [[-.5, .33, -.1, .75], [-.1, .75, .35, .72], [-.1, .3, .35, .72], [-.1, .3, -.5, .33], [-.1, .3, -.15, .85], [.5, .33, .32, .9]]) { const l = Math.hypot(c - a, d - b); add(col(new THREE.CylinderGeometry(.022, .022, l, 6).rotateZ(-Math.atan2(c - a, d - b)).translate(-5.6 + (a + c) / 2, (b + d) / 2, -14.4), '#3e9d96')); }
  scene.add(new THREE.Mesh(mergeGeometries(solid.map(norm))!, paint({ double: true })));
  const cs = new THREE.Mesh(mergeGeometries(cast.map(norm))!, flatShadow()); cs.frustumCulled = false; scene.add(cs);

  // ---- Zuschauer
  const fans: Kid[] = [], looks: Look[] = [
    { typ: 6, skin: '#d9976b', hair: '#2f2024', style: 'wellen', shirt: '#1f9c93', trim: '#fff2cc', shorts: '#3f6583', socks: '#ffffff', shoes: '#d9553c' },
    { typ: 1, skin: '#8d5638', hair: '#231a1c', style: 'afro', shirt: '#ffcf4a', trim: '#1f9c93', shorts: '#4c4a63', socks: '#ffffff', shoes: '#fff4dc' },
    { typ: 7, skin: '#f0c19a', hair: '#c9893f', style: 'bob', shirt: '#fff2cc', trim: '#1f9c93', shorts: '#1f7f7a', socks: '#ffffff', shoes: '#33535f' },
    { typ: 4, skin: '#e8b48c', hair: '#a8492a', style: 'wild', shirt: '#e9512f', trim: '#fff0d6', shorts: '#33435a', socks: '#ffffff', shoes: '#ffc931' }];
  [[-19.4, 0], [-18.5, 1], [-9.6, 2], [3.2, 3], [4.1, 2], [12.4, 1]].forEach(([x, k]) => { const f = new Kid(looks[k], true); f.root.position.set(x, 0, -14.3); f.sit(); scene.add(f.root); fans.push(f); });
  // Orte: alles außer dem Park entsteht erst, wenn es gebraucht wird
  type Ort = { group: THREE.Group; fans: Kid[]; life: Life; mask: THREE.Texture };
  const orte: (Ort | undefined)[] = [{ group: scene, fans, life: buildLife(scene, car(0, 0, '#c9483c').map(norm)) as Life, mask: U.mask.value }];
  const bauen = [null, () => buildYard(root, fc, looks), () => buildStrand(root), () => buildWinter(root, fc), () => buildStadion(root, fc, gg)] as (null | (() => Ort))[];
  for (let i = LIGA; i < PLACES.length; i++) bauen[i] = () => buildBolz(root, gg, i);
  // Von den Liga-Plätzen bleiben nur die letzten drei im Grafikspeicher
  let zuletzt: number[] = []; const weg = (k: number) => { const o = orte[k]!; root.remove(o.group); o.mask.dispose(); o.fans.forEach(f => f.weg()); o.group.traverse(q => { const m = q as THREE.Mesh; if (m.geometry && m.geometry !== gg) m.geometry.dispose(); if (m.material) for (const e of [m.material].flat() as THREE.ShaderMaterial[]) { for (const u of Object.values(e.uniforms ?? {})) if (u.value?.userData?.eigen) u.value.dispose(); e.dispose(); } }); orte[k] = undefined; };
  const world = { group: scene, grass: gg, fans, life: orte[0]!.life, place(i: number) { if (i >= LIGA) { zuletzt = [i, ...zuletzt.filter(k => k !== i)]; for (const k of zuletzt.splice(3)) weg(k); } const p = orte[i] ??= bauen[i]!(); orte.forEach((o, k) => { if (o) o.group.visible = k === i; }); U.mask.value = p.mask; world.fans = p.fans; world.group = p.group; world.life = p.life; } };
  return world;
}
