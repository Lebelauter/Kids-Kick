// Spiellogik 4 gegen 4: Spieler, Ball, Torwart, KI. Ohne Grafik und DOM, daher auch als schneller Test lauffähig.
import * as THREE from 'three';
import { PITCH, WET, puddle, rutscht } from './paint';
import { Shootout } from './penalty';
import type { Goal } from './goal';
import * as KO from './koennen';
import { HALT, HOCH, LIEGT, TRITT_AB, WURF_T, fangDauer, gefangen, gehalten, geworfen, imAufstehen, imFlug, type Ort, type WurfArt } from './tormann';
import type { Spielstand } from './merken';
const { clamp, lerp, smoothstep } = THREE.MathUtils, V3 = THREE.Vector3; type V = THREE.Vector3;
export const BALL_R = .15; export const G = 9.81, rand = Math.random;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), d2 = (a: V, b: V) => Math.hypot(a.x - b.x, a.z - b.z);

export interface Level { name: string; speed: number; react: number; poke: number; slide: number; aim: number; save: number; gkReact: number; fool: number; trick: number;
  /** Taktik. linie: ab wo angegriffen wird (0 = eigenes Tor, 1 = gegnerisches); geduld: so lange (s) stellt der Verteidiger nur; kond: so lange (s) reicht die Kraft fürs Pressing vorn; gegen: Gegenpressing (s) nach Ballverlust */
  linie: number; geduld: number; kond: number; gegen: number; art: string;
  /** Spielweise: fern = schießt aus so viel Metern mehr, flanke und pass = wie gern (1 = normal) */ fern?: number; flanke?: number; pass?: number }
export const LEVELS: Level[] = [
  { name: 'Leicht', speed: .77, react: .42, poke: .22, slide: 0, aim: .3, save: .5, gkReact: .3, fool: 0.92, trick: 0, linie: 0.4, geduld: 1.5, kond: 0, gegen: 0, art: 'Wartet ab' },
  { name: 'Mittel', speed: .805, react: .355, poke: .28, slide: .06, aim: .27, save: .555, gkReact: .265, fool: 0.8, trick: 0.05, linie: 0.54, geduld: 0.8, kond: 8, gegen: 0, art: 'Lauert im Mittelfeld' },
  { name: 'Schwer', speed: .89, react: .22, poke: .52, slide: .22, aim: .18, save: .73, gkReact: .2, fool: 0.6, trick: 0.12, linie: 0.82, geduld: 0.1, kond: 45, gegen: 2.5, art: 'Presst früh' },
  // Turnierrunden
  { name: 'Wespen', speed: .77, react: .42, poke: .22, slide: 0, aim: .3, save: 0.56, gkReact: 0.27, fool: 0.92, trick: 0.01, linie: 0.4, geduld: 1.5, kond: 0, gegen: 0, art: 'Wartet ab' },
  { name: 'Piraten', speed: 0.85, react: 0.32, poke: 0.32, slide: .03, aim: 0.225, save: 0.66, gkReact: 0.24, fool: 0.87, trick: 0.03, linie: 0.44, geduld: 1.1, kond: 0, gegen: 0, art: 'Steht tief' },
  { name: 'Himbeer', speed: 0.845, react: 0.31, poke: 0.33, slide: .06, aim: 0.24, save: 0.65, gkReact: 0.235, fool: 0.82, trick: 0.06, linie: 0.55, geduld: 0.8, kond: 8, gegen: 0, art: 'Lauert im Mittelfeld' },
  { name: 'Füchse', speed: 0.838, react: 0.305, poke: 0.31, slide: .06, aim: 0.255, save: 0.65, gkReact: 0.24, fool: 0.78, trick: 0.08, linie: 0.6, geduld: 0.6, kond: 12, gegen: 1, art: 'Lauert im Mittelfeld' }, // auf glattem, engem Platz: spielt sich schwerer, als die Zahlen aussehen
  { name: 'Falter', speed: 0.856, react: .3, poke: .34, slide: .11, aim: .245, save: 0.62, gkReact: .245, fool: 0.7, trick: 0.1, linie: 0.8, geduld: 0.3, kond: 16, gegen: 1.5, art: 'Presst in Wellen' },
  { name: 'Löwen', speed: 0.894, react: 0.25, poke: 0.5, slide: .12, aim: .24, save: 0.65, gkReact: .24, fool: 0.68, trick: 0.12, linie: 1.1, geduld: 0, kond: 60, gegen: 3, art: 'Presst immer' },
  // Liga, vom schwächsten zum stärksten Team
  { name: 'Zwerge', speed: 0.83, react: 0.34, poke: 0.3, slide: .02, aim: 0.18, save: 0.62, gkReact: 0.25, fool: .9, trick: .02, linie: .45, geduld: 1.3, kond: 0, gegen: 0, art: 'Kombiniert geduldig', pass: 2.1, flanke: .5 },
  { name: 'Hof', speed: 0.8, react: 0.3, poke: .36, slide: .05, aim: 0.18, save: 0.64, gkReact: .26, fool: .84, trick: 0, linie: .36, geduld: 1.1, kond: 0, gegen: 0, art: 'Mauert hinten', pass: 1, flanke: 1 },
  { name: 'Kanal', speed: 0.825, react: .33, poke: .30, slide: .05, aim: 0.17, save: 0.56, gkReact: .275, fool: .84, trick: .03, linie: .5, geduld: .9, kond: 6, gegen: 0, art: 'Schießt aus der Ferne', fern: 5, flanke: .6 },
  { name: 'Wiesental', speed: 0.835, react: 0.3, poke: 0.36, slide: .08, aim: 0.17, save: 0.65, gkReact: .25, fool: .86, trick: .01, linie: .5, geduld: .8, kond: 6, gegen: 0, art: 'Flankt von außen', flanke: 2.3, pass: 1.1 },
  { name: 'Flitzer', speed: 0.91, react: 0.3, poke: 0.34, slide: .04, aim: 0.2, save: 0.66, gkReact: .245, fool: .82, trick: .05, linie: .42, geduld: 1, kond: 0, gegen: 0, art: 'Lauert auf Konter', pass: .8 },
  { name: 'Gang', speed: .85, react: .30, poke: .29, slide: .14, aim: .19, save: 0.62, gkReact: .24, fool: .84, trick: .06, linie: .62, geduld: .5, kond: 10, gegen: .5, art: 'Zieht sofort ab', fern: 2, pass: .7 },
  { name: 'Bahndamm', speed: 0.785, react: 0.31, poke: 0.28, slide: .10, aim: 0.3, save: 0.56, gkReact: .24, fool: .88, trick: .04, linie: 0.9, geduld: .1, kond: 40, gegen: 1.5, art: 'Presst ohne Pause' },
  { name: 'Wölfe', speed: 0.82, react: 0.3, poke: 0.31, slide: .10, aim: 0.27, save: 0.65, gkReact: 0.23, fool: .68, trick: .04, linie: .55, geduld: .6, kond: 10, gegen: 0.5, art: 'Steht kompakt', pass: 1.2 },
  { name: 'Block', speed: 0.785, react: 0.34, poke: 0.26, slide: .08, aim: 0.31, save: 0.56, gkReact: 0.25, fool: .64, trick: 0.16, linie: .8, geduld: .3, kond: 20, gegen: 0.4, art: 'Dribbelt und trickst', pass: .7, flanke: .5 },
];
const MATES: Level = { name: 'Mitspieler', speed: .96, react: .16, poke: .5, slide: .1, aim: .1, save: .88, gkReact: .15, fool: 0.55, trick: 0.05, linie: 9, geduld: 0, kond: 99, gegen: 0, art: '' }; // Mitspieler des Menschen
const DUELL: Level = { name: 'Duell', speed: .96, react: .2, poke: .4, slide: .08, aim: .15, save: .62, gkReact: .24, fool: .72, trick: 0, linie: 9, geduld: 0, kond: 99, gegen: 0, art: '' }; // zu zweit gegeneinander: beide Teams gleich stark
export type AirKind = 'head' | 'volley' | 'bike';
export interface Air { k: AirKind; t: number; dur: number; x: number; y: number; z: number; pow: number; done: boolean; hoch?: boolean }
const AFTER = { head: .34, volley: .3, bike: .72 };
/** Ausholen, Treffen, Durchschwingen: Schuss oder Pass; dir = Richtung des Balls */
export interface Tritt { t: number; pow: number; tz: number | null; done: boolean; dir: number | null; /** wahr = Hochschuss, falsch = Flachschuss, sonst nach Kraft */ hoch?: boolean; pass: { m: Player; k: 'pass' | 'thru' | 'chip' } | null }
/** So lange dauert es vom Ausholen, bis der Fuß den Ball trifft */
export const TREFF = { schuss: .15, pass: .05 };
export class Player {
  p = new V3(); prev = new V3(); v = new V3(); head = 0; dash = 0; dashCd = 0; stam = 1; free = 0; stun = 0; fall = 0;
  slide = -1; poke = -1; pokeCd = 0; dive = 0; diveT = -1; diveV = 0; diveY = 0; react = 0; slip = 1; hold = 0; hit = false;
  leadA = 0; touch = 0; had = false; ownT = 0; charge = 0; kick: Tritt | null = null;
  want = { x: 0, z: 0, sprint: false }; air: Air | null = null; airWill = false; spot = new V3(); fast = false; thinkT = rand() * .2; accX = 0; accZ = 0; call = 0; run = 0; /** rückt gerade nach: läuft etwas schneller und wird nicht müde */ nach = 0;
  /** Jubel: Treffpunkt, Blickrichtung und Tempo (setzt jubel.ts) */ fest: { x: number; z: number; head: number; v: number; /** wie stark es zum Ziel zieht */ zug: number; /** getragen oder gedreht: genau dort stehen */ fix: boolean } | null = null;
  /** Stolpern nach verlorenem Zweikampf: Restzeit und Richtung */ stolp = 0; stX = 0; stZ = 0;
  trick: Trick | null = null; trickCd = 0; fooled = 0; learn = 0; past: { foe: Player; side: number; dx: number; dz: number; t: number } | null = null;
  /** Fähigkeiten: Abstand zum Durchschnitt (−2 bis +2) und besondere Stärke (−1 = keine) */
  k = [0, 0, 0, 0, 0, 0]; stark = -1;
  /** Torwart mit Ball: Abwurf, der gerade läuft; Ort des Balls beim Fangen; Aufstehen 0..1 (−1 = steht); Blickrichtung zum Ziel */
  wurf: { k: WurfArt; t: number; m: Player | null; pow: number; los: boolean; von: Ort } | null = null; fang: Ort | null = null; auf = -1; ziel: number | null = null;
  constructor(public id: number, public team: number, public gk: boolean, public home: [number, number]) {}
  get speed() { return Math.hypot(this.v.x, this.v.z); }
}
export type Ev = { t: 'touch' | 'kick' | 'pass' | 'bounce' | 'post' | 'net' | 'goal' | 'dash' | 'save' | 'tackle' | 'slide' | 'end' | 'elfer' | 'step' | 'air' | 'trick' | 'wall' | 'splash' | 'aus' | 'ruhe' | 'wurf' | 'anstoss' | 'rangel'; still?: StillArt; air?: AirKind; trick?: TrickKind; ok?: boolean; p?: V; pow?: number; who?: Player; v?: V; mensch?: number; art?: 'schuss' | 'pass' | 'chip' };
/** Mit Ball: shoot = Flachschuss, high = Hochschuss, pass, thru = Steilpass, chip = Flanke, trick. Ohne Ball: klauen, –, pressen, grätschen, wechseln. dash = Sprint */
export type Btn = 'shoot' | 'high' | 'pass' | 'thru' | 'chip' | 'dash' | 'trick';
export type TrickKind = 'step' | 'tunnel' | 'lob';
export interface Trick { k: TrickKind; t: number; dx: number; dz: number; side: number; foe: Player | null; ok: boolean; done: boolean }
const TR = { step: { hit: .3, dur: .46 }, tunnel: { hit: .1, dur: .3 }, lob: { hit: .12, dur: .34 } };
/** Spieldauer in Sekunden: Voreinstellung und Auswahl */
export const DURATION = 120, DAUERN = [120, 300, 420, 600];
/** Ball im Aus: Einwurf, Ecke oder Abstoß */
export type StillArt = 'einwurf' | 'ecke' | 'abstoss';
/** Anstoß: alle traben auf ihre Plätze, Pfiff, dann spielt der Anstoßende den Ball; bis dahin steht das Spiel (freeze). ziel = Plätze der Kinder */
export interface Anstoss { t: number; who: Player; m: Player; zu: number; pfiff: number; warte: number; los: boolean; ziel: [number, number][] }
export interface Still { k: 'einwurf' | 'ecke'; who: Player; x: number; z: number; sx: number; sz: number; t: number; warte: number; act: number; b: 'pass' | 'thru' | 'chip'; m: Player | null }
/** So lange darf ein Mensch den Ball in den Händen halten, dann wirft der Torwart selbst ab */
export const TORWART_ZEIT = 8;
const AUS_T = .8, JUBEL_T = 7.2, WURF = .3, ANLAUF = .24;
/** Ein Mensch am Spiel: wen er steuert und was er drückt */
export class Seat {
  ctl!: Player; stick = { x: 0, z: 0 }; /** Stick weit hinausgezogen: Sprint mit Ball */ weit = false; held: Record<Btn, boolean> = { shoot: false, high: false, pass: false, thru: false, chip: false, dash: false, trick: false }; swapT = 0;
  buf: { b: 'shoot' | 'high' | 'pass' | 'thru' | 'chip' | 'trick'; pow: number; t: number } | null = null;
  constructor(public team = 0) {}
}

