// Regen: Striche, Aufspritzer, gespiegelte Welt für die Pfützen, Regenschirme
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { U, paint } from './paint';
import { tools } from './teile';
const instanced = (n: number) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('off', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).map(() => Math.random()), 3)); g.instanceCount = n; return g; };

export class Rain {
  group = new THREE.Group(); private rt = new THREE.WebGLRenderTarget(4, 4, { stencilBuffer: false }); private cam = new THREE.PerspectiveCamera(); private bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); private ripN = 0;
  constructor(private scene: THREE.Scene) {
    const mat = (vs: string, fs: string) => new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec3 off; uniform float rt; varying vec2 u; varying float al; ` + vs, fragmentShader: `uniform vec3 tl, ts; uniform float lamp, night; varying vec2 u; varying float al; ` + fs });
    const drops = new THREE.Mesh(instanced(1500), mat(`void main(){ u=vec2(position.x+.5,position.y); vec3 S=vec3(26.,18.,26.), f=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]), c=cameraPosition+f*12.5, vel=vec3(-1.6,-15.,.4)*(.85+.3*off.x);
      vec3 p=mod(off*S+vel*rt-c,S)-S*.5+c, d=normalize(vel), V=normalize(cameraPosition-p); float z=length(cameraPosition-p); p+=-d*position.y*(.45+.35*off.y)+normalize(cross(d,V))*position.x*max(.011,z*.0014);
      al=smoothstep(1.5,5.,z)*step(0.,p.y)*(.5+.5*off.z); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, `void main(){ gl_FragColor=vec4(mix(vec3(.80,.89,.96),vec3(.72,.82,1.),night)*mix(ts,tl,.6)+lamp*.12,al*.42*(1.-abs(u.x*2.-1.)*.5)*smoothstep(0.,.35,u.y)); }`));
    const hits = new THREE.Mesh(instanced(420), mat(`uniform vec2 focus; float h(float n){ return fract(sin(n)*43758.5); } void main(){ u=vec2(position.x*2.,position.y); float s=off.x*91.7+off.y*13.1, t=rt*(1.5+off.z)+off.x*9., k=floor(t); t-=k; al=t; vec2 S=vec2(34.,34.), r=vec2(h(s+k*1.7),h(s*1.3+k*2.9)); r=(r-.5)*S+focus;
      vec4 v=viewMatrix*vec4(r.x,.03,r.y,1.); v.xy+=vec2(position.x*.34,position.y*.24)*(.7+.6*off.y); gl_Position=projectionMatrix*v; }`, `void main(){ float x=abs(u.x), y=u.y, a=al; float e=1.-smoothstep(.05,.12,length(vec2((x-a*.75)*1.,y-4.*a*(1.-a)*.75))); e=max(e,(1.-smoothstep(.04,.10,length(vec2(x-a*.3,y-3.2*a*(1.-a)))))*.8); float g=(1.-smoothstep(.0,.14,y))*(1.-smoothstep(a*.8,a*.8+.15,x))*.35; float o=max(e,g)*(1.-a); if(o<.03) discard; gl_FragColor=vec4(vec3(.90,.96,1.)*mix(ts,tl,.6)+lamp*.1,o*.8); }`));
    for (const m of [drops, hits]) { m.frustumCulled = false; m.renderOrder = 4; m.layers.set(1); this.group.add(m); } this.group.visible = false; scene.add(this.group); U.refl.value = this.rt.texture;
  }
  size(w: number, h: number) { this.rt.setSize(Math.max(4, Math.round(w)), Math.max(4, Math.round(h))); }
  /** Boden, Schatten, Gras und Markierungen spiegeln sich nicht: nur Ebene 1 */
  sort() { this.scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m) && (m.stencilWrite || o.renderOrder === -2 || o.renderOrder === 2 || o.userData.dry)) o.layers.set(1); }); }
  ripple(x: number, z: number) { U.rip.value[this.ripN = (this.ripN + 1) % 8].set(x, z, U.rt.value); }
  /** Welt von unten sehen und als Textur für water() bereitstellen */
  mirror(R: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera) {
    const c = this.cam, d = cam.getWorldDirection(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); c.position.set(cam.position.x, -cam.position.y, cam.position.z); c.up.set(up.x, -up.y, up.z); c.lookAt(cam.position.x + d.x, -cam.position.y - d.y, cam.position.z + d.z);
    c.near = cam.near; c.far = cam.far; c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.updateMatrixWorld(); U.reflM.value.multiplyMatrices(this.bias, c.projectionMatrix).multiply(c.matrixWorldInverse);
    R.setRenderTarget(this.rt); R.clear(); R.render(this.scene, c);
  }
}
const SH = ['#e2604a', '#3f9d95', '#f3c24b', '#7fa6cf'];
export function umbrella(k: number) {
  const { cyl } = tools, dome = new THREE.SphereGeometry(.62, 16, 5, 0, Math.PI * 2, 0, 1.15).toNonIndexed(), n = dome.attributes.position.count, a = new Float32Array(n * 3), A = new THREE.Color(SH[k % 4]), B = new THREE.Color('#fff3dc'), P = dome.attributes.position;
  for (let i = 0; i < n; i += 3) { const x = P.getX(i) + P.getX(i + 1) + P.getX(i + 2), z = P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2), c = Math.floor((Math.atan2(z, x) / Math.PI + 1) * 4) % 2 ? A : B; for (let j = 0; j < 3; j++) a.set([c.r, c.g, c.b], (i + j) * 3); }
  dome.setAttribute('color', new THREE.BufferAttribute(a, 3)); dome.translate(0, 1.0, 0); const stick = cyl(.014, .014, 1.05, 0, 1.05, 0, '#4a3a3a', 6);
  const m = new THREE.Mesh(mergeGeometries([dome, stick].map(tools.norm))!, paint({ double: true, noShade: true })); m.position.set(.2, 0, .1); m.rotation.z = -.08; return m;
}
