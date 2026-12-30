// Mal-Shader: alles wird direkt in Bildschirmfarben gemischt (wie Gouache), Licht wird in Flächen gelegt.
import * as THREE from 'three';
import { strokeTile, shadeMask, leafCard, MASK } from './textures';

export const SUN = new THREE.Vector3(-.8, .5, -.22).normalize();       // wirft die langen Schatten
export const SHADOW = new THREE.Vector2(-SUN.x / SUN.y, -SUN.z / SUN.y); // Schattenversatz pro Meter Höhe
export type Boden = 'wiese' | 'pflaster' | 'sand' | 'schnee';
/** wx/wz: äußerste Ballposition; yard: Banden, von denen der Ball zurückprallt; boden: Klang der Schritte und Staubfarbe; glatt: Ball rollt weiter;
 *  schnee: »Regen« heißt hier Schneefall; fz: wie weit die Kamera nach hinten und vorn mitgeht; nah: Kameraabstand */
export interface Place { name: string; x: number; z: number; wx: number; wz: number; yard: boolean; boden: Boden; glatt: boolean; schnee: boolean; fz: [number, number]; nah: number; /** Laternen (x, z) und Geräuschkulisse der Liga-Plätze */ licht?: [number, number][]; klang?: number }
export const PLACES: Place[] = [
  { name: 'Park', x: 18, z: 11.5, wx: 20.6, wz: 12.9, yard: false, boden: 'wiese', glatt: false, schnee: false, fz: [-7.5, 8], nah: 1 },
  { name: 'Hinterhof', x: 13.5, z: 7.8, wx: 13.66, wz: 7.65, yard: true, boden: 'pflaster', glatt: false, schnee: false, fz: [-3.4, 3.8], nah: .9 },
  { name: 'Strand', x: 16, z: 9.6, wx: 18.4, wz: 10.9, yard: false, boden: 'sand', glatt: false, schnee: false, fz: [-5.8, 6.2], nah: .96 },
  { name: 'Winterdorf', x: 15, z: 8.8, wx: 15.16, wz: 8.65, yard: true, boden: 'schnee', glatt: true, schnee: true, fz: [-4.4, 4.8], nah: .94 },
  { name: 'Stadion', x: 18, z: 11.5, wx: 20.6, wz: 12.9, yard: false, boden: 'wiese', glatt: false, schnee: false, fz: [-7.5, 8], nah: 1 },
  // Bolzplätze der Liga: klein, mal mehr und mal weniger Rasen
  { name: 'Lindenplatz', x: 14.5, z: 8.6, wx: 16.6, wz: 9.8, yard: false, boden: 'wiese', glatt: false, schnee: false, fz: [-4.2, 4.6], nah: .92, licht: [[-15, -11.6], [-1.5, -11.6], [12.5, -11.6], [18.4, 3]], klang: 0 },
  { name: 'Dorfwiese', x: 15.5, z: 9.2, wx: 17.8, wz: 10.4, yard: false, boden: 'wiese', glatt: false, schnee: false, fz: [-4.8, 5.2], nah: .94, licht: [[-13, -12.2], [13.5, -12.2]], klang: 0 },
  { name: 'Am Bahndamm', x: 14.5, z: 8.4, wx: 16.6, wz: 9.6, yard: false, boden: 'wiese', glatt: false, schnee: false, fz: [-4, 4.4], nah: .92, licht: [[-14.5, -11.2], [2, -11.2], [17.6, -8]], klang: 1 },
  { name: 'Blockkäfig', x: 13.5, z: 7.8, wx: 13.66, wz: 7.65, yard: true, boden: 'pflaster', glatt: false, schnee: false, fz: [-3.4, 3.8], nah: .9, licht: [[-14.6, -8.6], [14.6, -8.6], [0, -8.6]], klang: 1 },
  { name: 'Garagenhof', x: 13, z: 7.6, wx: 13.16, wz: 7.45, yard: true, boden: 'pflaster', glatt: false, schnee: false, fz: [-3.2, 3.6], nah: .9, licht: [[-10, -7.4], [-2, -7.4], [6, -7.4], [12.4, -7.4]], klang: 1 },
  { name: 'Schulhof', x: 14, z: 8.2, wx: 16, wz: 9.4, yard: false, boden: 'pflaster', glatt: false, schnee: false, fz: [-3.8, 4.2], nah: .91, licht: [[-13, -11], [0, -11], [13, -11]], klang: 1 },
  { name: 'Hof Sonnenblick', x: 15, z: 8.8, wx: 17.2, wz: 10, yard: false, boden: 'wiese', glatt: false, schnee: false, fz: [-4.4, 4.8], nah: .93, licht: [[-9.5, -12.6], [7, -12.8]], klang: 0 },
  { name: 'Kanalufer', x: 14.5, z: 8.4, wx: 16.6, wz: 9.6, yard: false, boden: 'sand', glatt: false, schnee: false, fz: [-4, 4.4], nah: .92, licht: [[-15, -10.8], [-5, -10.8], [5, -10.8], [15, -10.8]], klang: 0 },
  { name: 'Gartenkolonie', x: 13.5, z: 8.2, wx: 15.6, wz: 9.4, yard: false, boden: 'wiese', glatt: false, schnee: false, fz: [-3.8, 4.2], nah: .91, licht: [[-12, -11.4], [-2.5, -11.4], [9, -11.4]], klang: 0 },
  { name: 'Waldrand', x: 15, z: 8.8, wx: 17.2, wz: 10, yard: false, boden: 'wiese', glatt: false, schnee: false, fz: [-4.4, 4.8], nah: .93, licht: [[-6, -12.4], [8, -12.4]], klang: 0 }];