export class Match {
  pl: Player[] = []; ball = { p: new V3(0, BALL_R, 0), prev: new V3(), v: new V3(), curl: 0, in: 0 }; ev: Ev[] = [];
  /** Liga: nach Ablauf der Zeit bleibt es beim Unentschieden */ remis = false;
  owner: Player | null = null; target: Player | null = null; targetT = 0; last = 0; seats = [new Seat()]; modus: 0 | 1 | 2 = 0; auto = true; level = LEVELS[1];
  /** Kurzform für den ersten Menschen; modus: 0 allein, 1 gegeneinander, 2 miteinander */
  get ctl() { return this.seats[0].ctl; } set ctl(p: Player) { this.seats[0].ctl = p; } get stick() { return this.seats[0].stick; } get held() { return this.seats[0].held; }
  mode: 'play' | 'aus' | 'net' | 'banner' | 'replay' | 'end' | 'pen' = 'play'; pen: Shootout | null = null; replays = false; anstoss: Anstoss | null = null; still: Still | null = null; aus: { k: StillArt; team: number; x: number; z: number } | null = null; clock = 0; shotClock = -9; shooter: Player | null = null; shotKind: AirKind | null = null; modeT = 0; score = [0, 0]; dauer = DURATION; time = DURATION; scorer = 0; goalSide = 1; log: { team: number; who: Player | null; kind: AirKind | null; own: boolean; t: number }[] = []; freeze = 0;
  chaser: (Player | null)[] = [null, null]; stats = { pass: [0, 0], ok: [0, 0], shot: [0, 0], save: [0, 0], tackle: [0, 0], head: [0, 0], volley: [0, 0], bike: [0, 0], airGoal: [0, 0], trick: [0, 0], fooled: [0, 0] };
  /** Gerangel: beide haben den Fuß am Ball. Wer ihn bekommt, steht schon fest, es dauert nur einen Moment */ rangel: { p: Player; o: Player; t: number; dur: number; gut: boolean; v: number; stun: number } | null = null;
  private eckT = -9; private netSnd = false; private headBall = true; private teamT = 0; private marks = new Map<Player, Player>(); private n = new V3(); private passer: Player | null = null; private shotT = 9;
  constructor(public goals: Goal[]) {
    for (const t of [0, 1]) for (let i = 0; i < 4; i++) this.pl.push(new Player(this.pl.length, t, i === 0, [0, 0]));
    this.layout(); this.kickoff(0);
  }
  /** Startplätze passend zur Platzgröße; nach setPitch aufrufen */
  layout() { const H = [[-17, 0], [-10, 0], [-5, -5.5], [-4, 5.5]], kx = PITCH.x / 18, kz = PITCH.z / 11.5; for (const p of this.pl) { const [x, z] = H[p.id % 4], s = this.side(p.team); p.home = [s * x * kx, s * z * kz]; } }
  koennen(i: number, werte: readonly number[], stark: number) { const p = this.pl[i]; p.k = werte.map(v => v - 3); p.stark = stark; }
  side(t: number) { return t ? -1 : 1; }                         // Angriffsrichtung
  lv(t: number) { return this.modus === 1 && !this.auto ? DUELL : t === 1 ? this.level : MATES; }
  private pace(t: number) { return t === 1 && (this.modus !== 1 || this.auto) ? this.level.speed : 1; }
  start(level: number, modus: 0 | 1 | 2 = 0) { this.modus = modus; this.seats.length = 1; if (modus) this.seats.push(new Seat(modus === 1 ? 1 : 0)); this.level = LEVELS[level]; this.auto = false; this.score = [0, 0]; this.log = []; this.time = this.dauer; this.pen = null; for (const k of Object.values(this.stats)) k[0] = k[1] = 0; this.anpfiff(modus === 1 && rand() < .5 ? 1 : 0); }
  /** Elfmeterschießen beginnen */
  penalties(stand?: { res: number[][]; team: number } | null) { this.mode = 'pen'; this.modeT = 0; this.still = this.aus = this.anstoss = null; this.freeze = 0; for (const s of this.seats) s.buf = null; this.pen = new Shootout(this, stand); this.emit('elfer', undefined, { pow: 1 }); }
  /** Angefangenes Spiel fortsetzen: nach start() aufrufen; es geht mit Anstoß oder dem nächsten Elfmeter weiter */
  weiter(s: Spielstand) { this.score = [...s.score]; this.dauer = s.dauer ?? DURATION; this.time = s.time; this.log = s.tore.map(g => ({ ...g, who: this.pl[g.who] ?? null })) as Match['log']; for (const [k, a] of Object.entries(s.stats)) if (k in this.stats) this.stats[k as keyof Match['stats']] = [...a]; if (s.elfer || s.time <= 0) this.penalties(s.elfer); }
  /** Endstand; Elfmetertore zählen mit */
  get final() { const e = this.pen?.goals ?? [0, 0]; return [this.score[0] + e[0], this.score[1] + e[1]]; }
  demo() { this.modus = 0; this.seats.length = 1; this.pen = null; this.auto = true; this.time = 1e9; this.score = [0, 0]; this.kickoff(rand() > .5 ? 1 : 0); }
  kickoff(t: number) {
    this.still = this.aus = this.anstoss = this.rangel = null; for (const p of this.pl) {
      const s = this.side(p.team); p.p.set(p.home[0], 0, p.home[1]); if (!p.gk && p.team !== t) p.p.x = Math.min(p.p.x * s, -4) * s;
      p.v.set(0, 0, 0); p.head = s * Math.PI / 2; Object.assign(p, { stam: 1, stun: 0, fall: 0, slide: -1, poke: -1, dive: 0, diveT: -1, free: 0, kick: null, had: false, dash: 0, dashCd: 0, run: 0, charge: 0, air: null, airWill: false, trick: null, fest: null, trickCd: 0, stolp: 0, fooled: 0, learn: 0, past: null, wurf: null, fang: null, auf: -1, ziel: null }); p.spot.copy(p.p); p.prev.copy(p.p);
    }
    const c = this.pl[t * 4 + 3]; c.p.set(-this.side(t) * .55, 0, 0); c.prev.copy(c.p); const b = this.ball; b.p.set(0, BALL_R, 0); b.prev.copy(b.p); b.v.set(0, 0, 0); b.curl = b.in = 0;
    this.owner = c; this.target = null; this.last = t; this.seats.forEach((s, i) => { s.ctl = this.pl[s.team * 4 + (i && !s.team ? 2 : 3)]; s.buf = null; s.swapT = 0; }); this.mode = 'play'; this.modeT = 0; this.freeze = 1.1; this.shotT = 9;
  }
  /** Richtiger Anstoß für Team t: Ball auf dem Punkt, einer steht daneben, ein Mitspieler wartet auf den Pass, die Gegner bleiben außerhalb des Kreises */
  anpfiff(t: number) {
    this.kickoff(t); const s = this.side(t), who = this.pl[t * 4 + 3], m = this.pl[t * 4 + 2], zu = Math.sign(m.home[1]) || 1;
    const ziel = this.pl.map((p): [number, number] => p === who ? [-s * .1, -zu * .5] : p === m ? [-s * 1.3, zu * 3.4] : p.team === t || p.gk ? [p.home[0], p.home[1]] : p.id % 4 === 3 ? [s * 3.8, p.home[1] * .55] : [Math.max(4, Math.abs(p.home[0])) * s, p.home[1]]);
    this.anstoss = { t: 0, who, m, zu, pfiff: -1, warte: .55 + rand() * .5, los: false, ziel }; this.freeze = 9;
    for (const p of this.pl) { const [x, z] = ziel[p.id]; p.p.set(x - this.side(p.team) * (p.gk ? .5 : 1.5 + (p.id * 7 % 4) * .3), 0, z * (p.gk ? 1 : 1.12) - (p === who ? zu * .5 : 0)); p.p.x = clamp(p.p.x, .5 - PITCH.x, PITCH.x - .5); p.p.z = clamp(p.p.z, .6 - PITCH.z, PITCH.z - .6); p.prev.copy(p.p); p.spot.set(x, 0, z); p.call = 0; } this.emit('anstoss', this.ball.p, { pow: 0 });
  }
  private anstossStep(dt: number) {
    const A = this.anstoss!, crew = this.crew(A.who.team); A.t += dt; this.freeze = 9; this.ball.v.set(0, 0, 0); if (A.pfiff < 0) { if (A.t > 1.5) { A.pfiff = 0; this.emit('anstoss', this.ball.p, { pow: 1 }); } return; } A.pfiff += dt; if (A.los) return;
    for (const s of crew) if (s.buf && s.ctl === A.who) { const k = s.buf.b; s.buf = null; A.los = true; return this.passen(A.who, this.aim(A.who, false, s) ?? A.m, k === 'chip' || k === 'high' ? 'chip' : 'pass'); }
    if (A.pfiff > (crew.length ? 7 : A.warte)) { A.los = true; this.passen(A.who, A.m, 'pass'); }
  }
  att(t: number) { return (this.owner?.team ?? this.target?.team ?? this.last) === t; }
  get attacking() { return this.att(0); }
  seat(p: Player): Seat | undefined { return this.auto ? undefined : this.seats[0].ctl === p ? this.seats[0] : this.seats[1]?.ctl === p ? this.seats[1] : undefined; }
  human(p: Player) { return !!this.seat(p); }
  /** spielt in Team t ein Mensch mit? */
  crew(t: number) { return this.auto ? [] : this.seats.filter(s => s.team === t); }
  emit(t: Ev['t'], p?: V, o: Partial<Ev> = {}) { const s = o.who && this.seat(o.who); this.ev.push({ t, p: p?.clone(), ...o, mensch: o.who ? s ? this.seats.indexOf(s) : -1 : undefined }); }

  // ---------- Knöpfe
  press(b: Btn, s = this.seats[0]) {
    if (this.auto || this.mode !== 'play') return; const me = s.ctl; if ((this.still || this.anstoss) && (b === 'dash' || b === 'trick' || !this.att(s.team) && b !== 'chip')) return;
    if (b === 'dash') { if (me.gk) return; if (me.dashCd <= 0 && me.stam > .15 && me.stun <= 0) { me.dash = .17; const bl = me.stark === KO.T; me.dashCd = bl ? .5 : .9; me.stam -= bl ? .05 : .1; this.emit('dash', me.p); } return; }
    if (this.att(s.team)) { if (b !== 'shoot' && b !== 'high') s.buf = { b, pow: .5, t: b === 'trick' ? .35 : .55 }; }
    else if (b === 'shoot') this.doPoke(me); else if (b === 'thru') this.doSlide(me); else if (b === 'chip') this.swap(true, s);
  }
  release(b: Btn, pow: number, s = this.seats[0]) { if (!this.auto && this.mode === 'play' && (b === 'shoot' || b === 'high') && this.att(s.team)) s.buf = { b, pow, t: !this.owner && (this.ball.p.y > .5 || this.ball.v.y > 2) ? 1.6 : .55 }; }
  swap(manual = false, s = this.seats[0]) {
    const c = this.pl.filter(p => p.team === s.team && !p.gk && (!manual || p !== s.ctl) && (p === s.ctl || !this.human(p)) && p.stun <= 0).sort((a, b) => this.intercept(a).t - this.intercept(b).t)[0];
    if (c) { s.ctl = c; s.swapT = manual ? 1.1 : .5; }
  }
  doPoke(p: Player) { if (p.poke >= 0 || p.pokeCd > 0 || p.stun > 0 || p.slide >= 0) return; p.poke = 0; p.pokeCd = .55; p.hit = false; const b = this.ball.p; if (d2(p.p, b) < 2) p.head = Math.atan2(b.x - p.p.x, b.z - p.p.z); }
  doSlide(p: Player) {
    if (p.slide >= 0 || p.stun > 0 || p.gk) return; const b = this.ball, st = this.seat(p)?.stick, h = st && Math.hypot(st.x, st.z) > .3; let dx = h ? st.x : Math.sin(p.head), dz = h ? st.z : Math.cos(p.head);
    const tx = b.p.x + b.v.x * .22 - p.p.x, tz = b.p.z + b.v.z * .22 - p.p.z, l = Math.hypot(tx, tz) || 1, dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    if (l < 4 && (dx * tx + dz * tz) / l > .3) { dx = tx / l; dz = tz / l; } p.slide = 0; p.hit = false; p.head = Math.atan2(dx, dz); p.v.set(dx * 9.2, 0, dz * 9.2); this.emit('slide', p.p);
  }

  // ---------- Tricks
  /** Welcher Trick passt zur Richtung? auf den Gegner zu = Tunnel (nah) oder Lupfer, daneben = Übersteiger */
  trickFor(p: Player, dx: number, dz: number): { k: TrickKind; foe: Player | null; side: number } {
    let foe: Player | null = null, m = 3.3, ang = 0; for (const o of this.pl) if (o.team !== p.team && o.stun <= 0) { const x = o.p.x - p.p.x, z = o.p.z - p.p.z, d = Math.hypot(x, z), a = Math.atan2(dx * z - dz * x, dx * x + dz * z); if (Math.abs(a) < 1.5 && d + Math.abs(a) * .5 < m) { m = d + Math.abs(a) * .5; foe = o; ang = a; } }
    if (!foe) return { k: 'step', foe, side: 1 }; const d = d2(foe.p, p.p), side = ang > 0 ? -1 : 1, on = Math.abs(ang) < clamp(.75 / d, .3, .55);
    return { k: foe.gk ? on ? 'lob' : 'step' : foe.slide >= 0 && Math.abs(ang) < .9 ? 'lob' : on ? d < 1.75 ? 'tunnel' : 'lob' : 'step', foe, side };
  }
  doTrick(p: Player, dx: number, dz: number) {
    if (p.trick || p.trickCd > 0 || p.stun > 0 || p.kick || p.gk || this.owner !== p) return false; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const c = this.trickFor(p, dx, dz), f = c.foe;
    if (f && c.k !== 'step') { const x = f.p.x + f.v.x * .12 - p.p.x, z = f.p.z + f.v.z * .12 - p.p.z, q = Math.hypot(x, z) || 1; dx = x / q; dz = z / q; }
    const ok = !!f && rand() < this.lv(f.team).fool - f.learn * (p.stark === KO.D ? .08 : .22) + p.k[KO.D] * .07 + (p.stark === KO.D ? .15 : 0) - f.k[KO.A] * .03 + (this.human(p) ? .06 : 0) + (f.slide >= 0 ? .4 : 0); if (f) f.learn = Math.min(3, f.learn + 1); // wer oft veräppelt wird, passt auf
    p.trick = { k: c.k, t: 0, dx, dz, side: c.side, foe: f, ok, done: false }; p.trickCd = 1; p.stam = Math.max(0, p.stam - .06); this.stats.trick[p.team]++; this.emit('trick', p.p, { who: p, trick: c.k, ok }); return true;
  }
  private trickStep(p: Player, dt: number) {
    const k = p.trick!, b = this.ball, f = k.foe, T = TR[k.k]; if (p.stun > 0 || this.owner !== p && !k.done) { p.trick = null; return; } k.t += dt;
    if (!k.done && k.t >= T.hit) { k.done = true; const nx = -k.dz * k.side, nz = k.dx * k.side; // nach links/rechts vorbei
      const foolF = (stun: number) => { if (f && k.ok && !f.gk) { f.stun = Math.max(f.stun, stun); f.fooled = stun + .15; f.poke = -1; f.free = Math.max(f.free, stun); this.stats.fooled[p.team]++; } };
      if (k.k === 'step') { p.dash = .2; if (f && d2(f.p, p.p) < 2.8) { foolF(.5); if (k.ok) { f.v.x = -nx * 2.4; f.v.z = -nz * 2.4; } } }
      else if (k.k === 'tunnel' && !k.ok && f) { p.trick = null; this.win(f, p, 1.6, .2); return; }
      else { const d = f ? d2(f.p, b.p) : 1.5, gk = !!f?.gk; this.owner = null; this.last = p.team; b.curl = 0; p.dash = .22;
        if (k.k === 'tunnel') { const v = 5.6 + p.speed * .3; b.v.set(k.dx * v, 0, k.dz * v); p.free = .3; foolF(.6); }
        else { const vy = Math.sqrt(2 * G * (gk ? 2 : 1.75)), air = 2 * vy / G, D = gk ? d + 3.4 : clamp(d + 1.6, 2.2, 4.6); b.v.set(k.dx * D / air, vy, k.dz * D / air); p.free = .4; foolF(.55); if (gk) { this.stats.shot[p.team]++; this.shotClock = this.clock; this.shooter = p; this.shotKind = null; } }
        this.target = p; this.targetT = 1.7; this.passer = null; if (f) { const s = (p.p.x - f.p.x) * nx + (p.p.z - f.p.z) * nz; p.past = { foe: f, side: Math.abs(s) > .15 ? Math.sign(s) * k.side : k.side, dx: k.dx, dz: k.dz, t: .75 }; } }
    }
    if (k.t >= T.dur) p.trick = null;
  }

