// Was am Boden bleibt und hinter dem Ball herzieht: weiche Kontaktschatten, Fuß- und Rutschspuren, Schweif bei harten Schüssen. Zeichnet nur, das Spiel merkt davon nichts.
import * as THREE from 'three';
import { U, PITCH } from './paint'; import type { Kid } from './kid';
const { clamp } = THREE.MathUtils, V3 = THREE.Vector3;
/** Viereck am Boden, n-mal: wo = x, z, Winkel, Art; mass = Breite, Länge, Stärke, Geburtszeit */
const flecken = (n: number) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); for (const k of ['wo', 'mass']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = n; return g; };
const am = (g: THREE.BufferGeometry, k: string) => g.getAttribute(k) as THREE.InstancedBufferAttribute;
const boden = (hoch: number, frag: string) => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `attribute vec4 wo, mass; varying vec2 u; varying vec4 m; varying float art; void main(){ u=position.xz; m=mass; art=wo.w; float c=cos(wo.z), s=sin(wo.z); vec2 q=position.xz*mass.xy; vec2 p=wo.xy+vec2(q.x*c+q.y*s,-q.x*s+q.y*c); gl_Position=mass.z>0.?projectionMatrix*viewMatrix*vec4(p.x,${hoch.toFixed(3)},p.y,1.):vec4(2.,2.,2.,1.); }`, fragmentShader: `uniform float time; uniform vec3 schF, spurF, tl, ts; varying vec2 u; varying vec4 m; varying float art; void main(){ ${frag} }` });
const NS = 420, DAUER = 22, NB = 14;
export class Spuren {
  private kontakt; private spur; private band; private nr = 0; private ballX = 0; private ballZ = 0; private rutsch = new Float32Array(16); private weg: THREE.Vector3[] = []; private warm = 0;
  constructor(scene: THREE.Scene, n: number) {
    // Kontaktschatten: wo Schuhe und Ball den Boden berühren, wird es unter ihnen dunkler
    this.kontakt = new THREE.Mesh(flecken(n + 1), boden(.03, `float d=dot(u,u); if(d>1.) discard; gl_FragColor=vec4(schF*.7,m.z*(1.-d)*(1.-d));`));
    // Spuren: im Schnee und Sand mit hellem Rand auf der Sonnenseite, auf Rasen und Platz nur ein Schleifen
    this.spur = new THREE.Mesh(flecken(NS), boden(.022, `float a=time-m.w, k=m.z*(1.-smoothstep(${(DAUER * .5).toFixed(1)},${DAUER.toFixed(1)},a))*smoothstep(0.,.05,a); if(k<.01) discard; float d=length(u), f=min((length((u-vec2(0.,.3))/vec2(.78,.62))-1.)*.62,(length((u-vec2(0.,-.66))/vec2(.6,.27))-1.)*.4), t=1.-smoothstep(-.1,.02,f), r=smoothstep(-.02,.05,f)*(1.-smoothstep(.06,.2,f))*smoothstep(-.2,.5,u.x-u.y*.3); if(art>.5) t=(1.-smoothstep(.35,1.,d))*(.72+.28*sin(u.x*17.+u.y*3.)); vec3 c=mix(spurF*mix(ts,tl,.5),vec3(1.)*tl,r*(1.-art)); float o=max(t,r*.7*(1.-art))*k; if(o<.01) discard; gl_FragColor=vec4(c,o);`));
    // Schweif: Band zur Kamera hin, vorn hell und breit
    const g = new THREE.BufferGeometry(), I: number[] = []; for (const [k, s] of [['position', 3], ['al', 1]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(NB * 2 * s), s).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < NB - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I);
    this.band = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute float al; varying float a; void main(){ a=al; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, fragmentShader: `uniform vec3 tl; varying float a; void main(){ gl_FragColor=vec4(vec3(1.,.97,.82)*mix(vec3(1.),tl,.4),a); }` }));
    this.kontakt.renderOrder = -1; this.spur.renderOrder = -1.5; this.band.renderOrder = 3; for (const m of [this.kontakt, this.spur, this.band]) { m.frustumCulled = false; m.layers.set(1); scene.add(m); } this.leeren();
  }
  /** neuer Platz, neue Partie: glatter Boden */
  leeren() { am(this.spur.geometry, 'mass').array.fill(0); am(this.spur.geometry, 'mass').needsUpdate = true; this.weg.length = 0; }
  private neu(x: number, z: number, w: number, b: number, l: number, k: number, art = 0) { const i = this.nr, A = am(this.spur.geometry, 'wo'), B = am(this.spur.geometry, 'mass'); this.nr = (i + 1) % NS; A.setXYZW(i, x, z, w, art); B.setXYZW(i, b, l, k, U.time.value); A.needsUpdate = B.needsUpdate = true; }
  /** ein Fuß setzt auf; seite: -1 links, 1 rechts */
  schritt(x: number, z: number, kopf: number, seite: number, tempo: number) { const s = PITCH.boden; if (s !== 'sand' && s !== 'schnee') return; const c = Math.cos(kopf), n = Math.sin(kopf); this.neu(x + c * seite * .09, z - n * seite * .09, kopf, .078, .15 + tempo * .004, s === 'schnee' ? .7 : .62); }
  /** Grätsche: Schleifspur, je Kind alle paar Zentimeter ein Stück */
  rutscht(i: number, x: number, z: number, vx: number, vz: number, dt: number) { const v = Math.hypot(vx, vz); if (v < 1 || (this.rutsch[i] += v * dt) < .22) return; this.rutsch[i] = 0; this.neu(x, z, Math.atan2(vx, vz), .17, .24, PITCH.boden === 'pflaster' ? .22 : .5, 1); }
  tick(kids: Kid[], ball: THREE.Vector3, cam: THREE.Camera, dt: number, rollt: boolean) {
    const A = am(this.kontakt.geometry, 'wo'), B = am(this.kontakt.geometry, 'mass'); kids.forEach((k, i) => { const r = k.root, h = k.bones[0].position, flach = clamp((.62 - h.y) / .3, 0, 1), c = Math.cos(r.rotation.y), s = Math.sin(r.rotation.y), hoch = clamp((h.y - .86) / .5, 0, 1); A.setXYZW(i, r.position.x + (h.x * c + h.z * s) * r.scale.x, r.position.z + (h.z * c - h.x * s) * r.scale.x, r.rotation.y, 0); B.setXYZW(i, .27 + flach * .06, .27 + flach * .3, r.visible ? .62 * (1 - hoch) : 0, 0); });
    const n = kids.length, y = Math.max(0, ball.y - .15); A.setXYZW(n, ball.x, ball.z, 0, 0); B.setXYZW(n, .17 + y * .1, .17 + y * .1, .75 * Math.max(0, 1 - y * .8), 0); A.needsUpdate = B.needsUpdate = true;
    if (rollt && y < .04 && (PITCH.boden === 'sand' || PITCH.boden === 'schnee')) { const dx = ball.x - this.ballX, dz = ball.z - this.ballZ, d = Math.hypot(dx, dz); if (d > .3) { if (d < 1.2) this.neu(ball.x - dx / 2, ball.z - dz / 2, Math.atan2(dx, dz), .05, d * .62, .34, 1); this.ballX = ball.x; this.ballZ = ball.z; } } else { this.ballX = ball.x; this.ballZ = ball.z; }
    // Schweif
    const W = this.weg, l = W[0], v = l && dt > 0 ? l.distanceTo(ball) / dt : 0; if (v > 60) W.length = 0; if (dt > 0) { W.unshift(new V3().copy(ball)); if (W.length > NB) W.length = NB; this.warm += (clamp((v - 13) / 8, 0, 1) - this.warm) * Math.min(1, dt * (v > 13 ? 14 : 7)); } this.band.visible = this.warm > .03 && W.length > 3; if (!this.band.visible) return;
    const P = this.band.geometry.getAttribute('position') as THREE.BufferAttribute, L = this.band.geometry.getAttribute('al') as THREE.BufferAttribute; for (let i = 0; i < NB; i++) { const k = Math.min(i, W.length - 1), p = W[k]; RI.subVectors(W[Math.max(0, k - 1)], W[Math.min(W.length - 1, k + 1)]); SE.subVectors(cam.position, p).cross(RI); const q = SE.length() || 1, t = 1 - k / (NB - 1); SE.multiplyScalar(.13 * t / q); P.setXYZ(i * 2, p.x + SE.x, p.y + SE.y, p.z + SE.z); P.setXYZ(i * 2 + 1, p.x - SE.x, p.y - SE.y, p.z - SE.z); L.setX(i * 2, t * .5 * this.warm); L.setX(i * 2 + 1, t * .5 * this.warm); } P.needsUpdate = L.needsUpdate = true;
  }
}
const RI = new V3(), SE = new V3();