/** Ab hier beginnen die zehn Plätze der Liga */
export const LIGA = 5;
export const PITCH = { ...PLACES[0], goalW: 2.1, goalH: 2.05, goalD: 1.6 };
/** Schatten nehmen die Farbe des Bodens an: grün auf Rasen, blau auf Schnee, violettbraun auf Sand und Asche */
const ASCHE = [10, 12], TON: Record<Boden | 'asche', { sch: string; spur: string; abend: [number, number, number] }> = { wiese: { sch: '#17362e', spur: '#5b4a2c', abend: [1.08, .87, .70] }, pflaster: { sch: '#2a2a44', spur: '#6d6254', abend: [1.05, .87, .78] }, sand: { sch: '#4d2f3d', spur: '#9a6238', abend: [1, .87, .78] }, schnee: { sch: '#365287', spur: '#7d9ccb', abend: [1.0, .87, .92] }, asche: { sch: '#3a1f2a', spur: '#7c2f23', abend: [.88, .87, .82] } };
const ton = () => TON[ASCHE.includes(U.ort.value) ? 'asche' : PITCH.boden];
export function setPitch(i: number) { Object.assign(PITCH, PLACES[i]); U.ort.value = i; U.schF.value.set(ton().sch); U.spurF.value.set(ton().spur); U.leu.value.forEach((v, k) => { const l = PLACES[i].licht?.[k]; v.set(l?.[0] ?? 0, l?.[1] ?? -999); }); PUDDLES[i].forEach((q, k) => U.pud.value[k].set(...q)); }
/** Rollt der Ball weiter als sonst? */
export const rutscht = () => WET.on || PITCH.glatt;
// Regen: Pfützen als Ellipsen (x, z, rx, rz). Dieselben Zahlen bremsen den Ball und spiegeln im Shader.
export const WET = { on: false };
const PUDDLES: [number, number, number, number][][] = [
  [[-7.5, -5.5, 2.7, 1.35], [6.5, 5.6, 2.9, 1.4], [12.2, -6.4, 2.1, 1.15], [-12.4, 6.2, 2.2, 1.2], [2.4, -2.8, 1.6, .85], [-3, 8.4, 1.8, .95], [-10, -23.2, 4, 1.1], [9, -22.6, 3.6, 1]],
  [[-5.2, -3.6, 2, 1], [5.4, 3.5, 2.2, 1.1], [9.3, -4.2, 1.5, .9], [-9.6, 4.2, 1.6, .9], [.6, -5.8, 1.7, .7], [-1.4, 5, 1.4, .7], [16.4, 1.2, 1.1, 1.5], [-16.4, -2, 1.1, 1.7]],
  [[-6.4, -4.6, 2.3, 1.15], [5.9, 4.7, 2.4, 1.2], [10.8, -5.3, 1.8, 1], [-10.9, 5.2, 1.9, 1], [1.8, -2.6, 1.4, .8], [-2.4, 7.2, 1.6, .85], [20.6, 6.5, 1.3, 1], [-20.8, -7.5, 1.2, 1]],
  [[0, -99, 1, 1], [0, -99, 1, 1], [0, -99, 1, 1], [0, -99, 1, 1], [0, -99, 1, 1], [0, -99, 1, 1], [0, -99, 1, 1], [0, -99, 1, 1]],
  [[-7.5, -5.5, 2.5, 1.2], [6.5, 5.6, 2.7, 1.3], [11.4, -6.8, 2, 1.1], [-11.6, 6.6, 2.1, 1.1], [2.4, -2.8, 1.5, .8], [-3, 8.4, 1.7, .9], [-10, -15.4, 2.6, .6], [6, -15.6, 2.4, .6]]];
