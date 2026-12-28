// Handys als Gamepads, Seite Tablet: Code zeigen, Code vom Handy lesen, danach sieht das Spiel jedes Handy als gewöhnlichen Controller.
import jsQR from 'jsqr'; import { KNOEPFE, LANG, befund, auspacken, beschreiben, dranbleiben, fragen, leitung, marke, netz, packen, qr, type Bild, type Leitung, type Post } from './funk';
export const HANDY = 'Handy-Gamepad';
type Knopf = { pressed: boolean; touched: boolean; value: number };
export class Handy {
  readonly id = HANDY; readonly mapping = 'standard'; connected = false; axes = [0, 0, 0, 0]; buttons: Knopf[] = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })); weit = false; timestamp = 0; /** Laufzeit einer Nachricht in ms */ ms = -1;
  vibrationActuator = { playEffect: (_: string, o: { duration: number }) => { this.sende({ v: o.duration }); return Promise.resolve('complete'); } };
  private nr = -1; private zahl: number[] | null = null; private offen = KNOEPFE.map(() => 0); private maske = 0; private zuletzt = 0; private bild = ''; private ping = 0;
  constructor(readonly index: number, private l: Leitung, private melde: (h: Handy, da: boolean) => void) {
    l.hin.onmessage = e => this.lies(new Uint8Array(e.data)); l.post.onmessage = e => { try { const t = JSON.parse(e.data).t; if (typeof t === 'number') this.ms = (performance.now() - t) / 2; } catch {} };
    l.hin.onclose = () => this.weg();
  }
  private lies(d: Uint8Array) {
    if (d.length !== LANG) return; const nr = d[0] << 8 | d[1], vor = nr - this.nr & 65535; if (this.nr >= 0 && (vor === 0 || vor > 32768)) return; this.nr = nr; this.zuletzt = performance.now(); if (d[4] & 2) return this.weg();
    const s = (b: number) => (b << 24 >> 24) / 127; this.axes[0] = s(d[2]); this.axes[1] = s(d[3]); this.weit = !!(d[4] & 1); this.maske = d[5] << 8 | d[6]; const z = [...d.subarray(7)]; if (this.zahl && this.connected) z.forEach((n, k) => { this.offen[k] = Math.min(3, this.offen[k] + (n - this.zahl![k] & 255)); }); this.zahl = z;
    if (!this.connected) { this.connected = true; this.bild = ''; this.melde(this, true); }
  }
  /** Einmal je Bild: auch ein Tippen, das kürzer war als ein Bild oder dessen Paket verloren ging, zählt genau einmal */
  tick(t: number) {
    if (!this.connected) return; const still = t - this.zuletzt; if (still > 2200) return this.weg(); if (still > 450) { this.maske = 0; this.axes[0] = this.axes[1] = 0; this.weit = false; }
    for (const k of KNOEPFE) { const b = this.buttons[k]; let an = !!(this.maske >> k & 1); if (this.offen[k]) { an = !b.pressed; if (an) this.offen[k]--; } b.pressed = b.touched = an; b.value = +an; } if (t - this.ping > 1000) { this.ping = t; this.sende({ t }); }
  }
  zeige(b: Bild) { const s = JSON.stringify(b); if (s !== this.bild && this.sende({ b })) this.bild = s; }
  private sende(p: Post) { if (this.l.post.readyState !== 'open') return false; try { this.l.post.send(JSON.stringify(p)); return true; } catch { return false; } }
  private weg() { if (!this.connected) return; this.connected = false; this.maske = 0; this.weit = false; this.axes.fill(0); this.offen.fill(0); for (const b of this.buttons) { b.pressed = b.touched = false; b.value = 0; } this.melde(this, false); }
  schluss() { this.weg(); this.l.pc.close(); }
}
/** Liest QR-Codes aus einem laufenden Kamerabild: je Aufruf ein Versuch, '' = nichts Passendes */
export function leser(F: HTMLVideoElement, passt: (t: string) => boolean) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!; let det: any = null, i = -1; const da = (async () => { try { const D = (window as any).BarcodeDetector; if (D && (await D.getSupportedFormats()).includes('qr_code')) det = new D({ formats: ['qr_code'] }); } catch {} })();
  return async () => { await da; i++; if (F.readyState < 2 || !F.videoWidth) return ''; let t = ''; try { if (det) t = (await det.detect(F)).map((q: any) => q.rawValue).find(passt) ?? ''; } catch { det = null; }
    if (!t && (!det || i % 3 === 0)) { const f = Math.min(1, (i % 2 ? 900 : 640) / Math.max(F.videoWidth, F.videoHeight)); c.width = F.videoWidth * f; c.height = F.videoHeight * f; g.drawImage(F, 0, 0, c.width, c.height); const b = g.getImageData(0, 0, c.width, c.height); t = jsQR(b.data, c.width, c.height, { inversionAttempts: 'dontInvert' })?.data ?? ''; } return passt(t) ? t : ''; };
}
export type Stufe = 'kamera' | 'erlaube' | 'warte' | 'verbinde' | 'geduld' | 'tippen' | 'da' | 'keine-kamera' | 'fehler' | 'alt';
export class Funk {
  handys: Handy[] = []; private strom: MediaStream | null = null; private l: Leitung | null = null; private lauf = 0; private vorn = true; private letzte: RTCPeerConnection | null = null;
  befund = () => this.letzte && this.letzte.signalingState !== 'closed' ? befund(this.letzte, 'Tablet') : Promise.resolve('');
  /** los: gehört zur laufenden Kopplung; sagt, was gerade passiert */
  constructor(private film: HTMLVideoElement, private sag: (s: Stufe, svg?: string) => void) {}
  static geht = () => self === top && isSecureContext && !!navigator.mediaDevices?.getUserMedia && 'RTCPeerConnection' in window;
  tick() { const t = performance.now(); for (const h of this.handys) h.tick(t); }
  get da() { return this.handys.filter(h => h.connected); }
  private melde = (h: Handy, da: boolean) => { const e = new Event(da ? 'gamepadconnected' : 'gamepaddisconnected') as any; e.gamepad = h; dispatchEvent(e); };
  private async kamera() { this.strom?.getTracks().forEach(t => t.stop()); this.strom = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: this.vorn ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 960 } } }); }
  private async zeigFilm() { this.film.srcObject = this.strom; this.film.classList.toggle('vorn', this.vorn); await this.film.play().catch(() => {}); }
  async drehen() { const n = this.lauf; this.vorn = !this.vorn; try { await this.kamera(); } catch { this.vorn = !this.vorn; try { await this.kamera(); } catch { if (n === this.lauf) this.sag('keine-kamera'); return; } } if (n !== this.lauf) return this.aus(); await this.zeigFilm(); }
  /** Kopplung beginnen. Erst die Kamera: mit ihrer Erlaubnis nennt der Browser auch die echte Adresse im WLAN */
  async start(adresse: string) {
    this.stopp(); const n = ++this.lauf; this.sag('kamera'); try { await this.kamera(); } catch { if (n === this.lauf) this.sag('keine-kamera'); return; } if (n !== this.lauf) return this.aus();
    const l = this.l = leitung(); this.letzte = l.pc; let sdp: string, code: string; try { sdp = await beschreiben(l.pc); code = packen(sdp, 0); } catch { if (n === this.lauf) { this.stopp(); this.sag('fehler'); } return; } if (n !== this.lauf) return;
    if (await netz() === 'prompt') { this.sag('erlaube'); await fragen(sdp); if (n !== this.lauf) return; }
    this.sag('warte', qr(adresse + '#', code)); await this.zeigFilm(); const antwort = await this.suchen(n, marke(sdp)); if (!antwort || n !== this.lauf) return; this.sag(antwort.kand.length ? 'verbinde' : 'tippen'); this.aus();
    const alt = this.handys.findIndex(h => !h.connected), index = alt >= 0 ? this.handys[alt].index : 100 + this.handys.length, h = new Handy(index, l, this.melde); if (alt >= 0) { this.handys[alt].schluss(); this.handys[alt] = h; } else this.handys.push(h); this.l = null;
    try { await l.pc.setRemoteDescription({ type: 'answer', sdp: antwort.sdp }); dranbleiben(l.pc, antwort.kand); } catch {} for (let i = 0; i < (antwort.kand.length ? 450 : 900) && !h.connected; i++) { await new Promise(r => setTimeout(r, 100)); if (n !== this.lauf) return; if (i === 60 && antwort.kand.length) this.sag('geduld'); } this.sag(h.connected ? 'da' : 'fehler');
  }
  /** Kamerabild absuchen, bis der Code vom Handy darin steht */
  private async suchen(n: number, zu: number) {
    const lies = leser(this.film, q => /^\d{120,}$/.test(q)); let warn = '';
    while (n === this.lauf) { await new Promise(r => setTimeout(r, 90)); const t = await lies(), a = t && n === this.lauf ? auspacken(t, 'answer') : null; if (a && a.zu === zu) return a; if (a && warn !== t) { warn = t; this.sag('alt'); } } return null;
  }
  private aus() { this.strom?.getTracks().forEach(t => t.stop()); this.strom = null; this.film.srcObject = null; }
  /** Kopplung abbrechen; verbundene Handys bleiben */
  stopp() { this.lauf++; this.aus(); this.l?.pc.close(); this.l = null; }
}
