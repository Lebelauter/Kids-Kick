// Bausteine für alle Orte: gefärbte Grundformen, Laub, Gras
import * as THREE from 'three';
import { U, COMMON } from './paint';
import { rnd, rr } from './textures';
import type { Kid } from './kid';

const col = (g: THREE.BufferGeometry, c: string) => {
  const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) => col(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const cyl = (r1: number, r2: number, h: number, x: number, y: number, z: number, c: string, s = 10) => col(new THREE.CylinderGeometry(r1, r2, h, s).translate(x, y, z), c);
const ball = (r: number, x: number, y: number, z: number, c: string, sy = 1) => col(new THREE.SphereGeometry(r, 12, 9).scale(1, sy, 1).translate(x, y, z), c);

type Leaf = { p: THREE.Vector3; n: THREE.Vector3; s: number; c: THREE.Color; sh: number };
function clusterInto(leaves: Leaf[]) {
  const cluster = (cx: number, cy: number, cz: number, r: number, count: number, size: number, cols: string[], flat = .8, shade = 1) => {
    for (let i = 0; i < count; i++) {
      const n = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), q = Math.pow(rnd(), .45);
      const p = new THREE.Vector3(cx + n.x * r * q, cy + n.y * r * q * flat, cz + n.z * r * q);
      leaves.push({ p, n: n.clone().multiplyScalar(.55 + q * .45), s: size * rr(.7, 1.25), c: new THREE.Color(cols[(rnd() * cols.length) | 0]), sh: shade });
    }
  };
  return cluster;
}
function leafMesh(leaves: Leaf[]) {
  const lg = new THREE.InstancedBufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); lg.setIndex([0, 1, 2, 0, 2, 3]);
  const L = leaves.length, at = (n: number, f: (l: Leaf) => number[]) => { const a = new Float32Array(L * n); leaves.forEach((l, i) => a.set(f(l), i * n)); return new THREE.InstancedBufferAttribute(a, n); };
  leaves.sort((a, b) => b.p.z - a.p.z);
  lg.setAttribute('ip', at(4, l => [l.p.x, l.p.y, l.p.z, l.s])); lg.setAttribute('inn', at(4, l => [l.n.x, l.n.y, l.n.z, rnd()])); lg.setAttribute('ic', at(3, l => [l.c.r, l.c.g, l.c.b])); lg.instanceCount = L;
  const lm = new THREE.Mesh(lg, new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: `uniform float time; uniform vec3 sun; attribute vec4 ip, inn; attribute vec3 ic; varying vec2 u; varying vec3 vC; varying float vL, vF;
      void main(){ u=position.xy+.5; float a=inn.w*6.28+sin(time*1.3+ip.x+ip.y)*.07; vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*ip.w;
        vec3 c=ip.xyz; c.x+=sin(time*.9+ip.x*.4+ip.z)*.035*ip.y*.4;
        vec4 v=viewMatrix*vec4(c,1.); vF=smoothstep(1.2*ip.w,3.*ip.w,-v.z); v.xy+=q; gl_Position=projectionMatrix*v;
        vec3 n=normalize(inn.xyz+vec3(0.,.12,0.)); vL=dot(n,sun)*length(inn.xyz)+(inn.w-.5)*.45; vC=ic; }`,
    fragmentShader: `uniform sampler2D leaf; uniform vec3 tl, ts; uniform float lamp; varying vec2 u; varying vec3 vC; varying float vL, vF;
      void main(){ vec4 t=texture2D(leaf,u); if(t.a*vF<.35) discard; float k=smoothstep(-.02,.4,vL+(t.r-.6)*.5);
        vec3 c=mix(vC*vec3(.36,.52,.56)*ts,vC*1.05*tl,k); c=mix(c,(vC*vec3(1.35,1.25,.95)+.05)*tl,smoothstep(.5,.85,vL+(t.r-.6)*.5)*.75); c+=vC*vec3(1.,.72,.38)*lamp*.22*k; gl_FragColor=vec4(c,smoothstep(.3,.6,t.a)); }`,
  })); lm.frustumCulled = false; return lm;
}
const greens = [['#6f9a35', '#86ab3b', '#5b8a37'], ['#4f8240', '#689745', '#7fa544'], ['#93a83a', '#a9b545', '#7b9a37']];
const norm = (g: THREE.BufferGeometry) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) g.deleteAttribute(k); return g; };

/** Grashalme: ground = Farbe des Bodens, hoehe = Halmhöhe h (und outer für hohes Gras am Rand) an der Stelle r */
export const grasMat = (ground: string, hoehe: string) => new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
  vertexShader: COMMON + ground + `attribute float tip; attribute vec3 off; uniform vec2 focus; varying vec3 vC;
      void main(){ vec2 S=vec2(34.,38.); vec2 r=mod(off.xy*S-focus,S)-S*.5+focus; float lit; vec3 g=ground(r,lit); vec2 m=maskAt(r); float outer=0., h; ${hoehe}
        vec2 e=abs(r-focus)/(S*.5); h*=1.-smoothstep(.85,1.,max(e.x,e.y));
        vec3 p=vec3(position.x*(1.+outer),position.y*h,position.z*(1.+outer)); float w=sin(time*2.2+r.x*.5+r.y*.3)+.5*sin(time*4.3+r.x*1.7); p.x+=tip*h*(.25*w+.25);
        vC=g*mix(.93,mix(1.12,1.2,lit),tip)+tip*vec3(.05,.05,0.)*lit; gl_Position=projectionMatrix*viewMatrix*vec4(p.x+r.x,p.y,p.z+r.y,1.); }`,
  fragmentShader: `varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }` });
export type Life = { dry?: THREE.Object3D[]; walkers?: { k: Kid }[]; flocken?(an: boolean): void; publikum?: boolean; update(dt: number, ball: THREE.Vector3, people: { p: THREE.Vector3 }[], party: boolean, quiet: boolean): void };
export const tools = { col, box, cyl, ball, norm, clusterInto, leafMesh, greens };
/** Maschendraht aus der Nähe, aus der Ferne ein feiner Schleier */
export const draht = () => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `varying vec2 q; void main(){ vec4 w=modelMatrix*vec4(position,1.); q=vec2(abs(normal.x)>.5?w.z:w.x,w.y); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `uniform vec3 tl, ts; varying vec2 q; void main(){ vec2 p=vec2(q.x+q.y,q.x-q.y)*5.5, f=abs(fract(p)-.5), w=fwidth(p); float aa=max(w.x,w.y), l=max(smoothstep(.5-.05-aa,.5-.02,f.x),smoothstep(.5-.05-aa,.5-.02,f.y)); gl_FragColor=vec4(vec3(.60,.68,.68)*mix(ts,tl,.5),mix(l,.16,smoothstep(.25,.7,aa))*.62); }` });