for (let i = 5; i < PLACES.length; i++) { const P = PLACES[i], w = (k: number) => { const v = Math.sin(i * 91.7 + k * 47.3) * 9301; return v - Math.floor(v); }; PUDDLES.push(Array.from({ length: 8 }, (_, k) => { const s = k % 2 ? 1 : -1, t = k % 4 < 2 ? 1 : -1; return [s * P.x * (.2 + (k >> 1) * .2 + w(k) * .1), t * P.z * (.25 + w(k + 9) * .5), 1.3 + w(k + 20) * 1.1, .75 + w(k + 30) * .5]; })); }
/** Wassertiefe 0..1 an einer Stelle, trocken immer 0 */
export function puddle(x: number, z: number) { if (!WET.on) return 0; let m = 0; for (const q of U.pud.value) { const a = (x - q.x) / q.z, b = (z - q.y) / q.w; m = Math.max(m, 1 - a * a - b * b); } return m; }

export const TREES = [
  { x: -23, z: -15.5, r: 3.2 }, { x: -14, z: -17.4, r: 2.7 }, { x: -4.5, z: -15.6, r: 3.1 }, { x: 7, z: -17.6, r: 2.6 },
  { x: 15, z: -15.4, r: 3.3 }, { x: 25, z: -14, r: 3.4 }, { x: 28, z: -4, r: 3.3 }, { x: 28.5, z: 6, r: 3 }, { x: -28, z: -5, r: 3.4 }, { x: -28, z: 5, r: 3 },
];
export const U = {
  time: { value: 0 }, tile: { value: null as any }, mask: { value: null as any }, leaf: { value: null as any },
  sun: { value: new THREE.Vector3(-.62, .62, .48).normalize() }, sh: { value: SHADOW }, focus: { value: new THREE.Vector2() },
  tl: { value: new THREE.Vector3(1, 1, 1) }, ts: { value: new THREE.Vector3(1, 1, 1) }, lamp: { value: 0 }, skyA: { value: new THREE.Color() }, skyB: { value: new THREE.Color() }, cloud: { value: new THREE.Color() }, night: { value: 0 }, vh: { value: 800 }, ort: { value: 0 }, leu: { value: Array.from({ length: 5 }, () => new THREE.Vector2(0, -999)) },
  /** Farbe von Schlagschatten und Spuren, je nach Boden */ schF: { value: new THREE.Color() }, spurF: { value: new THREE.Color() },
  wet: { value: 0 }, pud: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -99, 1, 1)) }, rt: { value: 0 }, refl: { value: null as any }, reflM: { value: new THREE.Matrix4() }, reflOn: { value: 0 }, rip: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, 0, -99)) },
};
// Tageszeiten: Lichtfarbe, Schattenfarbe, Himmel, Schattenlänge, Lampen
export interface Mood { name: string; tl: [number, number, number]; ts: [number, number, number]; sky: [string, string, string]; len: number; lamp: number; night: number; glow: [number, number, number] }
export const MOODS: Mood[] = [
  { name: 'Mittag', tl: [.95, 1.02, 1.1], ts: [1.2, 1.17, 1.12], sky: ['#a9dcf0', '#1c7fd6', '#ffffff'], len: .5, lamp: 0, night: 0, glow: [.05, .05, .05] },
  { name: 'Nachmittag', tl: [1, 1, 1], ts: [1, 1, 1], sky: ['#9ed6eb', '#1a70cc', '#fff5db'], len: 1, lamp: 0, night: 0, glow: [.15, .11, .057] },
  { name: 'Abend', tl: [1.13, .84, .68], ts: [.98, .78, 1.08], sky: ['#ffb070', '#5a4d9e', '#ff9f86'], len: 1.35, lamp: .55, night: .25, glow: [.3, .12, .06] },
  { name: 'Nacht', tl: [.5, .66, .98], ts: [.55, .6, 1], sky: ['#2f4a86', '#0c1638', '#4a5f98'], len: .8, lamp: 1, night: 1, glow: [.0, .02, .07] },
];
const GREY = ['#c3ced2', '#7890a0', '#e4e8e6'], WL = [.8, .88, .98], WS = [1.12, 1.16, 1.22];
/** Tageszeit setzen; bei Regen grauer Himmel, weiches Licht, Lampen schon am Tag */
export function setMood(i: number) {
  const m = { ...MOODS[i] }; if (i === 2) m.tl = ton().abend; /* sonst läuft heller oder roter Boden am Abend in reines Orange über */ if (WET.on) { const k = [.92, .9, .45, .2][i]; m.tl = m.tl.map((v, j) => v * WL[j]) as Mood['tl']; m.ts = m.ts.map((v, j) => v * WS[j]) as Mood['ts']; m.sky = m.sky.map((c, j) => '#' + new THREE.Color(c).lerp(new THREE.Color(GREY[j]), k).getHexString()) as Mood['sky']; if (i === 3) { m.tl = [.52, .7, 1.05]; m.ts = [.78, .9, 1.4]; } m.len = .22; m.lamp = Math.max(.42, m.lamp); m.glow = m.glow.map(v => v * .35) as Mood['glow']; } U.wet.value = +WET.on;
  const base = -SUN.x / SUN.y; U.tl.value.set(...m.tl); U.ts.value.set(...m.ts); U.skyA.value.set(m.sky[0]); U.skyB.value.set(m.sky[1]); U.cloud.value.set(m.sky[2]); U.lamp.value = m.lamp; U.night.value = m.night; SHADOW.set(base * m.len, -SUN.z / SUN.y * m.len); return m; }
