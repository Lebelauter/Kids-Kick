// Schwebender Joystick, Knöpfe, Tastatur und Gamepad
import type { Btn } from './match'; const ALL: Btn[] = ['shoot', 'pass', 'thru', 'chip', 'dash', 'trick'];
export class Input {
  x = 0; z = 0; held: Record<Btn, boolean> = { shoot: false, pass: false, thru: false, chip: false, dash: false, trick: false }; pressed: Btn[] = []; released: Btn[] = [];
  private keys = new Set<string>(); private jx = 0; private jz = 0; private id = -1; private ox = 0; private oy = 0; private pad: Record<string, boolean> = {};
  constructor(private stick: HTMLElement, private knob: HTMLElement, zone: HTMLElement, public onFirst: () => void) {
    const R = () => stick.offsetWidth * .36;
    const move = (e: PointerEvent) => { let dx = e.clientX - this.ox, dy = e.clientY - this.oy; const l = Math.hypot(dx, dy), r = R(); if (l > r) { if (l > r * 1.5) { this.ox += dx * (1 - r * 1.5 / l); this.oy += dy * (1 - r * 1.5 / l); this.place(); } dx *= r / l; dy *= r / l; } this.jx = dx / r; this.jz = dy / r; knob.style.transform = `translate(${dx}px,${dy}px) rotate(${dx * 2}deg)`; };
    zone.addEventListener('pointerdown', e => { this.onFirst(); if (this.id >= 0) return; this.id = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch {} this.ox = e.clientX; this.oy = e.clientY; this.place(); stick.classList.add('on'); move(e); });
    zone.addEventListener('pointermove', e => { if (e.pointerId === this.id) move(e); });
    const end = (e: PointerEvent) => { if (e.pointerId !== this.id) return; this.id = -1; this.jx = this.jz = 0; knob.style.transform = ''; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; stick.style.bottom = ''; };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end); zone.addEventListener('lostpointercapture', end);
    document.querySelectorAll<HTMLElement>('[data-b]').forEach(el => {
      const b = el.dataset.b as Btn;
      el.addEventListener('pointerdown', e => { e.preventDefault(); this.onFirst(); try { el.setPointerCapture(e.pointerId); } catch {} this.set(b, true); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, () => this.set(b, false));
    });
    const map: Record<string, Btn> = { Space: 'shoot', KeyK: 'shoot', KeyJ: 'pass', KeyX: 'pass', KeyI: 'thru', KeyV: 'thru', KeyL: 'chip', KeyC: 'chip', KeyU: 'trick', KeyF: 'trick', ShiftLeft: 'dash', ShiftRight: 'dash' };
    addEventListener('keydown', e => { if (e.repeat || (e.target as HTMLElement).matches?.('input')) return; this.onFirst(); this.keys.add(e.code); if (map[e.code]) { this.set(map[e.code], true); e.preventDefault(); } if (e.code.startsWith('Arrow')) e.preventDefault(); });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (map[e.code]) this.set(map[e.code], false); });
    addEventListener('blur', () => { this.keys.clear(); for (const b of ALL) this.set(b, false); });
    addEventListener('contextmenu', e => e.preventDefault());
  }
  private place() { const s = this.stick, w = s.offsetWidth / 2; s.style.left = this.ox - w + 'px'; s.style.top = this.oy - w + 'px'; s.style.bottom = 'auto'; }
  private set(b: Btn, v: boolean) { if (this.held[b] === v) return; this.held[b] = v; (v ? this.pressed : this.released).push(b); document.querySelector(`[data-b=${b}]`)?.classList.toggle('down', v); }
  poll() {
    const k = (...c: string[]) => c.some(q => this.keys.has(q)) ? 1 : 0;
    let x = this.jx + k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), z = this.jz + k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW');
    const g = navigator.getGamepads?.()?.find(q => q); if (g) {
      if (Math.hypot(g.axes[0], g.axes[1]) > .18) { x += g.axes[0]; z += g.axes[1]; }
      for (const [b, i] of [['pass', 0], ['shoot', 1], ['chip', 2], ['thru', 3], ['dash', 7], ['trick', 5]] as [Btn, number][]) { const v = !!g.buttons[i]?.pressed; if (v !== !!this.pad[b]) { this.pad[b] = v; this.set(b, v); } }
    }
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } if (l < .12) x = z = 0; this.x = x; this.z = z;
  }
}