  // ---------- Vorhersage
  ballAt(t: number, o: V) { const b = this.ball, v = Math.hypot(b.v.x, b.v.z), air = b.p.y > .5 || b.v.y > 1.5, a = air ? .6 : rutscht() ? 1.55 : 2.3, T = Math.min(t, v / a), s = v > .1 ? (v * T - a * T * T / 2) / v : 0; const f = (v: number, w: number) => PITCH.yard && Math.abs(v) > w ? Math.sign(v) * Math.max(-w, w - (Math.abs(v) - w) * .7) : clamp(v, -w, w); o.set(f(b.p.x + b.v.x * s, PITCH.wx + .4), 0, f(b.p.z + b.v.z * s, PITCH.wz + .1)); return o; }
  private tmp = new V3(); private tmp2 = new V3(); private splashT = 0;
  intercept(p: Player) {
    const sp = 6.6 * this.pace(p.team) * (1 + p.k[KO.T] * .03), y0 = this.ball.p.y, vy = this.ball.v.y;
    for (let t = 0; t < 2.6; t += .08) { const y = y0 + vy * t - G / 2 * t * t; if (y > 1.1) continue; this.ballAt(t, this.tmp); if (d2(p.p, this.tmp) - .5 < sp * t) return { x: this.tmp.x, z: this.tmp.z, t }; }
    this.ballAt(2.6, this.tmp); return { x: this.tmp.x, z: this.tmp.z, t: 2.6 + d2(p.p, this.tmp) / sp };
  }
  open(p: V, team: number) { let m = 9; for (const o of this.pl) if (o.team !== team && !o.gk) m = Math.min(m, d2(o.p, p)); return m; }
  /** 0 = zugestellt, 1 = freie Passbahn */
  lane(a: V, b: V, team: number) {
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1; let m = 1;
    for (const o of this.pl) if (o.team !== team) { const u = ((o.p.x - a.x) * dx + (o.p.z - a.z) * dz) / (L * L); if (u < .02 || u > 1.08) continue; m = Math.min(m, Math.hypot(o.p.x - a.x - dx * u, o.p.z - a.z - dz * u) / (.55 + u * L * .13)); }
    return clamp((m - .4) / .6, 0, 1);
  }

  // ---------- Pässe und Schüsse
  pick(p: Player, dx: number, dz: number, thru = false) {
    let best: Player | null = null, bs = -9; for (const m of this.pl) {
      if (m.team !== p.team || m === p || m.stun > .3) continue; const x = m.p.x - p.p.x, z = m.p.z - p.p.z, d = Math.hypot(x, z), c = (x * dx + z * dz) / (d || 1);
      const S = this.side(p.team), vor = thru ? this.tmp.set(Math.min(PITCH.x - 1.5, m.p.x * S + 4) * S, 0, m.p.z * .9) : m.p; // steil: wer hat vor sich freie Bahn?
      const s = c * 2.4 - d * .035 + this.lane(p.p, vor, p.team) * (thru ? .8 : .35) + (thru ? clamp(x * S, -4, 6) * .1 + Math.min(this.open(vor, p.team), 4) * .15 : 0) - (m.gk ? .9 : 0) - (d < 2 ? .6 : 0); if (s > bs) { bs = s; best = m; }
    } return best;
  }
  /** Meter Pfütze auf dem Weg */
  private soak(a: V, b: V) { if (!WET.on) return 0; let n = 0; for (let i = .05; i < 1; i += .1) if (puddle(lerp(a.x, b.x, i), lerp(a.z, b.z, i)) > 0) n++; return n * .1 * d2(a, b); }
  pass(p: Player, m: Player, kind: 'pass' | 'thru' | 'chip') {
    const b = this.ball, s = this.side(p.team), at = new V3(); let t = .5, v0 = 10;
    for (let i = 0; i < 3; i++) {
      const lead = kind === 'pass' ? t * .85 : t * .5; at.set(m.p.x + m.v.x * lead, 0, m.p.z + m.v.z * lead);
      if (kind === 'thru') { const room = Math.max(0, PITCH.x - 2.8 - at.x * s); at.x += s * Math.min(room, 4.6); at.z *= .88; }
      at.x = clamp(at.x, .7 - PITCH.x, PITCH.x - .7); at.z = clamp(at.z, .5 - PITCH.z, PITCH.z - .5); const d = Math.max(.5, d2(at, b.p)); if (kind === 'chip') t = .88 + d * .046; else { v0 = clamp(Math.sqrt((kind === 'thru' ? 16 : 40) + (rutscht() ? 3.5 : 5) * d + this.soak(b.p, at) * 7), rutscht() ? 6.8 : 7.5, 17) * (kind === 'thru' ? 1.15 : 1.25) * (1 + p.k[KO.P] * .05 + (p.stark === KO.P ? .06 : 0)); t = d / (v0 * .85); }
    }
    const genau = p.stark === KO.P, err = (rand() - .5) * (genau ? 0 : this.human(p) ? .03 + Math.max(0, -p.k[KO.P]) * .075 : this.lv(p.team).aim * .7 * (1 - p.k[KO.P] * .22) + Math.max(0, -p.k[KO.P]) * .05), a = Math.atan2(at.z - b.p.z, at.x - b.p.x) + err, d = d2(at, b.p);
    this.headBall = rand() < .45; if (kind === 'chip') { v0 = d / t * 1.04; b.v.set(Math.cos(a) * v0, G * t / 2 - b.p.y / t, Math.sin(a) * v0); } else b.v.set(Math.cos(a) * v0, .4, Math.sin(a) * v0);
    b.curl = 0; if (!p.kick?.pass) p.head = Math.atan2(b.v.x, b.v.z); else p.kick.dir = Math.atan2(b.v.x, b.v.z); this.owner = null; p.free = .4; p.hold = 0; this.last = p.team; this.target = m; this.targetT = 2.6; this.passer = p; m.run = kind === 'thru' ? 1.2 : 0; m.spot.copy(at);
    this.stats.pass[p.team]++; this.emit('pass', b.p, { who: p, pow: v0 / 17, v: b.v.clone() }); this.follow(p, m);
  }
  /** Nach einem Pass steuert man den Empfänger, außer ihn hat schon der andere Mensch */
  private follow(p: Player, m: Player) {
    if (m.gk || this.human(m)) return; const c = this.crew(p.team), s = this.seat(p) ?? c.sort((a, b) => d2(a.ctl.p, m.p) - d2(b.ctl.p, m.p))[0]; if (s) { s.ctl = m; s.swapT = .8; }
  }
  shoot(p: Player, pow: number, tz: number | null = null, hoch?: boolean) { p.kick = { t: 0, pow, tz, hoch, done: false, dir: null, pass: null }; this.emit('kick', undefined, { who: p, pow, art: 'schuss' }); }
  /** Pass mit kurzem Ausholen; der Torwart wirft: flach kurz, sonst weit */
  passen(p: Player, m: Player, k: 'pass' | 'thru' | 'chip') {
    if (p.gk) return this.werfen(p, k === 'chip' ? 'weit' : 'kurz', m);
    p.kick = { t: 0, pow: .2, tz: null, done: false, dir: Math.atan2(m.p.x + m.v.x * .3 - this.ball.p.x, m.p.z + m.v.z * .3 - this.ball.p.z), pass: { m, k } }; this.emit('kick', undefined, { who: p, pow: 0, art: k === 'chip' ? 'chip' : 'pass' });
  }
  // ---------- Torwart mit Ball
  private mass(p: Player) { return KO.groesse(p.k.map(v => v + 3), p.stark); }
  private zuWelt(p: Player, o: Ort, v: V) { const g = this.mass(p), s = Math.sin(p.head), c = Math.cos(p.head); return v.set(p.p.x + (o.x * c + o.z * s) * g, Math.max(BALL_R, o.y * g), p.p.z + (-o.x * s + o.z * c) * g); }
  private zumKoerper(p: Player, v: V): Ort { const g = this.mass(p), s = Math.sin(p.head), c = Math.cos(p.head), x = v.x - p.p.x, z = v.z - p.p.z; return { x: (x * c - z * s) / g, y: v.y / g, z: (x * s + z * c) / g }; }
  /** Hat er den Ball sicher und steht? */
  bereit(p: Player) { return this.owner === p && p.gk && !p.wurf && p.diveT < 0 && p.auf < 0 && p.ownT > (p.fang ? fangDauer(p.fang) : .2); }
  werfen(p: Player, k: WurfArt, m: Player | null, pow = .5) { if (p.wurf || this.owner !== p) return; p.wurf = { k, t: 0, m, pow, los: false, von: this.zumKoerper(p, this.ball.p) }; if (m) p.ziel = Math.atan2(m.p.x - p.p.x, m.p.z - p.p.z); }
  /** Wen meint der Mensch? Mit Stick in Blickrichtung; ohne: kurz zum Nächsten, der frei ist, weit nach vorn */
  empfaenger(p: Player, weit: boolean) {
    let best: Player | null = null, bs = -99; for (const m of this.pl) { if (m.team !== p.team || m === p || m.stun > .3) continue; const x = m.p.x - p.p.x, z = m.p.z - p.p.z, d = Math.hypot(x, z) || 1, frei = this.lane(p.p, m.p, p.team), v = (p.ziel === null ? 0 : (x * Math.sin(p.ziel) + z * Math.cos(p.ziel)) / d * 3.4) + (weit ? Math.min(d, 17) * .11 - Math.max(0, d - 17) * .1 + Math.min(4, this.open(m.p, p.team)) * .2 : -d * .11 + frei * .8); if (v > bs) { bs = v; best = m; } } return best;
  }
  /** Wo landet ein Abstoß? Richtung aus dem Blick, Weite aus der Kraft, ein Mitspieler in der Nähe zieht ihn an */
  landung(p: Player, pow: number) {
    const s = this.side(p.team), a = p.ziel ?? s * Math.PI / 2, d = lerp(11, PITCH.x * 2 - 7, clamp(pow, 0, 1)), L = new V3(p.p.x + Math.sin(a) * d, 0, p.p.z + Math.cos(a) * d); L.x = clamp(L.x, 3 - PITCH.x, PITCH.x - 3.5); L.z = clamp(L.z, 1.8 - PITCH.z, PITCH.z - 1.8);
    let m: Player | null = null, bd = 99; for (const q of this.pl) if (q.team === p.team && !q.gk) { const e = d2(q.p, L); if (e < bd) { bd = e; m = q; } } if (m && bd < 7) L.lerp(this.tmp2.set(clamp(m.p.x + s * 1.2, 2 - PITCH.x, PITCH.x - 2), 0, clamp(m.p.z, 1.2 - PITCH.z, PITCH.z - 1.2)), .75); return { L, m };
  }
  private abstoss(p: Player, pow: number) {
    const b = this.ball, { L, m } = this.landung(p, pow), a = Math.atan2(L.z - b.p.z, L.x - b.p.x) + (rand() - .5) * .05, d = d2(L, b.p), t = .72 + d * .046, v = d / t * (1.03 + d * .004); b.v.set(Math.cos(a) * v, G * t / 2 - b.p.y / t, Math.sin(a) * v); b.curl = 0; this.owner = null; p.free = .5; p.hold = 0; this.last = p.team; this.passer = p; this.headBall = rand() < .55; this.stats.pass[p.team]++;
    if (m) { this.target = m; this.targetT = t + .8; m.run = 0; m.spot.copy(L); } this.emit('pass', b.p, { who: p, pow: 1.1 + pow * .6, v: b.v.clone() }); if (m) this.follow(p, m);
  }
  private wurfSchritt(p: Player, dt: number, live: boolean) {
    const w = p.wurf!, T = WURF_T[w.k], alt = w.t; w.t += dt; if (!w.los && (!live || this.owner !== p)) { p.wurf = null; return; }
    if (w.m && !w.los) p.ziel = Math.atan2(w.m.p.x + w.m.v.x * .5 - p.p.x, w.m.p.z + w.m.v.z * .5 - p.p.z); if (w.k === 'abstoss' && alt < T.los - TRITT_AB && w.t >= T.los - TRITT_AB) this.emit('kick', undefined, { who: p, pow: .5 + w.pow * .5, art: 'schuss' });
    if (!w.los && w.t >= T.los) { w.los = true; if (w.k === 'abstoss') this.abstoss(p, w.pow); else this.pass(p, w.m!, w.k === 'weit' ? 'chip' : 'pass'); } if (w.t > T.ende) { p.wurf = null; p.ziel = null; }
  }
  /** Der Mensch führt den Torwart: er geht im Strafraum umher und schaut dorthin, wohin der Stick zeigt */
  private torwart(p: Player, dt: number) {
    const s = this.side(p.team), st = this.seat(p)!.stick, w = p.want, l = Math.hypot(st.x, st.z), gx = -s * PITCH.x, vor = (p.p.x - gx) * s; p.hold += dt; w.x = w.z = 0; w.sprint = false; if (p.wurf) { if (p.wurf.k === 'abstoss' && p.wurf.t < .3) { w.x = Math.sin(p.head) * .55; w.z = Math.cos(p.head) * .55; } return; } if (p.auf >= 0 || p.diveT >= 0) return;
    if (l > .25 && st.x * s > -.35 * l) p.ziel = Math.atan2(st.x, st.z); if (!this.bereit(p)) return;
    if (l > .25) { w.x = st.x * .8; w.z = st.z * .8; if (vor > 4.6 && w.x * s > 0 || vor < 1 && w.x * s < 0) w.x = 0; if (Math.abs(p.p.z) > 4.6 && w.z * p.p.z > 0) w.z = 0; } else if (vor < 1.3) w.x = s * .6;
    if (p.hold > TORWART_ZEIT) this.withBall(p);
  }
  private strike(p: Player, pow: number, tz: number | null, air: AirKind | null = null, hoch?: boolean) {
    const b = this.ball, side = this.side(p.team), hum = this.human(p), st = this.seat(p)?.stick ?? { x: 0, z: 0 }, has = Math.hypot(st.x, st.z) > .2; let dx = has ? st.x : air ? side * PITCH.x - b.p.x : Math.sin(p.head), dz = has ? st.z : air ? -b.p.z : Math.cos(p.head); const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const gx = side * PITCH.x - b.p.x, tgt = tz ?? clamp(b.p.z + dz / Math.max(.25, Math.abs(dx)) * Math.abs(gx) * .8, -PITCH.goalW * .82, PITCH.goalW * .82), az = tgt - b.p.z, al = Math.hypot(gx, az), dot = (dx * gx + dz * az) / al;
    const help = tz !== null ? 1 : air && al < 20 ? .92 : al < 24 ? smoothstep(dot, .3, .8) * .94 : .25 * smoothstep(dot, .8, 1); dx = lerp(dx, gx / al, help); dz = lerp(dz, az / al, help);
    const w = air === 'head' ? KO.K : KO.S, a = Math.atan2(dz, dx) + (rand() - .5) * (hum ? lerp(.02, .11, pow * pow) * (hoch === false && !air ? 1 + smoothstep(pow, .8, 1) * 2.2 : 1) : this.lv(p.team).aim * 1.3) * (air ? this.clock - this.eckT < 2.6 ? 2.4 : 1.25 : 1) * (1 - p.k[w] * .2), s = (air === 'head' ? lerp(15, 20, pow) : air ? lerp(18, 25, pow) : lerp(14, 26, pow)) * (hoch === undefined || air ? 1 : hoch ? 1.03 : 1.13) * (1 + p.k[w] * (air === 'head' ? .07 : .04) + (p.stark === w ? .1 : 0)), t = al / s, aimY = air ? hoch === undefined ? .35 + rand() * 1.2 : hoch ? .85 + rand() * 1.35 : .2 + rand() * .7 : hoch !== undefined ? hoch ? pow < .82 ? lerp(1.3, 1.72, pow / .82) : lerp(1.75, 3, (pow - .82) / .18) : lerp(.14, .5, pow) : pow < .82 ? lerp(.35, 1.65, pow / .82) : lerp(1.65, 3, (pow - .82) / .18);
    b.v.set(Math.cos(a) * s, clamp((aimY - b.p.y) / t + 4.9 * t + s * t * .035, air ? -7 : .6, 11), Math.sin(a) * s); b.curl = has ? clamp((st.z * Math.cos(a) - st.x * Math.sin(a)) * 1.2, -1, 1) * pow : 0;
    this.owner = null; this.target = null; p.free = .4; this.last = p.team; this.stats.shot[p.team]++; this.shotT = 0; this.shotClock = this.clock; this.shooter = p; this.shotKind = air; for (const g of this.pl) if (g.gk && g.team !== p.team) { g.react = air ? -.07 : hoch === false ? -.05 : 0; g.slip = rand() < this.lv(g.team).save + g.k[KO.A] * .03 + g.k[KO.K] * .012 + (g.stark === KO.A ? .04 : 0) - (air ? this.clock - this.eckT < 2.6 ? -.2 : .12 : 0) ? 1 : .35; }
    this.emit('pass', b.p, { pow: 1 + pow, v: b.v.clone() });
  }