export function initPaint() { U.tile.value = strokeTile(); U.mask.value = shadeMask(TREES, SHADOW); U.leaf.value = leafCard(); }

export const COMMON = /* glsl */`
uniform float time; uniform sampler2D tile, mask; uniform vec3 sun; uniform vec2 sh; uniform vec3 tl, ts; uniform float lamp, ort, wet; uniform vec2 leu[5]; uniform vec4 pud[8];
float pudAt(vec2 p){ float m=wet>.5?-2.:-9.; if(wet>.5) for(int i=0;i<8;i++){ vec2 d=(p-pud[i].xy)/pud[i].zw; m=max(m,1.-dot(d,d)); } return m; }
vec3 lampAt(vec3 w){ if(lamp<=0.) return vec3(0.); 
  if(ort>4.5){ float s=0.; for(int i=0;i<5;i++){ vec2 d=w.xz-leu[i]; s+=exp(-dot(d,d)/11.); } vec2 q=w.xz/vec2(15.,9.5); return lamp*(vec3(1.,.72,.38)*s*.8+mix(vec3(.05,.07,.13),vec3(.58,.50,.36),smoothstep(.56,1.,lamp))*exp(-dot(q,q)*dot(q,q)*.5)); }   // Laternen der Liga-Plätze
  if(ort>3.5){ vec2 q=w.xz/vec2(30.,24.); float r=dot(q,q); return (vec3(.78,.36,.02)*smoothstep(.56,1.,lamp)+vec3(.02,.30,.34)*lamp)*exp(-r*r*.5); }   // Flutlicht
  if(ort>2.5){ vec2 q=w.xz/vec2(15.,9.), f=w.xz-vec2(-4.2,-11.9); float s=0.; for(int i=0;i<5;i++){ vec2 d=w.xz-vec2(-15.8+float(i)*8.,-10.7); s+=exp(-dot(d,d)/9.); } return lamp*(vec3(1.,.72,.38)*(s*.6+exp(-pow(w.z+12.,2.)/8.)*.4)+vec3(1.,.5,.18)*exp(-dot(f,f)/7.)*(.75+.12*sin(time*11.)+.1*sin(time*17.))+mix(vec3(.02,.06,.12),vec3(.50,.36,.20),smoothstep(.56,1.,lamp))*exp(-dot(q,q)*dot(q,q)*.5)); }
  if(ort>1.5){ vec2 q=w.xz/vec2(16.,10.), f=w.xz-vec2(-17.3,-13.6); return lamp*(vec3(1.,.72,.38)*(exp(-pow(w.z+13.,2.)/9.)*.62+exp(-dot(f,f)/8.)*.6)+mix(vec3(.10,.12,.22),vec3(.52,.40,.24),smoothstep(.56,1.,lamp))*exp(-dot(q,q)*dot(q,q)*.5)); }
  if(ort>.5){ float s=0.; for(int i=0;i<4;i++){ vec3 d=w-vec3(-12.+float(i)*8.,3.,-7.); s+=exp(-dot(d,d)/9.); } vec2 q=w.xz/vec2(13.,8.); return lamp*(vec3(1.,.72,.38)*(s*.9+exp(-pow(w.z+7.,2.)/9.)*.3)+vec3(.95,.80,.56)*.5*exp(-dot(q,q)*dot(q,q)*.5)); } float s=0.; for(int i=0;i<5;i++){ vec2 d=w.xz-vec2(-18.+float(i)*9.75,-19.4); s+=exp(-dot(d,d)/13.); } float z=w.z+13.4; vec2 q=w.xz/vec2(17.,10.); return lamp*(vec3(1.,.72,.38)*(s*.95+exp(-z*z/7.)*.42)+vec3(.82,.80,.66)*.42*exp(-dot(q,q)*dot(q,q)*.6)); }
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
  if(wet>.5){ float mud=smoothstep(-.32,-.05,pudAt(p)+(a.b-.5)*.5+(b.g-.5)*.4); L=mix(L*vec3(.82,.95,.84),vec3(.46,.37,.25),mud*.75); S=mix(S*vec3(1.05,1.2,1.1),vec3(.28,.25,.22),mud*.75); }
  // Kanten zwischen Licht und Schatten leuchten etwas satter
  L*=tl; S*=ts; vec3 col=mix(S,L,lit);
  col=mix(col,vec3(.38,.54,.20)*mix(ts,tl,.6),(1.-abs(lit*2.-1.))*.35);
  // Kreidelinien
  vec2 q=abs(p); float e=(b.b-.5)*.05; float w=.075;
  float l=max(ln(q.x-18.+e,w)*step(q.y,11.55), ln(q.y-11.5+e,w)*step(q.x,18.05));
  l=max(l, ln(p.x+e,w)*step(q.y,11.5));
  l=max(l, ln(length(p)-3.+e,w));
  l=max(l, ln(q.x-13.+e,w)*step(q.y,5.5)); l=max(l, ln(q.y-5.5+e,w)*step(13.,q.x)*step(q.x,18.));
  l=max(l, ln(length(vec2(q.x-18.,q.y-11.5))-.8+e,w)*step(q.x,18.)*step(q.y,11.5));
  l*=.45+.55*smoothstep(.2,.6,a.g);
  col=mix(col,mix(vec3(.62,.76,.66)*ts,vec3(.97,.97,.84)*tl,lit),l*.82);
  return col*(1.+lampAt(vec3(p.x,0.,p.y))*1.25);
}`;

