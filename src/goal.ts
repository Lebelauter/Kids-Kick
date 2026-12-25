// Tor mit verformbarem Netz: Auslenkung pro Knoten als gedämpfte Welle, der Ball drückt die Maschen nach außen.
import * as THREE from 'three';
import { paint, flatShadow, PITCH, U, COMMON } from './paint';
const { goalW: W, goalH: H, goalD: D } = PITCH, NU = 26, NV = 16, NS = 7;
const LEN = Math.hypot(H, D), NX = H / LEN, NY = D / LEN;

export interface Net { d: Float32Array; p: THREE.Vector3; a: number }
export class Goal {
  group = new THREE.Group(); private frame = new THREE.Group(); private x0 = PITCH.x; d = new Float32Array(NU * NV); v = new Float32Array(NU * NV);
  private p = new Float32Array(NU * NV * 3); private pull = new THREE.Vector3(); private pullA = 0;
  private geo = new THREE.BufferGeometry(); private A: Float32Array; private Bb: Float32Array; private segs: [number, number][] = [];
  private sideP = new Float32Array(2 * NS * NV * 3);
  constructor(public side: number, scene: THREE.Scene) {
    const x = PITCH.x * side, wood = paint({ rough: .7 }), sh = flatShadow();
    const bar = (a: THREE.Vector3, b: THREE.Vector3, t: number, col: string) => {
      const l = a.distanceTo(b), g = new THREE.BoxGeometry(t, l + t, t), c = new THREE.Color(col);
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: 24 }, () => [c.r, c.g, c.b]).flat(), 3));
      for (const m of [wood, sh]) { const o = new THREE.Mesh(g, m); o.position.copy(a).lerp(b, .5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); this.frame.add(o); }
    };
    const P = (px: number, y: number, z: number) => new THREE.Vector3(x + side * px, y, z);
    bar(P(0, 0, -W), P(0, H, -W), .11, '#e9e4d2'); bar(P(0, 0, W), P(0, H, W), .11, '#e9e4d2'); bar(P(0, H, -W), P(0, H, W), .11, '#f1ecdb');
    for (const z of [-W, W]) { bar(P(0, .03, z), P(D, .03, z), .05, '#a9a792'); bar(P(D - .1, 0, z), P(D + .03, .28, z), .05, '#6d4a35'); }
    bar(P(D, .03, -W), P(D, .03, W), .05, '#a9a792');
    // Kanten: Rückwand + zwei Seitendreiecke
    const n = (u: number, v: number) => v * NU + u, S = NU * NV, q = (k: number, a: number, v: number) => S + k * NS * NV + v * NS + a;
    for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) { if (u < NU - 1) this.segs.push([n(u, v), n(u + 1, v)]); if (v < NV - 1) this.segs.push([n(u, v), n(u, v + 1)]); }
    for (const k of [0, 1]) for (let v = 0; v < NV; v++) for (let a = 0; a < NS; a++) { if (a < NS - 1) this.segs.push([q(k, a, v), q(k, a + 1, v)]); if (v < NV - 1) this.segs.push([q(k, a, v), q(k, a, v + 1)]); }
    const M = this.segs.length; this.A = new Float32Array(M * 12); this.Bb = new Float32Array(M * 12);
    const e = new Float32Array(M * 8), idx: number[] = [];
    for (let i = 0; i < M; i++) { e.set([0, -1, 0, 1, 1, -1, 1, 1], i * 8); const o = i * 4; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.A, 3).setUsage(THREE.DynamicDrawUsage)); this.geo.setAttribute('b', new THREE.BufferAttribute(this.Bb, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('e', new THREE.BufferAttribute(e, 2)); this.geo.setIndex(idx);
    const net = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 b; attribute vec2 e; varying vec3 w;
        void main(){ vec3 p=mix(position,b,e.x); vec3 t=normalize(b-position+1e-5), V=normalize(cameraPosition-p); float dist=length(cameraPosition-p);
        w=p+normalize(cross(t,V))*e.y*max(.0075,dist*.00052); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: COMMON + `varying vec3 w; void main(){ gl_FragColor=vec4(mix(vec3(.66,.78,.72),vec3(1.,.98,.88),litAt(w.xz+sh*w.y))*(mix(ts,tl,.5)+lampAt(w)*.6),.8); }`,
    })); net.frustumCulled = false; net.renderOrder = 3; this.group.add(net); this.group.add(this.frame); scene.add(this.group); this.rebuild();
  }
  /** nach setPitch: Tor an die neue Torlinie stellen */
  move() { this.frame.position.x = this.side * (PITCH.x - this.x0); this.load(null); this.rebuild(); }
  /** Abstand zur Netzebene; > 0 = Ball beult das Netz aus */
  depth(p: THREE.Vector3) { return ((p.x * this.side - PITCH.x) * NX + (p.y - H) * NY); }
  normal(o: THREE.Vector3) { return o.set(NX * this.side, NY, 0); }
  push(p: THREE.Vector3, amt: number) {
    this.pull.copy(p); this.pullA = Math.max(this.pullA, amt);
    for (let v = 1; v < NV - 1; v++) for (let u = 0; u < NU; u++) {
      const i = v * NU + u, q = Math.hypot((u / (NU - 1) * 2 - 1) * W - p.z, (v / (NV - 1)) * LEN - this.along(p));
      const edge = Math.min(1, v / 3, (NV - 1 - v) / 3), t = amt * Math.pow(Math.max(0, 1 - q / 1.9), 1.35) * (.45 + .55 * edge);
      if (q < 1.9 && this.d[i] < t) { this.v[i] = Math.max(this.v[i], (t - this.d[i]) * 30); this.d[i] = t; }
    }
  }
  private along(p: THREE.Vector3) { return (p.x * this.side - PITCH.x) * NY + (H - p.y) * NX; }
  step(dt: number) {
    const { d, v } = this; this.pullA *= Math.exp(-dt * 5);
    for (let j = 1; j < NV - 1; j++) for (let u = 0; u < NU; u++) {
      const i = j * NU + u, l = u ? d[i - 1] : d[i] * .8, r = u < NU - 1 ? d[i + 1] : d[i] * .8;
      v[i] += ((l + r + d[i - NU] + d[i + NU] - 4 * d[i]) * 900 - d[i] * 45 - v[i] * 4.5) * dt;
    }
    for (let i = 0; i < d.length; i++) d[i] += v[i] * dt;
  }
  save(): Net { return { d: this.d.slice(), p: this.pull.clone(), a: this.pullA }; }
  load(n: Net | null) { if (n) { this.d.set(n.d); this.pull.copy(n.p); this.pullA = n.a; } else { this.d.fill(0); this.pullA = 0; } this.v.fill(0); }
  rebuild() {
    const { p, d, side } = this, al = this.along(this.pull);
    for (let v = 0; v < NV; v++) for (let u = 0; u < NU; u++) {
      const i = v * NU + u, t = v / (NV - 1), sag = Math.sin(t * Math.PI) * -.09;
      let z = (u / (NU - 1) * 2 - 1) * W, s = t * LEN;
      if (this.pullA > .02 && v > 0 && v < NV - 1) { const k = d[i] * .42; z += (this.pull.z - z) * Math.min(.5, k); s += (al - s) * Math.min(.45, k); } // Maschen ziehen sich zum Ball
      const n = d[i] + sag;
      p[i * 3] = side * (PITCH.x + s * NY + n * NX); p[i * 3 + 1] = Math.max(.02, H - s * NX + n * NY); p[i * 3 + 2] = z;
    }
    for (const k of [0, 1]) for (let v = 0; v < NV; v++) for (let a = 0; a < NS; a++) {
      const e = (v * NU + (k ? NU - 1 : 0)) * 3, o = (k * NS * NV + v * NS + a) * 3, f = a / (NS - 1), py = H * (1 - v / (NV - 1));
      this.sideP[o] = side * (PITCH.x + .07) + (p[e] - side * (PITCH.x + .07)) * f; this.sideP[o + 1] = py + (p[e + 1] - py) * f; this.sideP[o + 2] = (k ? W : -W) * (1 - f) + p[e + 2] * f;
    }
    const S = NU * NV, get = (i: number, a: Float32Array, o: number) => { const s = i < S ? p : this.sideP, j = (i < S ? i : i - S) * 3; a[o] = s[j]; a[o + 1] = s[j + 1]; a[o + 2] = s[j + 2]; };
    this.segs.forEach(([a, b], i) => { for (let k = 0; k < 4; k++) { get(a, this.A, i * 12 + k * 3); get(b, this.Bb, i * 12 + k * 3); } });
    this.geo.attributes.position.needsUpdate = this.geo.attributes.b.needsUpdate = true;
  }
}