  // ---------- Luftaktionen: Kopfball, Volley, Fallrückzieher
  private wantsAir(p: Player) { return p.stun <= 0 && !p.gk && ((s => s ? this.att(p.team) && (s.buf?.b === 'shoot' || s.buf?.b === 'high' || s.held.shoot || s.held.high) : p.airWill)(this.seat(p))); }
  private airChance(p: Player): Air | null {
    const b = this.ball, s = this.side(p.team); let best: Air | null = null, bv = -1; const gx = s * PITCH.x - p.p.x, gl = Math.hypot(gx, p.p.z) || 1, toGoal = (Math.sin(p.head) * gx - Math.cos(p.head) * p.p.z) / gl; if (gl > 19) return null;
    const hoch = p.k[KO.K] * .12 + (p.stark === KO.K ? .2 : 0);
    for (let t = .14; t < .5; t += .03) {
      const y = b.p.y + b.v.y * t - G / 2 * t * t; if (y < .38) break; if (y > 2.15 + hoch) continue; const x = b.p.x + b.v.x * t * .985, z = b.p.z + b.v.z * t * .985, d = Math.hypot(x - p.p.x, z - p.p.z); if (d > .35 + t * 6.2 + (y > 1.4 ? hoch : 0)) continue;
      const k: AirKind | null = t > .24 && y > 1.05 && y < 1.95 && toGoal < -.35 && gl < 13 ? 'bike' : y > 1.4 && t > .16 && this.headBall ? 'head' : y < 1.35 ? 'volley' : null; if (!k) continue;
      const v = (k === 'bike' ? 2 : k === 'volley' ? 1.1 - Math.abs(y - .8) : gl < 8.5 ? 1.35 : .8) - d * .12; if (v > bv) { bv = v; best = { k, t: 0, dur: t, x, y, z, pow: .5, done: false }; }
    } return best;
  }
  private airStep(p: Player, dt: number) {
    const a = p.air!, b = this.ball, s = this.side(p.team); a.t += dt; const gx = s * PITCH.x - a.x, gl = Math.hypot(gx, a.z) || 1, off = a.k === 'volley' ? .45 : a.k === 'head' ? .14 : -.05;
    const face = Math.atan2(gx, -a.z) + (a.k === 'bike' ? Math.PI : 0); p.head += wrap(face - p.head) * Math.min(1, dt * 22);
    if (!a.done) { const left = Math.max(a.dur - a.t, .02), tx = (a.x - gx / gl * off - p.p.x) / left, tz = (a.z + a.z / gl * off - p.p.z) / left, l = Math.hypot(tx, tz), k = Math.min(1, 9 / (l || 1)); p.v.x = lerp(p.v.x, tx * k, Math.min(1, dt * 30)); p.v.z = lerp(p.v.z, tz * k, Math.min(1, dt * 30)); } else p.v.multiplyScalar(Math.exp(-dt * (a.k === 'bike' ? 4 : 5)));
    if (!a.done && a.t >= a.dur) { a.done = true; if (this.mode === 'play' && !this.owner && d2(p.p, b.p) < 1.15 && Math.abs(b.p.y - a.y) < .7) { this.stats[a.k][p.team]++; this.emit('air', b.p, { who: p, air: a.k }); this.strike(p, a.pow, Math.abs(this.seat(p)?.stick.z ?? 0) > .3 ? null : (this.pl[(1 - p.team) * 4].p.z > 0 ? -1 : 1) * (1.1 + rand() * .55), a.k, a.hoch); } }
    if (a.t > a.dur + AFTER[a.k]) { p.air = null; if (a.k === 'bike') p.stun = .22; }
  }