/** Wasser: Spiegelung, Tropfenringe, Wellen von Ball und Schuhen */
export const WATER = /* glsl */`
uniform float rt, reflOn; uniform sampler2D refl; uniform mat4 reflM; uniform vec3 rip[8], skyA, skyB;
vec2 h2(vec2 c){ return fract(sin(vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3))))*43758.5); }
vec2 drops(vec2 p){ vec2 n=vec2(0.); for(int i=0;i<2;i++){ vec2 q=p*(1.5+float(i)*.7)+float(i)*7.3, c=floor(q); vec2 h=h2(c); float t=rt*(.9+h.y*.5)+h.x, k=floor(t); t-=k; vec2 o=.32+.36*h2(c+k*3.1), d=fract(q)-o; float r=length(d), e=r-t*.34; n+=d/max(r,.01)*sin(e*52.)*exp(-abs(e)*24.)*(1.-t); } return n; }
vec2 waves(vec2 p){ vec2 n=vec2(0.); for(int i=0;i<8;i++){ float a=rt-rip[i].z; if(a<0.||a>2.) continue; vec2 d=p-rip[i].xy; float r=length(d), e=r-a*1.5-.08; n+=d/max(r,.01)*sin(e*20.)*exp(-abs(e)*6.)*exp(-a*2.2); } return n; }
vec3 water(vec3 col, vec3 w, float deep, float sheen){
  vec3 V=normalize(cameraPosition-w); vec2 n=drops(w.xz)*.55+waves(w.xz)*1.3; n*=mix(.35,1.,deep);
  vec4 q=reflM*vec4(w,1.); vec2 u=q.xy/q.w+n*vec2(.035,.05); vec3 r=mix(skyA,skyB,.45); if(reflOn>.5) r=texture2D(refl,clamp(u,.002,.998)).rgb;
  float f=mix(.52,.95,pow(1.-clamp(V.y,0.,1.),2.)); vec3 pool=mix(col*vec3(.42,.47,.55),mix(r,mix(skyA,skyB,.3),.16)*vec3(.95,.99,1.03),f); pool+=max(0.,n.x*.6-n.y)*.32*mix(ts,tl,.5);
  return mix(mix(col,r,sheen*f)+max(0.,-n.y)*sheen*.5,pool,deep); }`;

