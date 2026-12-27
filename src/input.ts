// Schwebender Joystick, Knöpfe, Tastatur und Gamepads. Zwei Pulte: allein landet alles auf dem ersten, zu zweit bekommt jedes sein Gerät.
import type { Btn } from './match'; import { istHandy, marke, stand, type Marke, type Stand } from './pad'; const ALL: Btn[] = ['shoot', 'high', 'pass', 'thru', 'chip', 'dash', 'trick'];
/** alles = jedes Gerät; tast = ganze Tastatur, kl/kr = linke/rechte Hälfte; touch = ganzes Bild, fl/fr = Bildhälfte; g0… = Gamepad */
export type Dev = 'alles' | 'aus' | 'tast' | 'kl' | 'kr' | 'touch' | 'fl' | 'fr' | `g${number}`;
const TASTEN: Record<'tast' | 'kl' | 'kr', Record<string, Btn>> = {
  tast: { Space: 'shoot', KeyK: 'shoot', KeyB: 'high', KeyO: 'high', KeyJ: 'pass', KeyX: 'pass', KeyI: 'thru', KeyV: 'thru', KeyL: 'chip', KeyC: 'chip', KeyU: 'trick', KeyF: 'trick', ShiftLeft: 'dash', ShiftRight: 'dash' },
  kl: { KeyG: 'shoot', KeyH: 'high', KeyF: 'pass', KeyT: 'thru', KeyR: 'chip', KeyV: 'trick', ShiftLeft: 'dash' },
  kr: { KeyL: 'shoot', KeyN: 'high', KeyK: 'pass', KeyI: 'thru', KeyO: 'chip', KeyJ: 'trick', KeyM: 'dash', ShiftRight: 'dash' },
};
const LAUF = { kl: ['KeyD', 'KeyA', 'KeyS', 'KeyW'], kr: ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'] };
export type Nav = 'hoch' | 'runter' | 'links' | 'rechts' | 'ok' | 'zurück' | 'vor' | 'davor';
const PADS: [Btn, number][] = [['pass', 0], ['shoot', 1], ['high', 6], ['chip', 2], ['thru', 3], ['dash', 7], ['trick', 5]];

export class Pult {
  x = 0; z = 0; /** Stick weit hinausgezogen */ weit = false; /** bis dahin zählen Finger auf den Schussknöpfen nicht: sie haben gerade erst die Bedeutung gewechselt */ frisch = 0; held: Record<Btn, boolean> = { shoot: false, high: false, pass: false, thru: false, chip: false, dash: false, trick: false }; pressed: Btn[] = []; released: Btn[] = [];
  constructor(public dev: Dev, private zeig: (p: Pult, b: Btn, v: boolean) => void) {}
  set(b: Btn, v: boolean) { if (this.held[b] === v) return; this.held[b] = v; (v ? this.pressed : this.released).push(b); this.zeig(this, b, v); }
  leer() { for (const b of ALL) this.set(b, false); this.pressed.length = this.released.length = 0; this.x = this.z = 0; this.weit = false; }
}
/** Ein Daumen auf einer Fläche: der Stick springt dorthin, wo er aufsetzt */
export class Daumen {
  x = 0; z = 0; /** deutlich über den Rand gezogen = Sprint */ weit = false; private id = -1; private ox = 0; private oy = 0;
  constructor(private stick: HTMLElement, private knob: HTMLElement, zone: HTMLElement, first: () => void) {
    const R = () => stick.offsetWidth * .36;
    const move = (e: PointerEvent) => { let dx = e.clientX - this.ox, dy = e.clientY - this.oy; const l = Math.hypot(dx, dy), r = R(); this.weit = l > r * (this.weit ? 1.2 : 1.4); if (l > r) { if (l > r * 1.6) { this.ox += dx * (1 - r * 1.6 / l); this.oy += dy * (1 - r * 1.6 / l); this.place(); } dx *= r / l; dy *= r / l; } this.x = dx / r; this.z = dy / r; knob.style.transform = `translate(${dx}px,${dy}px) rotate(${dx * 2}deg)`; };
    zone.addEventListener('pointerdown', e => { first(); if (this.id >= 0) return; this.id = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch {} this.ox = e.clientX; this.oy = e.clientY; this.place(); stick.classList.add('on'); move(e); });
    zone.addEventListener('pointermove', e => { if (e.pointerId === this.id) move(e); });
    const end = (e: PointerEvent) => { if (e.pointerId === this.id) this.los(); };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end); zone.addEventListener('lostpointercapture', end);
  }
  los() { this.id = -1; this.weit = false; this.x = this.z = 0; const { stick, knob } = this; knob.style.transform = ''; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; stick.style.bottom = ''; }
  private place() { const s = this.stick, w = s.offsetWidth / 2; s.style.left = this.ox - w + 'px'; s.style.top = this.oy - w + 'px'; s.style.bottom = 'auto'; }
}
export class Input {
  pulte: [Pult, Pult]; onStart = () => {}; /** offene Karte: dort gehören Leertaste und Pfeile dem Browser */ imMenue = () => false; onKamera = () => {}; onWechsel = (_k: number) => {};
  /** Menü per Controller; wahr = verbraucht, dann zählt der Druck nicht im Spiel */
  onNav = (_a: Nav) => false; onQuelle = (_pad: boolean) => {}; mitPad = false; letztes = 0; private rep = { d: '', t: 0 }; private sig: Record<number, string> = {};
  private keys = new Set<string>(); private pad: Record<string, boolean> = {}; private haupt: Daumen; private halb: Daumen[];
  /** Handys als Gamepads, vom Spiel gefüllt */ funk: { handys: Gamepad[]; tick(): void } | null = null;
  /** gleich nach einem Tastendruck wahr: es gibt eine Tastatur */
  tastatur = false;
  constructor(stick: HTMLElement, knob: HTMLElement, zone: HTMLElement, public onFirst: () => void) {
    const first = () => this.onFirst(), zeig = (p: Pult, b: Btn, v: boolean) => { const q = p.dev === 'fl' ? '#fl ' : p.dev === 'fr' ? '#fr ' : p.dev === 'touch' || p.dev === 'alles' ? '#btn ' : ''; if (q) document.querySelector(`${q}[data-b=${b}]`)?.classList.toggle('down', v); };
    this.pulte = [new Pult('alles', zeig), new Pult('aus', zeig)]; this.haupt = new Daumen(stick, knob, zone, first);
    this.halb = ['fl', 'fr'].map(h => new Daumen(document.querySelector(`#${h} .st`)!, document.querySelector(`#${h} .kn`)!, document.querySelector(`#${h} .zo`)!, first));
    document.querySelectorAll<HTMLElement>('[data-b]').forEach(el => {
      const b = el.dataset.b as Btn, d = (el.closest('.halb')?.id ?? 'touch') as Dev;
      el.addEventListener('pointerdown', e => { e.preventDefault(); first(); if ((b === 'shoot' || b === 'high') && this.pulte.some(p => this.passt(p, d) && performance.now() < p.frisch)) return; try { el.setPointerCapture(e.pointerId); } catch {} this.an(d, b, true); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, () => this.an(d, b, false));
    });
    const taste = (e: KeyboardEvent, v: boolean) => { let ok = e.code.startsWith('Arrow'); for (const h of ['tast', 'kl', 'kr'] as const) { const b = TASTEN[h][e.code]; if (b && this.pulte.some(p => this.passt(p, h))) { this.an(h, b, v); ok = true; } } if (ok && v && !this.imMenue()) e.preventDefault(); };
    addEventListener('keydown', e => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).matches?.('input')) return; first(); if (e.code === 'KeyP' || e.code === 'Escape') return this.onStart(); this.tastatur = true; this.quelle(false); this.keys.add(e.code); taste(e, true); });
    addEventListener('keyup', e => { this.keys.delete(e.code); taste(e, false); });
    addEventListener('blur', () => { this.keys.clear(); for (const p of this.pulte) p.leer(); }); // ohne Loslassen: sonst schießt ein Fensterwechsel den Ball weg
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.quelle(false); }, true);
    addEventListener('contextmenu', e => e.preventDefault());
  }
  /** wer spielt womit? */
  zuteilen(a: Dev, b: Dev) { this.pulte.forEach((p, i) => { p.leer(); p.dev = [a, b][i]; }); this.haupt.los(); this.halb.forEach(h => h.los()); this.sperre(); }
  private quelle(pad: boolean) { if (this.mitPad !== pad) { this.mitPad = pad; this.onQuelle(pad); } }
  /** Gerade gehaltene Tasten zählen erst nach dem Loslassen wieder */
  sperre() { this.pulte.forEach((p, i) => { p.leer(); const q = this.pads(p); for (const [b, k] of PADS) this.pad[i + b] = q.some(s => s.b[k]); this.pad[i + 'r'] = q.some(s => Math.hypot(s.rx, s.rz) > .7); this.pad[i + 'l'] = q.some(s => s.b[4]); }); }
  /** Controller eines Pults; allein darf jeder verbundene spielen */
  geraet(p: Pult) { return p.dev === 'alles' ? this.gamepads : p.dev[0] === 'g' ? this.gamepads.filter(g => 'g' + g.index === p.dev) : []; }
  private pads(p: Pult): Stand[] { return this.geraet(p).map(stand); }
  /** Marke des Controllers an Pult k, sonst null */
  markeVon(k: number): Marke | null { const p = this.pulte[k], g = this.geraet(p); if (!g.length || p.dev === 'alles' && !this.mitPad) return null; const q = g.find(q => q.index === this.letztes) ?? g[0]; return istHandy(q) ? null : marke(q); }
  rumpeln(k: number, stark: number, fein: number, ms: number) { const p = this.pulte[k], g = this.geraet(p), l = p.dev === 'alles' ? this.mitPad ? g.filter(q => q.index === this.letztes) : [] : g; for (const q of l) try { void (q.vibrationActuator as any)?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: stark, weakMagnitude: fein })?.catch?.(() => {}); } catch {} }
  get gamepads(): Gamepad[] { const h = this.funk?.handys.filter(g => g.connected) ?? []; try { return [...[...navigator.getGamepads?.() ?? []].filter((g): g is Gamepad => !!g?.connected), ...h]; } catch { return h; } }
  private passt(p: Pult, d: Dev) { return p.dev === d || p.dev === 'alles' && (d === 'touch' || d === 'tast'); }
  private an(d: Dev, b: Btn, v: boolean) { for (const p of this.pulte) if (this.passt(p, d)) p.set(b, v); }
  set(b: Btn, v: boolean) { this.an('touch', b, v); }
  // Kurzformen für das erste Pult
  get x() { return this.pulte[0].x; } get z() { return this.pulte[0].z; } get held() { return this.pulte[0].held; }
  get jx() { return this.haupt.x; } set jx(v) { this.haupt.x = v; } get jz() { return this.haupt.z; } set jz(v) { this.haupt.z = v; }
  poll(dt = 1 / 60) {
    this.funk?.tick();
    const gs = this.gamepads, st = gs.map(stand), eins = (k: string, v: boolean) => { const neu = v && !this.pad[k]; this.pad[k] = v; return neu; };
    st.forEach((s, i) => { const n = gs[i].index, sig = s.b.map(Number).join('') + (Math.hypot(s.x, s.z) > .5 ? '1' : '0'), alt = this.sig[n] ?? ''; this.sig[n] = sig; if (sig !== alt && [...sig].some((c, k) => c === '1' && alt[k] !== '1')) { this.letztes = n; this.quelle(true); } }); // nur neue Drücke zählen: ein klemmender Knopf soll die Finger-Knöpfe nicht verstecken
    if (eins('start', st.some(s => s.b[9]))) this.onStart(); if (eins('kamera', st.some(s => s.b[8]))) this.onKamera();
    const nav = (a: Nav) => { if (this.onNav(a)) this.sperre(); else this.rep.t = .42; }, w = st.find(s => Math.hypot(s.x, s.z) > .55), d = !w ? '' : Math.abs(w.x) > Math.abs(w.z) ? w.x > 0 ? 'rechts' : 'links' : w.z > 0 ? 'runter' : 'hoch';
    if (d !== this.rep.d) { this.rep = { d, t: .42 }; if (d) nav(d as Nav); } else if (d && (this.rep.t -= dt) < 0) { this.rep.t = .13; nav(d as Nav); }
    for (const [a, k] of [['ok', 0], ['zurück', 1], ['davor', 4], ['vor', 5]] as [Nav, number][]) if (eins('n' + k, st.some(s => s.b[k]))) nav(a);
    this.pulte.forEach((p, i) => {
      const d = p.dev, all = d === 'alles'; let x = 0, z = 0; const lauf = (h: 'kl' | 'kr') => { const [r, l, u, o] = LAUF[h].map(c => +this.keys.has(c)); x += r - l; z += u - o; };
      if (all || d === 'tast' || d === 'kl') lauf('kl'); if (all || d === 'tast' || d === 'kr') lauf('kr');
      const f = all || d === 'touch' ? this.haupt : d === 'fl' ? this.halb[0] : d === 'fr' ? this.halb[1] : null; if (f) { x += f.x; z += f.z; } p.weit = !!f?.weit || this.geraet(p).some(g => (g as any).weit);
      const q = this.pads(p); { // auch ohne Controller: gezogenes Kabel lässt gehaltene Tasten los
        for (const s of q) { x += s.x; z += s.z; } for (const [b, k] of PADS) { const v = q.some(s => s.b[k]), n = i + b; if (v !== !!this.pad[n]) { this.pad[n] = v; p.set(b, v); } }
        const r = q.some(s => Math.hypot(s.rx, s.rz) > .7); if (eins(i + 'r', r)) { p.set('trick', true); p.set('trick', false); } if (eins(i + 'l', q.some(s => s.b[4]))) this.onWechsel(i); // rechter Stick = Trick, L1 = Kind wechseln
      }
      const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } if (l < .12) x = z = 0; p.x = x; p.z = z;
    });
  }
}