  // ---------- KI
  /** Taktik je Team: greift es gerade an, seit wann, wie viel Kraft bleibt, wann ging der Ball verloren */
  private tak = [0, 1].map(() => ({ an: true, seit: 0, kraft: 1, matt: false, verlor: -9, gewann: -9, hatte: false }));
  /** Bis wohin (0–1 von der eigenen Torlinie) das Team den Ballführenden angreift; müde Teams lassen sich zurückfallen */
  linie(t: number) {
    const L = this.lv(t), k = this.tak[t]; if (L.linie > 2) return 9; if (this.clock - k.verlor < L.gegen && !k.matt) return 9;
    const eilig = L.kond > 0 && this.time < 35 && this.score[t] < this.score[1 - t] ? .15 : 0; return (k.matt ? Math.min(L.linie, .5) : L.linie) + eilig;
  }
  private taktik(dt: number) {
    const b = this.ball; for (const t of [0, 1]) {
      const k = this.tak[t], L = this.lv(t), s = this.side(t), u = (b.p.x * s + PITCH.x) / (2 * PITCH.x), poss = this.owner?.team ?? this.target?.team ?? this.last, c = this.chaser[t];
      if (poss !== t && k.hatte && u > .5) k.verlor = this.clock; if (poss === t && !k.hatte && L.linie < .7) k.gewann = this.clock; k.hatte = poss === t; const l = this.linie(t), nah = !!c && u < l + .08 && d2(c.p, b.p) < 1.8, an = poss === t || u < l + (k.an ? .07 : 0) || nah;
      k.seit = an && poss !== t ? k.seit + dt : 0; k.an = an; if (L.linie > 2) continue;
      k.kraft = clamp(k.kraft + (an && poss !== t && u > .5 ? -dt / Math.max(L.kond, 4) : dt / 14), 0, 1); if (k.kraft <= 0) k.matt = true; else if (k.kraft > .75) k.matt = false;
    }
  }
  /** Tief stehende Teams kontern: nach Ballgewinn einige Sekunden schnell nach vorn */
  private konter(t: number) { return this.clock - this.tak[t].gewann < 4.5; }
  /** Im Block bleiben: nicht weiter vor als die Linie */
  private halten(t: number, x: number, ab: number) { const s = this.side(t); return s * Math.min(x * s, (Math.min(this.linie(t), 1) * 2 - 1) * PITCH.x - ab); }
  private teamPlan() {
    const b = this.ball; for (const t of [0, 1]) {
      let best: Player | null = null, bt = 99; for (const p of this.pl) if (p.team === t && p.stun <= .2) { if (p.gk && Math.abs(b.p.x + this.side(t) * PITCH.x) > 5.5) continue; const k = this.intercept(p).t + (p.gk ? .15 : 0) - (p === this.chaser[t] ? .12 : 0); if (k < bt) { bt = k; best = p; } } this.chaser[t] = best;
    }
    this.marks.clear(); const poss = this.owner?.team ?? this.target?.team ?? this.last, t = 1 - poss, gx = -this.side(t) * PITCH.x, carrier = this.owner ?? this.target;
    const men = this.pl.filter(p => p.team === poss && !p.gk && p !== carrier).sort((a, c) => Math.abs(a.p.x - gx) - Math.abs(c.p.x - gx)), def = this.pl.filter(p => p.team === t && !p.gk && p !== this.chaser[t] && !this.human(p));
    for (const m of men) { let k = -1, bd = 99; def.forEach((q, i) => { const d = d2(q.p, m.p); if (d < bd) { bd = d; k = i; } }); if (k >= 0) this.marks.set(def.splice(k, 1)[0], m); }
  }
  private go(p: Player, x: number, z: number, fast: boolean) { p.spot.set(x, 0, z); p.fast = fast; }
  private think(p: Player) {
    const b = this.ball, t = p.team, s = this.side(t), L = this.lv(t), poss = this.owner?.team ?? this.target?.team ?? this.last, own = new V3(-s * PITCH.x, 0, 0); p.thinkT = L.react * (.7 + rand() * .6);
    if (this.owner === p) return this.withBall(p);
    p.airWill = !this.owner && poss === t && (this.target === p || this.chaser[t] === p) && b.p.y > .6 && Math.hypot(s * PITCH.x - p.p.x, p.p.z) < 12 && (p.airWill || rand() < .55);
    const block = poss !== t && !this.tak[t].an; if (this.target === p || (!this.owner && this.chaser[t] === p && !(block && this.target))) { const i = this.intercept(p); p.thinkT = Math.min(p.thinkT, .09); return this.go(p, i.x, i.z, p.run > 0 || i.t > .35 || poss !== t); }
    if (poss === t) { // Freilaufen: beste von mehreren Stellen
      if (p.run > 0) return; const c = this.tmp2.copy(this.owner?.p ?? b.p), i = p.id % 4; if (this.crew(t).length && this.owner && !this.owner.gk) c.x = clamp(c.x + clamp(this.owner.v.x * .45, -3, 3), 3 - PITCH.x, PITCH.x - 3); // dorthin, wo der Ballführende gleich ist
      let bs = -99, bx = 0, bz = 0; const mit = this.crew(t).length > 0, hinten = mit && (c.x - p.p.x) * s > -1.5 && !this.owner?.gk, base = (mit ? [0, -.5, 3.6, 2.8] : [0, -3.5, 5, 3])[i] + (hinten ? 1.5 : 0) + (this.konter(t) ? i === 1 ? 1 : 3 : -clamp((.8 - this.lv(t).linie) * 6, 0, 2.2)) + (this.owner?.gk ? 5.5 : 0), lane = i === 1 ? 0 : i === 2 ? -1 : 1;
      for (let k = 0; k < 12; k++) {
        const x = k ? clamp(c.x + s * (base + (rand() - .4) * 7), 2.5 - PITCH.x, PITCH.x - 2.5) : p.spot.x, z = k ? clamp((lane * s * (rand() * 6.5 + 2.2) + (i === 1 ? (rand() - .5) * 9 : 0)) * PITCH.z / 11.5, 1.5 - PITCH.z, PITCH.z - 1.5) : p.spot.z; this.tmp.set(x, 0, z); const q = this.tmp;
        let v = Math.min(this.open(q, t), 4.5) * .5 + this.lane(this.owner?.p ?? b.p, q, t) * (mit ? 4 : 2.4) + x * s * .07 - Math.abs(Math.hypot(x - c.x, z - c.z) - (PITCH.yard ? 5 : 7)) * .24 - d2(p.p, q) * (mit ? .04 : .1) + (k ? 0 : .35) - (mit && !this.owner?.gk ? Math.max(0, (c.x - q.x) * s + (i === 1 ? -1.5 : -3)) * .45 : 0);
        for (const m of this.pl) if (m.team === t && m !== p && d2(m.spot, q) < 4.5) v -= 1.3; if (x * s > PITCH.x / 2) v += (1 - Math.abs(z) / 10) * .8; if (v > bs) { bs = v; bx = x; bz = z; }
      }
      p.call = this.crew(t).length && this.owner && this.open(p.p, t) > 2.6 && this.lane(c, p.p, t) > .75 ? .7 : 0; return this.go(p, bx, bz, d2(p.p, this.tmp.set(bx, 0, bz)) > (hinten ? .8 : this.konter(t) ? 1.2 : 3)), void (p.nach = hinten ? .3 : 0);
    }
    // Verteidigen
    if (this.owner?.gk && this.chaser[t] === p) return this.go(p, b.p.x - s * 7, b.p.z * .5, false); // Abwurf: Abstand halten
    const c = this.owner, danger = d2(b.p, own), mine = this.chaser[t] === p, crew = this.crew(t), alone = crew.length > 0, hilf = crew.find(q => q.held.pass);
    const press = mine && (!alone || !!hilf || crew.every(q => d2(q.ctl.p, b.p) > 4) && danger < 10) || (!!hilf && !!this.chaser[t] && this.human(this.chaser[t]!) && this.nearest(t, b.p) === p);
    if (mine && block && !alone) { const x = this.halten(t, b.p.x - s * 3.6, .8), z = b.p.z * .6; return this.go(p, x, z, d2(p.p, this.tmp.set(x, 0, z)) > 4.5); } // im Block: Weg zum Tor zustellen und warten
    if (press && c) {
      const g = this.lv(t).geduld; if (g && !c.gk && danger > 7 && Math.min(this.tak[t].seit, c.ownT) < g) { const gx = own.x - b.p.x, gz = own.z - b.p.z, gl = Math.hypot(gx, gz) || 1; p.thinkT = Math.min(p.thinkT, .15); return this.go(p, b.p.x + gx / gl * 2.3, b.p.z + gz / gl * 2.3, d2(p.p, b.p) > 5); } // erst stellen, dann angreifen
      const o0 = c.ownT > .45, db = d2(p.p, b.p), gx = own.x - b.p.x, gz = own.z - b.p.z, gl = Math.hypot(gx, gz) || 1; p.thinkT = Math.min(p.thinkT, .12);
      if (!c.gk && db < 1.5 && o0 && rand() < .04 + L.poke * .2) this.doPoke(p); else if (!c.gk && db > 1.4 && db < 2.4 && c.speed > 5 && rand() < L.slide * .12) this.doSlide(p);
      const k = db > 2.2 ? 1.1 : .25; return this.go(p, b.p.x + b.v.x * .28 + gx / gl * k, b.p.z + b.v.z * .28 + gz / gl * k, db > 2.4 || c.speed > 5.4);
    }
    const m = this.marks.get(p); if (m) { const gx = own.x - m.p.x, gz = own.z * .5 - m.p.z, gl = Math.hypot(gx, gz) || 1, bx = b.p.x - m.p.x, bz = b.p.z - m.p.z, bl = Math.hypot(bx, bz) || 1; const mx = m.p.x + m.v.x * .25 + gx / gl * 1.5 + bx / bl * 1.1; return this.go(p, block ? this.halten(t, mx, 1.6) : mx, m.p.z + m.v.z * .25 + gz / gl * 1.5 + bz / bl * 1.1, d2(p.p, m.p) > 3.4); }
    const k = Math.min(.5, 3.8 / Math.max(danger, 1)); const kx = lerp(b.p.x, own.x, k); this.go(p, block ? this.halten(t, kx, 1.6) : kx, lerp(b.p.z, 0, k), d2(p.p, b.p) > 6);
  }
  private nearest(t: number, q: V) { let r: Player | null = null, m = 99; for (const p of this.pl) if (p.team === t && !p.gk && !this.human(p) && d2(p.p, q) < m) { m = d2(p.p, q); r = p; } return r; }
  private withBall(p: Player) {
    const t = p.team, s = this.side(t), L = this.lv(t), dg = Math.hypot(s * PITCH.x - p.p.x, p.p.z), pr = this.open(p.p, t); p.thinkT = Math.min(p.thinkT, .16);
    if (p.kick) return; const mates = this.pl.filter(m => m.team === t && m !== p && !m.gk && m.stun <= 0);
    if (p.gk) { if (p.hold < 1.1 || !mates.length) return; let b = mates[0], bs = -9; for (const m of mates) { const v = this.open(m.p, t) * .5 + this.lane(p.p, m.p, t) * 3 - d2(m.p, p.p) * .05; if (v > bs) { bs = v; b = m; } } return this.passen(p, b, this.lane(p.p, b.p, t) > .6 ? 'pass' : 'chip'); }
    const goal = this.pl[(1 - t) * 4], front = (s * PITCH.x - p.p.x) * s > .8 && Math.abs(p.p.z) / Math.max(1, (s * PITCH.x - p.p.x) * s) < 1.5;
    if (p.ownT > .22 && front && dg < 12.5 + (L.fern ?? 0)) { const tz = (goal.p.z > p.p.z * .25 ? -1 : 1) * 1.55, g = new V3(s * PITCH.x, 0, tz); let blk = 1; for (const o of this.pl) if (o.team !== t && !o.gk) { const u = clamp(((o.p.x - p.p.x) * (g.x - p.p.x) + (o.p.z - p.p.z) * (g.z - p.p.z)) / (dg * dg), 0, 1); blk = Math.min(blk, Math.hypot(o.p.x - lerp(p.p.x, g.x, u), o.p.z - lerp(p.p.z, g.z, u)) / .8); } if (rand() < smoothstep(13 + (L.fern ?? 0) - dg, 0, 7) * .5 * blk + (dg < 5.5 ? .45 : 0)) return this.shoot(p, clamp(.3 + dg * .035 + rand() * .2, .3, .8), tz); }
    const fl = L.flanke ?? 1, gern = fl > 2 ? 1 : 0; if (p.ownT > .3 && Math.abs(p.p.z) > 3.8 - gern * 1.8 && dg < 17 + gern * 3 && rand() < .4 * fl) { const c = mates.find(m => Math.abs(m.p.z) < 5 && (s * PITCH.x - m.p.x) * s < 11 && (s * PITCH.x - m.p.x) * s > 2 && this.open(m.p, t) > .8 - gern * .4); if (c) return this.passen(p, c, 'chip'); }
    if (p.ownT > .35) { let b: Player | null = null, bs = 0; for (const m of mates) { const d = d2(m.p, p.p); if (d < 2.5) continue; const v = this.lane(p.p, m.p, t) * 2 + Math.min(4, this.open(m.p, t)) * .45 + (m.p.x - p.p.x) * s * .13 - d * .04; if (v > bs) { bs = v; b = m; } }
      if (b && this.lane(p.p, b.p, t) > .35 && rand() < (pr < 1.7 ? .5 : pr < 3 ? .16 : this.konter(t) ? .12 : .035) * smoothstep(bs, 1.2, 3.4) * (L.pass ?? 1)) { const run = (b.p.x * s) < 9 && this.open(this.tmp.set(b.p.x + s * 4, 0, b.p.z), t) > 3; return this.passen(p, b, run && rand() < .4 ? 'thru' : 'pass'); } }
    let bs = -99, bx = s, bz = 0; const ga = Math.atan2(-p.p.z, s * (PITCH.x - 1.5) - p.p.x); for (let i = -4; i <= 4; i++) { const a = ga + i * .42, x = Math.cos(a), z = Math.sin(a); this.tmp.set(p.p.x + x * 2.4, 0, p.p.z + z * 2.4); let v = Math.cos(i * .42) * 1.7 + Math.min(3, this.open(this.tmp, t)) * .85 + (x * Math.sin(p.head) + z * Math.cos(p.head)) * .5; if (Math.abs(this.tmp.z) > PITCH.z || Math.abs(this.tmp.x) > PITCH.x - .5) v -= 3; if (v > bs) { bs = v; bx = x; bz = z; } }
    if (p.ownT > .3 && pr < 2.1 && L.trick && rand() < L.trick) { const f = this.trickFor(p, bx, bz); if (f.foe && !f.foe.gk && this.doTrick(p, bx, bz)) return; }
    this.go(p, p.p.x + bx * 4, p.p.z + bz * 4, pr > (this.konter(t) ? 1.6 : 2.6) && dg > 7);
  }
  private keeper(p: Player, dt: number) {
    const b = this.ball, s = this.side(p.team), gx = -s * PITCH.x, L = this.lv(p.team); if (this.owner === p) { p.hold += dt; if (!this.bereit(p)) { p.want.x = p.want.z = 0; return; } this.steer(p, gx + s * 2.4, p.p.z * .8, false); if (p.hold > 1.1 && (p.p.x - gx) * s > 1.2 && p.diveT < 0) this.withBall(p); return; }
    const away = (b.p.x - p.p.x) * s, vx = -b.v.x * s; // Ball kommt aufs Tor zu?
    if (!this.owner && vx > 5.5 && away > -.1 && b.in === 0) {
      const tt = away / vx, zc = b.p.z + b.v.z * tt + b.curl * b.v.x * vx * .21 * tt * tt, yc = b.p.y + b.v.y * tt - G / 2 * tt * tt; p.react += dt;
      if (tt < 1.2 && Math.abs(zc) < 2.9 && p.react > L.gkReact) {
        const need = zc - p.p.z; if (p.diveT < 0 && Math.abs(need) > .45 && tt < Math.abs(need) / 5 + .1) { p.diveT = 0; p.auf = -1; p.dive = Math.sign(need); p.diveV = clamp((Math.abs(need) - .55) / Math.max(tt, .12), 1.2, 6.4 * lerp(.75, 1, L.save)); p.diveY = clamp(yc, .15, 1.5); p.head = s * Math.PI / 2; }
        p.want.x = 0; p.want.z = clamp(need * 5, -1, 1); p.want.sprint = true; return;
      }
    } else p.react = 0;
    const d = Math.hypot(b.p.x - gx, b.p.z), c = this.owner, rush = c && c.team !== p.team && d < 6.5 && this.open(c.p, c.team) > 1.3;
    if (!c && this.chaser[p.team] === p && !this.target) { const i = this.intercept(p); return this.steer(p, i.x, i.z, true); }
    const out = rush ? Math.min(3.4, d - .8) : clamp(d * .11, .5, 1.9), dx = b.p.x - gx, dz = b.p.z; this.steer(p, gx + dx / (d || 1) * out, clamp(dz / (d || 1) * out * 1.15, -1.8, 1.8), !!rush || d < 9);
  }
  private steer(p: Player, x: number, z: number, sprint: boolean) { const dx = x - p.p.x, dz = z - p.p.z, d = Math.hypot(dx, dz), k = d < .12 ? 0 : Math.min(1, d / .8) / d; p.want.x = dx * k; p.want.z = dz * k; p.want.sprint = sprint && d > .8; }

