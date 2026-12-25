// Mal-Shader: alles wird direkt in Bildschirmfarben gemischt (wie Gouache), Licht wird in Flächen gelegt.
import * as THREE from 'three';
import { strokeTile, shadeMask, leafCard, MASK } from './textures';

export const SUN = new THREE.Vector3(-.8, .5, -.22).normalize();       // wirft die langen Schatten
export const SHADOW = new THREE.Vector2(-SUN.x / SUN.y, -SUN.z / SUN.y); // Schattenversatz pro Meter Höhe
// wx/wz: äußerste Ballposition (Park: Hecke, Hof: Bande); yard: Banden, von denen der Ball zurückprallt
export const PITCH = { x: 18, z: 11.5, wx: 20.6, wz: 12.9, yard: false, goalW: 2.1, goalH: 2.05, goalD: 1.6 };
export const PLACES = [{ name: 'Park', x: 18, z: 11.5, wx: 20.6, wz: 12.9, yard: false }, { name: 'Hinterhof', x: 13.5, z: 7.8, wx: 13.66, wz: 7.65, yard: true }];
export function setPitch(i: number) { const { name, ...p } = PLACES[i]; Object.assign(PITCH, p); U.yard.value = p.yard ? 1 : 0; }

export const TREES = [
  { x: -23, z: -15.5, r: 3.2 }, { x: -14, z: -17.4, r: 2.7 }, { x: -4.5, z: -15.6, r: 3.1 }, { x: 7, z: -17.6, r: 2.6 },
  { x: 15, z: -15.4, r: 3.3 }, { x: 25, z: -14, r: 3.4 }, { x: 28, z: -4, r: 3.3 }, { x: 28.5, z: 6, r: 3 }, { x: -28, z: -5, r: 3.4 }, { x: -28, z: 5, r: 3 },
];
export const U = {
  time: { value: 0 }, tile: { value: null as any }, mask: { value: null as any }, leaf: { value: null as any },
  sun: { value: new THREE.Vector3(-.62, .62, .48).normalize() }, sh: { value: SHADOW }, focus: { value: new THREE.Vector2() },
  tl: { value: new THREE.Vector3(1, 1, 1) }, ts: { value: new THREE.Vector3(1, 1, 1) }, lamp: { value: 0 }, skyA: { value: new THREE.Color() }, skyB: { value: new THREE.Color() }, cloud: { value: new THREE.Color() }, night: { value: 0 }, vh: { value: 800 }, yard: { value: 0 },
};
// Tageszeiten: Lichtfarbe, Schattenfarbe, Himmel, Schattenlänge, Lampen
export interface Mood { name: string; tl: [number, number, number]; ts: [number, number, number]; sky: [string, string, string]; len: number; lamp: number; night: number; glow: [number, number, number] }
export const MOODS: Mood[] = [
  { name: 'Mittag', tl: [.95, 1.02, 1.1], ts: [1.2, 1.17, 1.12], sky: ['#a9dcf0', '#1c7fd6', '#ffffff'], len: .5, lamp: 0, night: 0, glow: [.05, .05, .05] },
  { name: 'Nachmittag', tl: [1, 1, 1], ts: [1, 1, 1], sky: ['#9ed6eb', '#1a70cc', '#fff5db'], len: 1, lamp: 0, night: 0, glow: [.15, .11, .057] },
  { name: 'Abend', tl: [1.13, .84, .68], ts: [.98, .78, 1.08], sky: ['#ffb070', '#5a4d9e', '#ff9f86'], len: 1.35, lamp: .55, night: .25, glow: [.3, .12, .06] },
  { name: 'Nacht', tl: [.5, .66, .98], ts: [.55, .6, 1], sky: ['#2f4a86', '#0c1638', '#4a5f98'], len: .8, lamp: 1, night: 1, glow: [.0, .02, .07] },
];
export function setMood(i: number) { const m = MOODS[i], base = -SUN.x / SUN.y; U.tl.value.set(...m.tl); U.ts.value.set(...m.ts); U.skyA.value.set(m.sky[0]); U.skyB.value.set(m.sky[1]); U.cloud.value.set(m.sky[2]); U.lamp.value = m.lamp; U.night.value = m.night; SHADOW.set(base * m.len, -SUN.z / SUN.y * m.len); return m; }
export function initPaint() { U.tile.value = strokeTile(); U.mask.value = shadeMask(TREES, SHADOW); U.leaf.value = leafCard(); }