const SKIN_V = /* glsl */`
#include <common>
#include <skinning_pars_vertex>`;

export interface PaintOpts { map?: THREE.Texture; glow?: THREE.Texture; vertexColors?: boolean; sway?: number; double?: boolean; rough?: number; noShade?: boolean; face?: THREE.Texture }
/** Universalmaterial für Figuren, Häuser, Tore ... */
export function paint(o: PaintOpts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: o.map ?? null }, glowMap: { value: o.glow ?? null }, rough: { value: o.rough ?? .35 }, face: { value: o.face ?? null } },
    vertexColors: true, side: o.double ? THREE.DoubleSide : THREE.FrontSide,
    defines: { ...(o.map ? { MAP: 1 } : {}), ...(o.noShade ? { NOSHADE: 1 } : {}), ...(o.face ? { FIGUR: 1 } : {}) },
    vertexShader: SKIN_V + /* glsl */`
      varying vec3 vN, vW, vC; varying vec2 vUv2;
      #ifdef FIGUR
        attribute vec2 art; varying float vF;
      #endif
      void main(){
        #ifdef FIGUR
          vF=art.x;
        #endif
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
      #ifdef FIGUR
        uniform sampler2D face; varying float vF;
      #endif
      void main(){
        vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
        vec3 base=vC;
        #ifdef MAP
          base*=texture2D(map,vUv2).rgb;
        #endif
        #ifdef FIGUR
          if(vF>.5) base=texture2D(face,vUv2).rgb;
        #endif
        vec3 an=abs(n); vec2 p=an.y>.6?vW.xz:(an.x>.7?vW.zy:vW.xy);
        vec3 t=texture2D(tile,p*.33).rgb;
        float br=(t.g-.5)*rough;
        float d=dot(n,sun);
        float k=smoothstep(-.02,.22,d+br*.8);
        #ifdef FIGUR
          br*=1.-.7*vF; k=mix(smoothstep(-.18,.38,d+br*.5),.42+.58*smoothstep(-.45,.45,d),vF);   // weicher als Häuser, das Gesicht nie ganz dunkel
        #endif
        float shade=1.;
        #ifndef NOSHADE
          shade=mix(.18,1.,litAt(vW.xz+sh*vW.y));
        #endif
        k*=shade;
        vec3 cool=base*vec3(.52,.58,.74)*ts+vec3(.015,.03,.05);
        #ifdef FIGUR
          cool=base*mix(vec3(.60,.56,.68),vec3(.74,.62,.64),vF)*ts+vec3(.02,.02,.035);
        #endif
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

/** Tuschelinie der Figuren: Rückseiten, ein wenig nach außen geschoben, in der dunklen Farbe der Fläche */
export function kontur() {
  return new THREE.ShaderMaterial({
    uniforms: U, vertexColors: true, side: THREE.BackSide,
    vertexShader: SKIN_V + /* glsl */`
      attribute vec2 art; varying vec3 vC;
      void main(){
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 w=modelMatrix*vec4(transformed,1.); vC=color; float d=distance(w.xyz,cameraPosition);
        w.xyz+=normalize(mat3(modelMatrix)*objectNormal)*art.y*clamp(d*.0009,.0015,.013);
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `uniform vec3 ts; varying vec3 vC; void main(){ gl_FragColor=vec4((vC*vec3(.42,.28,.27)+vec3(.03,.015,.02))*ts,1.); }`,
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
    fragmentShader: COMMON + `uniform vec3 schF; varying vec2 vP; void main(){ gl_FragColor=vec4(schF,mix(.3,.68,litAt(vP))*(1.-wet*.45)); }`,
  });
}

PUDDLES[0].forEach((q, k) => U.pud.value[k].set(...q)); U.schF.value.set(TON.wiese.sch); U.spurF.value.set(TON.wiese.spur);