  // ---------- Simulation
  step(dt: number) {
    if (this.mode === 'pen') { this.clock += dt; return this.pen!.step(dt); } const b = this.ball, live = this.mode === 'play'; b.prev.copy(b.p); this.freeze -= dt; this.shotT += dt; for (const s of this.seats) s.swapT -= dt; if (this.anstoss && (this.freeze <= 0 || !live || this.owner !== this.anstoss.who)) { if (live && this.owner !== this.anstoss.who) this.anstoss.who.free = .7; this.anstoss = null; this.freeze = 0; for (const p of this.pl) p.thinkT = .1 + rand() * .3; } if (live && !this.still && !this.anstoss) { const o = this.time; this.time -= dt; if (this.time <= 0 && o > 0) { this.time = 0; if (this.score[0] === this.score[1] && !this.remis) return this.penalties(); else { this.mode = 'end'; this.modeT = 0; this.emit('end'); } } }
    if ((this.teamT -= dt) <= 0) { this.teamT = .1; this.teamPlan(); this.taktik(.1); }
    if (this.target && (this.targetT -= dt) <= 0) this.target = null;
    if (live && !this.auto) { // automatisch zum sinnvollsten Mitspieler wechseln
      for (const t of this.modus === 1 ? [0, 1] : [0]) { const crew = this.crew(t), o = this.owner, d = (s: Seat) => d2(s.ctl.p, b.p);
        if (o && o.team === t && !o.gk) { if (!this.human(o)) crew.sort((x, y) => d(x) - d(y))[0].ctl = o; }
        else if (o && o.team === t) { if (!this.human(o)) crew.sort((x, y) => d(x) - d(y))[0].ctl = o; } // der eigene Torwart hat den Ball: jetzt wird er gespielt
        else if (this.target?.team !== t) { const c = this.chaser[t], s = crew.sort((x, y) => d(y) - d(x))[0]; if (c && !c.gk && !this.human(c) && s.swapT <= 0 && !s.held.dash && crew.every(q => d2(c.p, b.p) + 2.2 < d(q))) { s.ctl = c; s.swapT = .7; } } }
      for (const s of this.seats) if (s.buf && (s.buf.t -= dt) <= 0) s.buf = null;
    }
    this.clock += dt;
    for (const p of this.pl) this.move(p, dt, live);
    if (live && !this.still && !this.owner && this.ball.p.y > .4) for (const p of this.pl) if (!p.air && this.wantsAir(p)) { const a = this.airChance(p); if (a) { const h = this.seat(p); if (h) a.hoch = h.buf ? h.buf.b === 'high' : h.held.high; a.pow = h ? h.buf?.b === 'shoot' || h.buf?.b === 'high' ? h.buf.pow : Math.max(.35, p.charge) : .45 + rand() * .3; a.pow = Math.max(.3, Math.min(a.pow, .85)); p.air = a; p.airWill = false; p.poke = p.slide = -1; if (h) h.buf = null; } }
    for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) { const a = this.pl[i], c = this.pl[j], dx = c.p.x - a.p.x, dz = c.p.z - a.p.z, d = Math.hypot(dx, dz); const nah = a.fest && c.fest; if (nah && a.team === c.team ? d < .36 && d > 1e-4 : d < .62 && d > 1e-4) { const k = ((nah && a.team === c.team ? .36 : .62) - d) / d * (nah ? .3 : .5), f = a.fest?.fix && c.fest?.fix ? 0 : 1, ka = nah && a.fest!.fix ? 0 : k * f, kc = nah && c.fest!.fix ? 0 : k * f; a.p.x -= dx * ka; a.p.z -= dz * ka; c.p.x += dx * kc; c.p.z += dz * kc; } }
    if (this.rangel) { const { p, o } = this.rangel, dx = o.p.x - p.p.x, dz = o.p.z - p.p.z, d = Math.hypot(dx, dz) || 1, k = clamp(.86 - d, 0, 1) * Math.min(1, dt * 12) / 2 / d; p.p.x -= dx * k; p.p.z -= dz * k; o.p.x += dx * k; o.p.z += dz * k; } // Platz für beide
    if (live && this.anstoss) this.anstossStep(dt); else if (live && this.still) this.stillStep(dt); else if (live) { this.possess(dt); this.tackles(dt); }
    for (const p of this.pl) if (p.kick) { const k = p.kick; k.t += dt; if (!k.done && k.t >= (k.pass ? TREFF.pass : TREFF.schuss)) { k.done = true; if (live && this.owner === p) { if (k.pass) this.pass(p, k.pass.m, k.pass.k); else { this.strike(p, k.pow, k.tz, null, k.hoch); k.dir = Math.atan2(b.v.x, b.v.z); } } } if (k.t > (k.pass ? .24 : .36)) p.kick = null; }
    for (const p of this.pl) if (p.wurf) this.wurfSchritt(p, dt, live && !this.still);
    this.torwartLos();
    if (live && !this.still && !this.anstoss) for (const s of this.seats) if (s.buf && this.owner && !this.rangel && !this.owner.kick && this.owner.team === s.team) { const o = this.owner, k = s.buf, st = s.stick; if (o === s.ctl && !o.gk) { s.buf = null; if (k.b === 'trick') { const h = Math.hypot(st.x, st.z) > .25; this.doTrick(o, h ? st.x : Math.sin(o.head), h ? st.z : Math.cos(o.head)); } else if (k.b === 'shoot' || k.b === 'high') this.shoot(o, k.pow, null, k.b === 'high'); else { const m = this.aim(o, k.b === 'thru', s); if (m) this.passen(o, m, k.b); } } else if (o === s.ctl && this.bereit(o)) { s.buf = null; if (k.b === 'shoot' || k.b === 'high') this.werfen(o, 'abstoss', null, k.pow); else if (k.b !== 'trick') { const m = this.empfaenger(o, k.b === 'chip'); if (m) this.werfen(o, k.b === 'chip' ? 'weit' : 'kurz', m); } } }
    this.physics(dt);
  }
  aim(p: Player, thru = false, s = this.seat(p) ?? this.seats[0]) { const st = s.stick, l = Math.hypot(st.x, st.z); return this.pick(p, l > .2 ? st.x / l : Math.sin(p.head), l > .2 ? st.z / l : Math.cos(p.head), thru); }

  private move(p: Player, dt: number, live: boolean) {
    p.prev.copy(p.p); p.free -= dt; p.dashCd -= dt; p.dash -= dt; p.pokeCd -= dt; p.call -= dt; p.run -= dt; p.trickCd -= dt; p.fooled -= dt; p.stolp -= dt; p.learn = Math.max(0, p.learn - dt / 7); if (p.trick) live ? this.trickStep(p, dt) : p.trick = null; if (p.past && ((p.past.t -= dt) <= 0 || this.owner === p)) p.past = null; if (p.auf >= 0 && (p.auf += dt / HOCH) >= 1) { p.auf = -1; p.dive = 0; if (this.owner === p) { p.fang = null; p.hold = Math.min(p.hold, .8); } } p.stun = Math.max(0, p.stun - dt); p.fall = Math.max(0, p.fall - dt); const w = p.want, b = this.ball;
    if (live && this.still && this.stillMove(p, dt)) return;
    if (!live) { w.x = w.z = 0; if (p.fest && p.stun <= 0 && p.slide < 0 && p.diveT < 0 && p.auf < 0 && !p.air) return this.feiern(p, p.fest, dt); } else if (this.anstoss) { const A = this.anstoss, [x, z] = A.ziel[p.id]; this.steer(p, x, z, false); w.x *= .62; w.z *= .62; if (p === A.who && !p.kick && d2(p.p, p.spot) < .45) p.head += wrap((A.zu > 0 ? 0 : Math.PI) - p.head) * Math.min(1, dt * 7); } else if (p.gk && this.human(p)) this.torwart(p, dt); else if (this.human(p)) {
      const s = this.seat(p)!; w.x = s.stick.x; w.z = s.stick.z; w.sprint = s.held.dash || s.weit && this.att(s.team);
      if (this.target === p && !this.owner) { const i = this.intercept(p), dx = i.x - p.p.x, dz = i.z - p.p.z, d = Math.hypot(dx, dz), k = Math.min(1, d / .6) / (d || 1); w.x = dx * k * .85 + w.x * .25; w.z = dz * k * .85 + w.z * .25; w.sprint ||= d > 2.5; } // dem Pass entgegen
    } else if (p.gk) this.keeper(p, dt); else if (!this.still) { if ((p.thinkT -= dt) <= 0 && this.rangel?.o !== p) this.think(p); this.steer(p, p.spot.x, p.spot.z, p.fast); }
    if (live && p.past) { const q = p.past, x = p.p.x - q.foe.p.x, z = p.p.z - q.foe.p.z, al = x * q.dx + z * q.dz, nx = -q.dz * q.side, nz = q.dx * q.side, la = x * nx + z * nz; if (al < .35 && la < .75) { w.x = q.dx * .75 + nx * 1.1 * (1 - clamp(la / .75, 0, 1)); w.z = q.dz * .75 + nz * 1.1 * (1 - clamp(la / .75, 0, 1)); const l = Math.max(1, Math.hypot(w.x, w.z)); w.x /= l; w.z /= l; w.sprint = true; } } // um den Gegner herum
    if (this.freeze > 0 && this.owner !== p && !this.anstoss) { w.x = w.z = 0; }
    let ix = w.x, iz = w.z; if (p.stun > 0) ix = iz = 0; const il = Math.hypot(ix, iz), own = this.owner === p, f = p.team === 1 && this.modus !== 1 ? this.level.speed : this.human(p) ? 1 : .96;
    if (p.stun > 0) p.air = null;
    if (p.air) { this.airStep(p, dt); p.accX = p.accZ = 0; }
    else if (p.slide >= 0) { p.slide += dt; p.v.multiplyScalar(Math.exp(-dt * (p.slide < .3 ? WET.on ? .5 : 1.2 : WET.on ? 4 : 6))); if (p.slide > .5) { p.slide = -1; p.stun = p.hit ? .16 : .42; } p.accX = p.accZ = 0; }
    else if (p.diveT >= 0) { p.diveT += dt; const k = p.diveT < .42 ? 1 : Math.exp(-dt * 9); p.v.x *= Math.exp(-dt * 8); p.v.z = p.diveT < .42 ? p.dive * p.diveV : p.v.z * k; if (p.diveT > LIEGT + .1) { p.auf = .1 / HOCH; p.diveT = -1; } }
    else {
      const spr = w.sprint && (p.stam > .02 || p.nach > 0) && !p.gk; p.nach -= dt; p.stam = clamp(p.stam + (spr && il > .3 ? -dt / ((this.human(p) ? 5 : 7) * (1 + p.k[KO.A] * .12)) : dt / 4), 0, 1);
      let top = (spr ? 7.9 : 5.5) * f * (1 + p.k[KO.T] * .03) * (own ? .93 + p.k[KO.D] * .022 : 1) * (p.nach > 0 ? 1.1 : 1); if (p.gk) top = w.sprint ? 5.6 : 4; if (p.charge > 0) top *= .84; if (p.kick) top *= .65; if (p.dash > 0) top = 10.3; if (p.poke >= 0) top *= .8; const ran = this.rangel && (this.rangel.p === p || this.rangel.o === p); if (ran) top *= .3; if (p.trick?.k === 'step' && !p.trick.done) top *= .62;
      const tx = ix * top - p.v.x, tz = iz * top - p.v.z, tl = Math.hypot(tx, tz), acc = (il > .1 ? lerp(38, 23, clamp(p.speed / 8, 0, 1)) : 20) * (p.dash > 0 ? 2.4 : 1) * (WET.on ? .84 : 1) * (1 + p.k[KO.T] * .07), k = Math.min(1, acc * dt / Math.max(tl, 1e-4)); p.v.x += tx * k; p.v.z += tz * k; p.accX = lerp(p.accX, tx * k / dt, dt * 14); p.accZ = lerp(p.accZ, tz * k / dt, dt * 14);
      if (own && p.gk) p.head += wrap(((p.auf < 0 ? p.ziel : null) ?? this.side(p.team) * Math.PI / 2) - p.head) * Math.min(1, dt * (p.wurf ? 14 : 8));
      const face = p.gk && !own && !p.wurf || (!own && !this.human(p) && p.speed < (d2(p.p, b.p) < 5 ? 4.2 : 3)); let h = p.head; if (face || ran) h = Math.atan2(b.p.x - p.p.x, b.p.z - p.p.z); else if (p.speed > .5 && !(p.gk && (own || p.wurf))) h = Math.atan2(p.v.x, p.v.z); if (p.kick && p.kick.dir !== null) { const d = wrap(p.kick.dir - p.head); h = p.head + Math.sign(d) * Math.max(0, Math.abs(d) - .5); } /* seitliche Bälle gehen mit der Innenseite, ohne ganze Drehung */ if ((p.poke < 0 || ran) && p.stun <= 0) p.head += wrap(h - p.head) * Math.min(1, dt * (face ? 8 : 15));
    }
    { const wx = PITCH.wx - .1, wz = PITCH.wz + (PITCH.yard ? -.1 : .1); p.p.x = clamp(p.p.x + p.v.x * dt, -wx, wx); p.p.z = clamp(p.p.z + p.v.z * dt, -wz, wz); }
    for (const s of [-1, 1]) for (const z of [-PITCH.goalW, PITCH.goalW]) { const dx = p.p.x - s * PITCH.x, dz = p.p.z - z, d = Math.hypot(dx, dz); if (d < .3) { p.p.x += dx / d * (.3 - d); p.p.z += dz / d * (.3 - d); } }
    if (Math.abs(p.p.x) > PITCH.x && Math.abs(p.p.z) < 2.5 && Math.abs(p.prev.z) >= 2.5) p.p.z = Math.sign(p.prev.z) * 2.5; // am Tor vorbei statt hindurch
    if (Math.abs(p.p.x) > PITCH.x - .1 && Math.abs(p.p.z) < 2.5 || p.gk && Math.abs(p.p.x) > PITCH.x - .35) p.p.x = Math.sign(p.p.x) * (PITCH.x - (p.gk ? .35 : .1)); // nicht ins Netz laufen
  }

  /** Jubel: zum Treffpunkt laufen, weich ankommen, dann in die verlangte Richtung schauen */
  private feiern(p: Player, F: NonNullable<Player['fest']>, dt: number) {
    if (F.fix) { const k = 1 - Math.exp(-dt * 24); p.p.x += (F.x - p.p.x) * k; p.p.z += (F.z - p.p.z) * k; p.v.set(0, 0, 0); p.accX = p.accZ = 0; p.head += wrap(F.head - p.head) * k; return; }
    const dx = F.x - p.p.x, dz = F.z - p.p.z, d = Math.hypot(dx, dz), v = Math.min(F.v, d * F.zug), tx = (d > 1e-3 ? dx / d * v : 0) - p.v.x, tz = (d > 1e-3 ? dz / d * v : 0) - p.v.z, tl = Math.hypot(tx, tz), k = Math.min(1, 24 * dt / Math.max(tl, 1e-4)); p.v.x += tx * k; p.v.z += tz * k; p.accX = lerp(p.accX, tx * k / dt * .5, dt * 14); p.accZ = lerp(p.accZ, tz * k / dt * .5, dt * 14); p.p.x += p.v.x * dt; p.p.z += p.v.z * dt; p.head += wrap((d > .7 && p.speed > .5 ? Math.atan2(p.v.x, p.v.z) : F.head) - p.head) * Math.min(1, dt * 9);
  }
  private gain(p: Player) {
    const b = this.ball; if (this.target && this.passer?.team === p.team && this.passer !== p) this.stats.ok[p.team]++;
    this.owner = p; this.target = null; this.passer = null; this.last = p.team; p.ownT = 0; p.had = false; p.hold = 0; p.thinkT = Math.min(p.thinkT, .1); b.curl = 0; b.v.multiplyScalar(.25); if (b.p.y > .8) b.v.y = Math.min(b.v.y, -1.2); p.run = 0; if (p.gk) { const o = this.zumKoerper(p, b.p); p.fang = { x: clamp(o.x, -.5, .5), y: clamp(o.y, .15, 1.75), z: clamp(o.z, .22, .6) }; p.ziel = null; p.wurf = null; if (p.diveT < 0) p.auf = -1; } this.emit('touch', b.p);
  }
  private possess(dt: number) {
    const b = this.ball, o = this.owner; if (b.in) { this.owner = null; return; }
    if (o) {
      o.ownT += dt; const rx = b.p.x - o.p.x, rz = b.p.z - o.p.z, dist = Math.hypot(rx, rz);
      if (o.gk) { // in den Händen: Hechtsprung, Aufstehen, Fangen, Halten oder Abwurf
        const g = Math.sign(o.dive) * (this.side(o.team) > 0 ? -1 : 1), q = o.wurf ? geworfen(o.wurf.k, o.wurf.t, o.wurf.von) : o.diveT >= 0 ? imFlug(Math.min(o.diveT, LIEGT), o.diveY / this.mass(o), g) : o.auf >= 0 ? imAufstehen(o.auf, o.diveY / this.mass(o), g) : o.fang && o.ownT < fangDauer(o.fang) ? gefangen(o.ownT, o.fang) : gehalten(o.hold);
        this.zuWelt(o, q, this.tmp); b.p.lerp(this.tmp, 1 - Math.exp(-dt * (o.diveT >= 0 && o.ownT < .15 ? 24 : 60))); b.v.set(0, 0, 0); return; }
      if (dist > 2 || o.stun > 0 || b.p.y > (o.ownT < .45 ? 1.75 : 1.2)) { this.owner = null; o.free = Math.max(o.free, .15); return; }
      const il = Math.hypot(o.want.x, o.want.z), sp = o.speed; if (o.kick) { const a = 1 - Math.exp(-dt * 22); b.p.x = lerp(b.p.x, o.p.x + Math.sin(o.head) * .5, a); b.p.z = lerp(b.p.z, o.p.z + Math.cos(o.head) * .5, a); b.v.x = o.v.x; b.v.z = o.v.z; return; }
      const R = this.rangel; if (R) { const mx = (R.p.p.x + o.p.x) / 2, mz = (R.p.p.z + o.p.z) / 2, x = b.p.x - mx, z = b.p.z - mz, l = Math.hypot(x, z) || 1, k = Math.min(1, .3 / l), j = Math.sin(R.t * 38) * .05, nx = (R.p.p.x - o.p.x), nz = (R.p.p.z - o.p.z); o.touch = 0; o.leadA = Math.atan2(rx, rz); b.v.x = lerp(b.v.x, clamp((mx + x * k + nx * j - b.p.x) * 14, -5, 5), .4); b.v.z = lerp(b.v.z, clamp((mz + z * k + nz * j - b.p.z) * 14, -5, 5), .4); return; } // eingeklemmt zwischen zwei Füßen
      const dirA = (il > .15 ? Math.atan2(o.want.x, o.want.z) : o.head) + this.abschirmen(o), fast = clamp((sp - 5) / 3, 0, 1); if (!o.had) { o.had = true; o.leadA = Math.atan2(rx, rz); o.touch = .5; }
      if (o.trick && !o.trick.done) o.touch = 0; const da = o.trick && !o.trick.done ? 0 : wrap(dirA - o.leadA); o.leadA += clamp(da, -dt * 15, dt * 15); o.touch += dt / lerp(.36, .5, fast); if (o.touch >= 1) { o.touch = 0; if (sp > 2) this.emit('step', b.p, { pow: fast }); }
      const lead = lerp(.42, lerp(.44, .6, clamp((sp - 2) / 6, 0, 1)) + lerp(.24, .7, fast) * (1 - o.k[KO.D] * .2 - (o.stark === KO.D ? .15 : 0)) * 4 * o.touch * (1 - o.touch) * Math.max(0, Math.cos(da)), clamp(sp / 3, 0, 1)), wx = o.p.x + Math.sin(o.leadA) * lead - b.p.x, wz = o.p.z + Math.cos(o.leadA) * lead - b.p.z, q = 1 - Math.exp(-dt * 26);
      b.v.x = lerp(b.v.x, o.v.x + clamp(wx * 16, -9, 9), q); b.v.z = lerp(b.v.z, o.v.z + clamp(wz * 16, -9, 9), q); return;
    }
    let best: Player | null = null, bd = 9; const sp = b.v.length();
    for (const p of this.pl) {
      if (p.free > 0 || p.stun > 0 || p.slide >= 0 || p.air || (b.p.y > .4 && b.v.y < 3 && this.wantsAir(p) && this.airChance(p))) continue; const d = d2(p.p, b.p);
      if (p.gk && p.team !== this.last || p.gk && this.shotT < 1.5) { if (this.save(p, d, sp)) return; continue; }
      const r = p === this.target ? .95 : (sp > 15 ? .42 : .62) + (p.team !== this.last ? p.k[KO.A] * .06 + (p.stark === KO.A ? .08 : 0) : 0); if (d < r && b.p.y < (p === this.target ? 1.5 : 1.2) && d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    if (sp > 15 && best !== this.target) { this.n.set(b.p.x - best.p.x, 0, b.p.z - best.p.z).normalize(); b.v.multiplyScalar(.3).addScaledVector(this.n, 3); b.v.y = 2 + rand() * 2; best.free = .25; this.target = null; this.last = best.team; this.emit('bounce', b.p, { pow: 6 }); return; }
    this.gain(best);
  }
  private save(p: Player, d: number, sp: number) {
    const b = this.ball; let near = d < .55 * lerp(.7, 1, p.slip) && b.p.y < 1.85; if (p.diveT >= 0) { const u = clamp((b.p.z - p.p.z) * p.dive, -.2, 1.15), dz = b.p.z - p.p.z - p.dive * u, dx = b.p.x - p.p.x, y = p.diveY * Math.sin(clamp(p.diveT / .5, 0, 1) * Math.PI * .5 + .3); near ||= Math.hypot(dx * .8, dz, b.p.y - y) < .52 * p.slip; }
    if (!near) return false; const shot = this.shotT < 1.6 && sp > 7; if (shot) { this.stats.save[p.team]++; this.emit('save', b.p, { who: p }); }
    if (sp < 13 || rand() < .4) { this.gain(p); return true; }
    const s = this.side(p.team), zz = Math.sign(b.p.z) || 1, frei = Math.max(0, PITCH.goalW + .35 - Math.abs(b.p.z)); p.free = .5; this.last = p.team; this.target = null; this.shotT = 9; b.curl = 0;
    if (!PITCH.yard && Math.abs(b.p.z) > .8 && rand() < .5) { const vz = 6 + rand() * 2.5, D = Math.max(.1, PITCH.x - Math.abs(b.p.x)); b.v.set(-s * Math.min(4.5, D / (frei / vz + .02) * .75), 1.2 + rand() * 1.6, zz * vz); return true; } // um den Pfosten gelenkt: Ecke
    b.v.set(s * (2 + rand() * 4), 1.5 + rand() * 2.5, (Math.sign(b.p.z - p.p.z) || 1) * (4 + rand() * 4)); return true;
  }
  /** Ball abschirmen: Drängt ein Gegner von der Seite, führt man den Ball auf der anderen */
  private abschirmen(o: Player) { let q: Player | null = null, d = 1.3; for (const p of this.pl) if (p.team !== o.team && !p.gk && p.stun <= 0) { const e = d2(p.p, o.p); if (e < d) { d = e; q = p; } } if (!q) return 0; const a = wrap(Math.atan2(q.p.x - o.p.x, q.p.z - o.p.z) - o.head); return -Math.sin(a) * .5 * clamp((1.3 - d) / .5, 0, 1); }
  /** Ball weggenommen oder nicht: von nah gibt es erst ein kurzes Gerangel, aus vollem Lauf geht es sofort */
  private zweikampf(p: Player, o: Player, gut: boolean, v: number, stun: number) {
    if (d2(p.p, o.p) < 1.25 && o.speed < 6.4 && o.dash <= 0 && !o.trick && !o.kick) { this.rangel = { p, o, t: 0, dur: .2 + rand() * .18, gut, v, stun }; this.emit('rangel', this.ball.p, { who: p }); } else this.entscheiden(p, o, gut, v, stun);
  }
  private entscheiden(p: Player, o: Player, gut: boolean, v: number, stun: number) {
    const dx = o.p.x - p.p.x, dz = o.p.z - p.p.z, l = Math.hypot(dx, dz) || 1; if (gut) { this.win(p, o, v, stun); o.stolp = .3 + stun; o.stX = dx / l; o.stZ = dz / l; o.v.x += dx / l * 1.3; o.v.z += dz / l * 1.3; } else { p.stun = p.stark === KO.A ? .18 : .3; p.stolp = .38; p.stX = -dx / l * .7 + Math.sin(p.head) * .5; p.stZ = -dz / l * .7 + Math.cos(p.head) * .5; }
  }
  private tackles(dt: number) {
    const b = this.ball, o = this.owner, R = this.rangel;
    if (R) { if (o !== R.o || R.o.kick || R.o.stun > 0 || R.p.stun > 0 || R.p.air || R.p.slide >= 0) this.rangel = null; else if ((R.t += dt) >= R.dur) { this.rangel = null; this.entscheiden(R.p, R.o, R.gut, R.v, R.stun); return; } }
    for (const p of this.pl) {
      const d = d2(p.p, b.p), foe = o && o.team !== p.team && !o.gk;
      if (p.poke >= 0) { p.poke += dt; if (!p.hit && p.poke > .07 && p.poke < .2 && d < 1.3) { p.hit = true; if (foe && o) { // je weiter der Ball vom Fuß, desto leichter
          const gap = d2(o.p, b.p), ch = (this.human(p) ? .62 : this.lv(p.team).poke) + (gap - .5 - clamp((o.speed - 2) / 6, 0, 1) * .1) * .7 - (o.dash > 0 ? .35 : 0) - (o.trick ? .3 : 0) + p.k[KO.A] * .09 + (p.stark === KO.A ? .15 : 0) - o.k[KO.D] * .07 - (o.stark === KO.D ? .06 : 0); if (!this.rangel) this.zweikampf(p, o, rand() < ch, 3.4, .22); } else if (!o) { b.v.set(Math.sin(p.head) * 6, .5, Math.cos(p.head) * 6); this.last = p.team; this.target = null; } }
        if (p.poke > .26) p.poke = -1; }
      if (p.slide >= 0 && !p.hit && p.slide < .42 && b.p.y < .7) { const x = p.p.x + Math.sin(p.head) * .45, z = p.p.z + Math.cos(p.head) * .45; if (Math.hypot(b.p.x - x, b.p.z - z) < .72 && !(o && o.gk)) { p.hit = true; if (foe && o) { this.win(p, o, 6.5, .75); o.fall = .75; } else if (!o) { b.v.set(Math.sin(p.head) * 9, .8, Math.cos(p.head) * 9); this.last = p.team; this.target = null; } } }
      if (foe && o && this.owner === o) { if (p.gk && d < .8 && rand() < dt * 7) { this.stats.tackle[p.team]++; o.stun = .3; this.gain(p); this.emit('save', b.p, { who: p }); return; } if (!p.gk && d < .42 && p.stun <= 0 && p.free <= 0 && o.dash <= 0 && !o.trick && o.ownT > .35 && !this.rangel && rand() < dt * 1.5) this.zweikampf(p, o, true, 1.6, .15); }
    }
  }
  private win(p: Player, o: Player, v: number, stun: number) { const b = this.ball; this.stats.tackle[p.team]++; this.owner = null; this.target = null; this.last = p.team; o.free = .45 + stun; o.stun = stun; o.kick = null; p.free = .02; const a = p.head + (rand() - .5) * .9; b.v.set(Math.sin(a) * v + p.v.x * .4, .7, Math.cos(a) * v + p.v.z * .4); this.emit('tackle', b.p, { pow: v / 6 }); }

  physics(dt: number) {
    const b = this.ball, n = this.n, held = this.owner?.gk || this.still || this.anstoss; if (held) { for (const g of this.goals) g.step(dt); return; }
    const air = b.p.y > BALL_R + .01, s = b.v.length(); b.v.multiplyScalar(1 - Math.min(.5, .0075 * s * dt)); b.v.y -= G * dt;
    if (Math.abs(b.curl) > .01) { const h = Math.hypot(b.v.x, b.v.z); if (h > 1) { const cx = -b.v.z / h, cz = b.v.x / h, f = b.curl * h * .42 * dt; b.v.x += cx * f; b.v.z += cz * f; } b.curl *= Math.exp(-dt * .9); }
    b.p.addScaledVector(b.v, dt);
    if (b.p.y < BALL_R) { b.p.y = BALL_R; if (b.v.y < -1.1) { this.emit('bounce', b.p, { pow: -b.v.y }); const pd = puddle(b.p.x, b.p.z) > 0, e = pd ? .72 : WET.on ? .95 : .86; if (pd) { this.emit('splash', b.p, { pow: 5 - b.v.y }); this.splashT = .14; } b.v.y *= pd ? -.26 : -.56; b.v.x *= e; b.v.z *= e; b.curl *= .4; } else b.v.y = 0; }
    if (!air) { const h = Math.hypot(b.v.x, b.v.z), f = Math.max(0, 1 - ((rutscht() ? 1.05 : 1.7) + h * (rutscht() ? .07 : .1) + Math.min(1, puddle(b.p.x, b.p.z) * 3) * 6.5) * dt / Math.max(h, .01)); b.v.x *= f; b.v.z *= f; if ((this.splashT -= dt) < 0 && h > 1.8 && puddle(b.p.x, b.p.z) > 0) { this.splashT = .1; this.emit('splash', b.p, { pow: h, v: b.v.clone() }); } }
    for (const g of this.goals) {
      const gx = g.side * PITCH.x, rr = BALL_R + .055, hit = (dx: number, dy: number, dz: number) => { const d = Math.hypot(dx, dy, dz); if (d < rr && d > 1e-5) { n.set(dx / d, dy / d, dz / d); b.p.addScaledVector(n, rr - d); const vn = b.v.dot(n); if (vn < 0) { b.v.addScaledVector(n, -vn * 1.62); if (vn < -3) this.emit('post', b.p); } } };
      for (const z of [-PITCH.goalW, PITCH.goalW]) if (b.p.y < PITCH.goalH) hit(b.p.x - gx, 0, b.p.z - z); if (Math.abs(b.p.z) < PITCH.goalW) hit(b.p.x - gx, b.p.y - PITCH.goalH, 0);
      const out = b.p.x * g.side - PITCH.x, po = b.prev.x * g.side - PITCH.x, dep = g.depth(b.p);
      if (b.in === 0 && po <= BALL_R && out > BALL_R && Math.abs(b.p.z) < PITCH.goalW && b.p.y < PITCH.goalH) { b.in = g.side; this.owner = null; if (this.mode === 'play') { this.mode = 'net'; this.modeT = 0; this.goalSide = g.side; this.scorer = g.side > 0 ? 0 : 1; this.score[this.scorer]++; { const q = this.clock - this.shotClock < 3 ? this.shooter : null, mine = q?.team === this.scorer; this.log.push({ team: this.scorer, who: mine ? q : null, kind: mine ? this.shotKind : null, own: !mine && this.last !== this.scorer, t: this.dauer - this.time }); } if (this.shotKind && this.clock - this.shotClock < 2) this.stats.airGoal[this.scorer]++; } }
      if (b.in === g.side) {
        if (dep > -BALL_R) { g.normal(n); const q = dep + BALL_R, vn = b.v.dot(n), f = q * 105 + vn * 5; b.v.addScaledVector(n, -Math.max(0, f) * dt); const tan = Math.exp(-dt * 7), nn = b.v.dot(n); b.v.multiplyScalar(tan).addScaledVector(n, nn * (1 - tan)); g.push(b.p, q + .02); if (vn > 6 && !this.netSnd) { this.netSnd = true; this.emit('net', b.p); } } else this.netSnd = false;
        if (Math.abs(b.p.z) > PITCH.goalW - BALL_R) { b.p.z = Math.sign(b.p.z) * (PITCH.goalW - BALL_R); b.v.z *= -.2; } if (out < .3 && b.v.x * g.side < 0) b.v.x *= .8; if (out < .25) { b.p.x = g.side * (PITCH.x + .25); b.v.x = 0; }
      } else if (out > BALL_R && Math.abs(b.p.z) < PITCH.goalW + BALL_R && dep < BALL_R) { // von außen ans Netz
        if (Math.abs(b.prev.z) >= PITCH.goalW) { b.p.z = Math.sign(b.prev.z) * (PITCH.goalW + BALL_R + .01); b.v.z *= -.3; } else if (g.depth(b.prev) > 0) { g.normal(n); const vn = b.v.dot(n); if (vn < 0) b.v.addScaledVector(n, -vn * 1.25); b.p.addScaledVector(n, BALL_R - dep); }
      }
      g.step(dt);
    }
    if (!b.in && !PITCH.yard && this.mode === 'play') { // ganz über der Linie: am Fuß darf der Ball ein bisschen mehr
      const e = BALL_R + (this.owner ? .22 : 0); if (Math.abs(b.p.z) > PITCH.z + e || Math.abs(b.p.x) > PITCH.x + e) return this.insAus();
    }
    if (!b.in && !this.owner && Math.abs(b.p.x) > PITCH.x && Math.abs(b.p.z) < 3) b.v.z += (Math.sign(b.p.z) || 1) * 9 * dt; // hinter dem Tor rollt der Ball seitlich heraus
    if (!b.in) { // Hecke bzw. Bande statt Aus
      const { wx, wz, yard } = PITCH, e = yard ? .74 : .5, hit = (v: number) => { if (yard && Math.abs(v) > 2.2 && !this.owner) this.emit('wall', b.p, { pow: Math.abs(v) }); };
      if (Math.abs(b.p.x) > wx && !(yard && Math.abs(b.p.z) < PITCH.goalW && b.p.y < PITCH.goalH)) { const s = Math.sign(b.p.x); b.p.x = s * wx; if (b.v.x * s > 0) { hit(b.v.x); b.v.x *= this.owner ? 0 : -e; b.curl = 0; } }
      if (Math.abs(b.p.z) > wz) { const s = Math.sign(b.p.z); b.p.z = s * wz; if (b.v.z * s > 0) { hit(b.v.z); b.v.z *= this.owner ? 0 : -e; b.curl = 0; } }
    }
  }
  // ---------- Einwurf, Ecke, Abstoß
  private insAus() {
    const b = this.ball.p, seite = Math.abs(b.z) - PITCH.z > Math.abs(b.x) - PITCH.x, t = this.owner?.team ?? this.last, sx = Math.sign(b.x) || 1, sz = Math.sign(b.z) || 1, def = sx > 0 ? 1 : 0; // def = wessen Tor steht dort
    const k: StillArt = seite ? 'einwurf' : t === def ? 'ecke' : 'abstoss', team = k === 'abstoss' ? def : 1 - t;
    this.aus = { k, team, x: k === 'einwurf' ? clamp(b.x, .8 - PITCH.x, PITCH.x - .8) : sx, z: sz }; this.owner = this.target = null; this.last = team; this.mode = 'aus'; this.modeT = 0; for (const s of this.seats) s.buf = null; this.emit('aus', b, { still: k, pow: team });
  }
  /** Alle stehen bereit; die Bühne blendet dabei kurz ab */
  private ruhe() {
    const a = this.aus!, s = this.side(a.team), b = this.ball, X = PITCH.x, Z = PITCH.z, mine = this.pl.slice(a.team * 4, a.team * 4 + 4), foes = this.pl.slice((1 - a.team) * 4, (1 - a.team) * 4 + 4), sx = Math.sign(a.x) || 1, sz = a.z; this.aus = null;
    for (const p of this.pl) { Object.assign(p, { stun: 0, fall: 0, slide: -1, poke: -1, dive: 0, diveT: -1, free: 0, kick: null, had: false, dash: 0, run: 0, charge: 0, air: null, airWill: false, trick: null, fooled: 0, past: null, call: 0, hold: 0, wurf: null, fang: null, auf: -1, ziel: null }); p.stam = Math.min(1, p.stam + .25); }
    const put = (p: Player, x: number, z: number) => { p.p.set(clamp(x, 1.2 - X, X - 1.2), 0, clamp(z, 1 - Z, Z - 1)); if (p.gk) p.p.x = clamp(x, .5 - X, X - .5); };
    b.v.set(0, 0, 0); b.curl = b.in = 0; this.target = this.passer = null; this.shotT = 9; this.last = a.team; put(mine[0], -s * (X - 1.2), 0); put(foes[0], s * (X - .7), a.k === 'ecke' ? sz * .3 : 0);
    if (a.k === 'abstoss') { // der Torwart hat den Ball und wirft oder schießt ihn wie gewohnt ab
      for (const p of [...mine, ...foes]) if (!p.gk) put(p, p.team === a.team ? p.home[0] * .8 : p.home[0] * .75, p.home[1]);
      put(mine[0], -s * (X - .8), a.z * 1.2); mine[0].head = s * Math.PI / 2; this.zuWelt(mine[0], HALT, b.p); this.owner = mine[0]; mine[0].ownT = .1;
    } else {
      const ecke = a.k === 'ecke', bx = ecke ? sx * (X - .12) : a.x, bz = ecke ? sz * (Z - .12) : sz * Z; this.tmp.set(bx, 0, bz); const q = this.tmp.clone(), who = mine.slice(1).sort((c, d) => d2(c.p, q) - d2(d.p, q))[0], rest = mine.filter(p => p !== who && !p.gk), r = () => (rand() - .5) * .9;
      const weg = ecke ? 1.2 : 2.5, D = ecke ? [[sx * (X - 3.8), -sz * 1.2], [sx * (X - 6), sz * 3.4]] : [[clamp(bx - s * 1.6, 3 - X, X - 3), sz * (Z - 4.6)], [clamp(bx + s * 4.6, 2.5 - X, X - 2.5), sz * (Z - 3)]];
      if (d2(rest[1].p, q.set(D[0][0], 0, D[0][1])) < d2(rest[0].p, q)) rest.reverse(); rest.forEach((p, i) => put(p, D[i][0] + r(), D[i][1] + r()));
      foes.slice(1).forEach((p, i) => { const m = rest[i]; if (!m) return ecke ? put(p, sx * (X - 1.6), sz * 1.3) : put(p, clamp(bx + s * 7, 3 - X, X - 3), sz * Z * .15); const gx = s * X - m.p.x, gz = -m.p.z, l = Math.hypot(gx, gz) || 1; put(p, m.p.x + gx / l * weg, m.p.z + gz / l * weg + r() * .5); });
      const S: Still = this.still = { k: ecke ? 'ecke' : 'einwurf', who, x: bx, z: bz, sx, sz, t: 0, warte: .9 + rand() * .7, act: -1, b: 'pass', m: null }; who.p.set(ecke ? bx + sx * .62 : bx, 0, ecke ? bz + sz * .62 : sz * (Z + .28)); who.head = ecke ? Math.atan2(sx * (X - 4) - who.p.x, -who.p.z) : Math.atan2(s * .5, -sz); this.owner = who; who.ownT = 0; this.haltBall(S);
    }
    for (const p of this.pl) { p.v.set(0, 0, 0); p.accX = p.accZ = 0; p.spot.copy(p.p); p.thinkT = rand() * .2; if (p !== this.still?.who) p.head = Math.atan2(b.p.x - p.p.x, b.p.z - p.p.z); p.prev.copy(p.p); } b.prev.copy(b.p);
    if (this.owner && !this.owner.gk && !this.human(this.owner)) { const c = this.crew(a.team).sort((x, y) => d2(x.ctl.p, b.p) - d2(y.ctl.p, b.p))[0]; if (c) c.ctl = this.owner; } for (const c of this.seats) { c.buf = null; c.swapT = .4; }
    this.freeze = 0; this.mode = 'play'; this.modeT = 0; this.emit('ruhe', b.p, { still: a.k });
  }
  /** Ball in den Händen über dem Kopf bzw. auf dem Eckpunkt */
  private haltBall(S: Still) {
    const b = this.ball, p = S.who; if (S.k === 'ecke') { b.p.set(S.x, BALL_R, S.z); return; }
    const u = S.act, f = u < 0 ? .1 : u < .17 ? lerp(.1, -.1, smoothstep(u, 0, .17)) : lerp(-.1, .32, smoothstep(u, .17, WURF)); b.p.set(p.p.x + Math.sin(p.head) * f, 1.7 * KO.groesse(p.k.map(v => v + 3), p.stark) - Math.max(0, f - .1) * .5, p.p.z + Math.cos(p.head) * f);
  }
  private stillStep(dt: number) {
    const S = this.still!, p = S.who, b = this.ball; S.t += dt; b.v.set(0, 0, 0); const crew = this.crew(p.team);
    if (S.act < 0) {
      const mates = this.pl.filter(m => m.team === p.team && m !== p && !m.gk), go = (k: Still['b'], m: Player | null) => { if (m) { S.b = k; S.m = m; S.act = 0; p.head = Math.atan2(m.p.x - p.p.x, m.p.z - p.p.z); } };
      for (const s of crew) if (s.buf) { const k = s.buf.b; s.buf = null; if (s.ctl === p && S.t > .12) { go(k === 'shoot' || k === 'high' || k === 'trick' || k === 'thru' && S.k === 'ecke' ? 'chip' : k, S.k === 'ecke' && k === 'pass' && Math.hypot(s.stick.x, s.stick.z) < .2 ? mates.sort((c, d) => d2(c.p, p.p) - d2(d.p, p.p))[0] : this.aim(p, k === 'thru', s)); break; } }
      if (S.act < 0 && S.t > (crew.length ? 6 : S.warte)) { let m = mates[0], v = -9; for (const o of mates) { const w = this.open(o.p, p.team) * .6 + this.lane(b.p, o.p, p.team) * 1.5 + rand() * 1.4; if (w > v) { v = w; m = o; } } go(S.k === 'ecke' ? 'chip' : this.lane(b.p, m.p, p.team) > .5 ? 'pass' : 'chip', m); }
    } else S.act += dt;
    this.haltBall(S); if (S.act < (S.k === 'ecke' ? ANLAUF : WURF)) return;
    const m = S.m!; this.still = null; if (S.k === 'ecke') { this.pass(p, m, S.b); this.eckT = this.clock; if (S.b === 'chip') this.headBall = rand() < .65; p.free = .6; return; }
    const w = .55, d0 = d2(m.p, b.p), t = (S.b === 'chip' ? .62 : S.b === 'thru' ? .52 : .4) + d0 * .055, at = new V3(clamp(m.p.x + m.v.x * t * w + (S.b === 'thru' ? this.side(p.team) * 1.1 : 0), .8 - PITCH.x, PITCH.x - .8), 0, clamp(m.p.z + m.v.z * t * w, .8 - PITCH.z, PITCH.z - .8)), dx = at.x - b.p.x, dz = at.z - b.p.z, k = Math.min(1, 13 / Math.hypot(dx, dz));
    b.v.set(dx * k / t, (.55 - b.p.y) / t + G * t / 2, dz * k / t); this.owner = null; this.last = p.team; this.target = m; this.targetT = 2.2; this.passer = p; p.free = .7; m.spot.copy(at); this.headBall = false; this.stats.pass[p.team]++; this.emit('wurf', b.p, { who: p }); this.follow(p, m);
  }
  /** Laufwege, solange der Ball ruht */
  private stillMove(p: Player, dt: number) {
    const S = this.still!, w = p.want, b = this.ball.p; if (p === S.who) {
      const s = this.seat(p), l = s ? Math.hypot(s.stick.x, s.stick.z) : 0; w.x = w.z = 0; p.v.set(0, 0, 0); p.accX = p.accZ = 0;
      if (S.act < 0 && l > .25) { const inn = S.k === 'ecke' ? Math.atan2(-S.sx, -S.sz) : Math.atan2(0, -S.sz), h = inn + clamp(wrap(Math.atan2(s!.stick.x, s!.stick.z) - inn), -1.35, 1.35); p.head += wrap(h - p.head) * Math.min(1, dt * 12); }
      if (S.k === 'ecke') { const r = S.act < 0 ? .88 : lerp(.88, .36, Math.min(1, S.act / ANLAUF)), x = S.x - Math.sin(p.head) * r, z = S.z - Math.cos(p.head) * r; if (S.act >= 0) p.v.set((x - p.p.x) / dt, 0, (z - p.p.z) / dt).clampLength(0, 3.5); p.p.set(clamp(x, .1 - PITCH.wx, PITCH.wx - .1), 0, clamp(z, -PITCH.wz, PITCH.wz)); }
      return true;
    }
    if (!this.human(p) && !p.gk) { const a = S.t * 2.1 + p.id * 1.9; this.steer(p, p.spot.x + Math.sin(a) * 1.1 * (p.team === S.who.team ? 1 : .8), p.spot.z + Math.cos(a * .8) * .8, false); } // sich freilaufen bzw. dranbleiben
    if (p.team !== S.who.team) { const dx = p.p.x - b.x, dz = p.p.z - b.z, d = Math.hypot(dx, dz) || 1, R = S.k === 'ecke' ? 4 : 2.6; if (d < R) { p.p.x += dx / d * (R - d); p.p.z += dz / d * (R - d); } }
    return false;
  }
  /** Ablauf nach Toren; dt = echte Zeit */
  /** Hat der Torwart den Ball nicht mehr, führt ihn auch kein Mensch mehr */
  private torwartLos() { if (this.mode === 'play' && !this.auto) for (const s of this.seats) if (s.ctl.gk && this.owner !== s.ctl) { this.swap(false, s); if (s.ctl.gk) s.ctl = this.pl.filter(p => p.team === s.team && !p.gk && !this.human(p)).sort((a, b) => d2(a.p, this.ball.p) - d2(b.p, this.ball.p))[0]; } }
  flow(dt: number) { this.torwartLos();
    if (this.mode === 'play' || this.mode === 'pen') return; this.modeT += dt; if (this.mode === 'aus') { if (this.modeT > AUS_T) this.ruhe(); return; }
    if (this.mode === 'net' && this.modeT > 1.7) { this.mode = 'banner'; this.modeT = 0; this.emit('goal'); }
    else if (this.mode === 'banner' && this.modeT > JUBEL_T) { if (this.replays) { this.mode = 'replay'; this.modeT = 0; } else this.resume(); }
  }
  /** nach Jubel oder Replay weiter */
  resume() { this.anpfiff(1 - this.scorer); }
}