export const COMMON = /* glsl */`
uniform float time; uniform sampler2D tile, mask; uniform vec3 sun; uniform vec2 sh; uniform vec3 tl, ts; uniform float lamp, yard;
vec3 lampAt(vec3 w){ if(lamp<=0.) return vec3(0.); if(yard>.5){ float s=0.; for(int i=0;i<4;i++){ vec3 d=w-vec3(-12.+float(i)*8.,3.,-7.); s+=exp(-dot(d,d)/9.); } vec2 q=w.xz/vec2(13.,8.); return lamp*(vec3(1.,.72,.38)*(s*.9+exp(-pow(w.z+7.,2.)/9.)*.3)+vec3(.95,.80,.56)*.5*exp(-dot(q,q)*dot(q,q)*.5)); } float s=0.; for(int i=0;i<5;i++){ vec2 d=w.xz-vec2(-18.+float(i)*9.75,-19.4); s+=exp(-dot(d,d)/13.); } float z=w.z+13.4; vec2 q=w.xz/vec2(17.,10.); return lamp*(vec3(1.,.72,.38)*(s*.95+exp(-z*z/7.)*.42)+vec3(.82,.80,.66)*.42*exp(-dot(q,q)*dot(q,q)*.6)); }
vec2 sway(vec2 p){ return vec2(sin(time*.7+p.y*.4)+.5*sin(time*1.7+p.x*.6), cos(time*.6+p.x*.5))*.0011; }
vec2 maskAt(vec2 p){ return texture2D(mask, p/${MASK.toFixed(1)}+.5+sway(p)).rg; }
float litAt(vec2 p){ return smoothstep(.42,.58, maskAt(p).r); }
`;
export const GROUND = /* glsl */`
float ln(float d,float w){ return 1.-smoothstep(w*.55,w,abs(d)); }
vec3 ground(vec2 p, out float lit){
  vec3 a=texture2D(tile,p/6.3).rgb, b=texture2D(tile,p.yx/17.+.37).rgb, c=texture2D(tile,p*vec2(.021,.03)+.1).rgb;
  vec2 m=maskAt(p);
  lit=smoothstep(.455,.545, m.r+(a.b-.5)*.24+(b.b-.5)*.3);
  float v=a.r*.55+b.g*.45;
  vec3 L=mix(vec3(.42,.52,.23),vec3(.66,.70,.34),smoothstep(.25,.75,v));
  L=mix(L,vec3(.80,.79,.46),smoothstep(.62,.85,a.r)*.42);
  L=mix(L,vec3(.44,.59,.28),smoothstep(.45,.66,c.g+(a.b-.5)*.35)*.6);
  vec3 S=mix(vec3(.10,.25,.19),vec3(.22,.40,.22),smoothstep(.25,.8,v));
  S=mix(S,vec3(.12,.30,.29),smoothstep(.5,.7,c.r)*.5);
  float dirt=smoothstep(.42,.62,m.g+(a.g-.5)*.4);
  L=mix(L,mix(vec3(.72,.58,.33),vec3(.84,.72,.45),v),dirt*.75);
  S=mix(S,mix(vec3(.27,.28,.21),vec3(.36,.35,.25),v),dirt*.7);
  // Kanten zwischen Licht und Schatten leuchten etwas satter
  L*=tl; S*=ts; vec3 col=mix(S,L,lit);
  col=mix(col,vec3(.38,.54,.20)*mix(ts,tl,.6),(1.-abs(lit*2.-1.))*.35);
  // Kreidelinien
  vec2 q=abs(p); float e=(b.b-.5)*.05; float w=.075;
  float l=max(ln(q.x-18.+e,w)*step(q.y,11.55), ln(q.y-11.5+e,w)*step(q.x,18.05));
  l=max(l, ln(p.x+e,w)*step(q.y,11.5));
  l=max(l, ln(length(p)-3.+e,w));
  l=max(l, ln(q.x-13.+e,w)*step(q.y,5.5)); l=max(l, ln(q.y-5.5+e,w)*step(13.,q.x)*step(q.x,18.));
  l*=.45+.55*smoothstep(.2,.6,a.g);
  col=mix(col,mix(vec3(.62,.76,.66)*ts,vec3(.97,.97,.84)*tl,lit),l*.82);
  return col*(1.+lampAt(vec3(p.x,0.,p.y))*1.25);
}`;

const SKIN_V = /* glsl */`
#include <common>
#include <skinning_pars_vertex>`;

export interface PaintOpts { map?: THREE.Texture; glow?: THREE.Texture; vertexColors?: boolean; sway?: number; double?: boolean; rough?: number; noShade?: boolean }
/** Universalmaterial für Figuren, Häuser, Tore ... */
export function paint(o: PaintOpts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: o.map ?? null }, glowMap: { value: o.glow ?? null }, rough: { value: o.rough ?? .35 } },
    vertexColors: true, side: o.double ? THREE.DoubleSide : THREE.FrontSide,
    defines: { ...(o.map ? { MAP: 1 } : {}), ...(o.noShade ? { NOSHADE: 1 } : {}) },
    vertexShader: SKIN_V + /* glsl */`
      varying vec3 vN, vW, vC; varying vec2 vUv2;
      void main(){
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 w=vec4(transformed,1.); vec3 n=objectNormal;
        #ifdef USE_INSTANCING
          w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
        #endif
        w=modelMatrix*w; vW=w.xyz; vN=mat3(modelMatrix)*n; vC=vec3(1.); vUv2=uv;
        #ifdef USE_COLOR
          vC=color;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vC*=instanceColor;
        #endif
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: COMMON + /* glsl */`
      uniform sampler2D map, glowMap; uniform float rough;
      varying vec3 vN, vW, vC; varying vec2 vUv2;
      void main(){
        vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
        vec3 base=vC;
        #ifdef MAP
          base*=texture2D(map,vUv2).rgb;
        #endif
        vec3 an=abs(n); vec2 p=an.y>.6?vW.xz:(an.x>.7?vW.zy:vW.xy);
        vec3 t=texture2D(tile,p*.33).rgb;
        float br=(t.g-.5)*rough;
        float d=dot(n,sun);
        float k=smoothstep(-.02,.22,d+br*.8);
        float shade=1.;
        #ifndef NOSHADE
          shade=mix(.18,1.,litAt(vW.xz+sh*vW.y));
        #endif
        k*=shade;
        vec3 cool=base*vec3(.52,.58,.74)*ts+vec3(.015,.03,.05);
        vec3 warm=base*vec3(1.10,1.02,.86)*tl+vec3(.035,.02,0.);
        vec3 c=mix(cool,warm,k);
        c+=base*vec3(.16,.2,.1)*max(0.,-n.y)*.6;                 // grünes Bodenlicht
        vec3 V=normalize(cameraPosition-vW);
        float rim=pow(1.-max(dot(n,V),0.),3.)*max(0.,.35+dot(n,vec3(-.8,.5,-.2)));
        c+=vec3(1.,.82,.5)*tl*rim*.5*shade;
        c*=1.+br*.35; c+=base*lampAt(vW)*(.35+.4*max(0.,n.y+.4));
        #ifdef MAP
          float gl=texture2D(glowMap,vUv2).r; c=mix(c,vec3(1.,.74,.36)*(.75+t.g*.5),gl*smoothstep(0.,.6,lamp)*.9);
        #endif
        gl_FragColor=vec4(c,1.);
      }`,
  });
}

/** Schlagschatten: Geometrie flach auf die Wiese projiziert, per Stencil nur einmal abgedunkelt */
export function flatShadow() {
  return new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
    vertexShader: SKIN_V + /* glsl */`
      uniform vec2 sh; varying vec2 vP;
      void main(){
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 w=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          w=instanceMatrix*w;
        #endif
        w=modelMatrix*w; float h=max(w.y,0.); w.xz+=sh*h; w.y=.04; vP=w.xz;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: COMMON + `varying vec2 vP; void main(){ gl_FragColor=vec4(.09,.21,.18,mix(.3,.68,litAt(vP))); }`,
  });
}
