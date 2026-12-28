// Liga-Stand auf mehreren Geräten: liegt als eine nicht gelistete Notiz (Gist) im GitHub-Konto. Jede Fassung trägt eine Kennung; so ist klar, ob hier, dort oder an beiden Stellen weitergespielt wurde.
// Rechnet und funkt nur; wann etwas übernommen werden darf, entscheidet main.ts.
import { leser } from './handy';
/** Rohtexte aus dem Speicher: Tabelle, Liga-Team, angefangenes Spiel */
export interface Daten { liga: string | null; team: string | null; spiel: string | null }
interface Fassung { rev: string; zeit: number; daten: Daten }
/** k = Schlüssel, g = Notiz, rev/basis = zuletzt gemeinsamer Stand */
interface Merk { k: string; g: string; rev: string; basis: string; zeit: number }
export type Zustand = 'aus' | 'laeuft' | 'gut' | 'offline' | 'schluessel' | 'rechte' | 'fehler' | 'streit' | 'wartet';
const DATEI = 'bolzplatz-kick-liga.json', API = 'https://api.github.com/gists', PLATZ = 'kk-abgleich', VORN = 'BOLZPLATZ-ABGLEICH:';
export const HOLEN = 'https://github.com/settings/personal-access-tokens/new?name=Bolzplatz-Kick&description=Liga-Stand+auf+allen+Ger%C3%A4ten&expires_in=none&gists=write';
const istSchluessel = (k: string) => /^(github_pat_|ghp_)[A-Za-z0-9_]{20,250}$/.test(k), text = (v: unknown) => typeof v === 'string' && v.length < 2e5 ? v : null;
class Nein extends Error { constructor(readonly art: Zustand, readonly code = 0) { super(art); } }
export class Abgleich {
  private c: Merk | null = null; zustand: Zustand = 'aus'; /** an beiden Stellen weitergespielt: der Stand von dort */ dort: Fassung | null = null; private lauf: Promise<void> | null = null; private neu = ''; private neuSeit = 0; private zuletzt = -1e9; private pause = 0;
  /** lies = Stand hier, setz = Stand von dort übernehmen (falsch: gerade nicht), leer = noch nichts gespielt, sag = Anzeige auffrischen */
  constructor(private lies: () => Daten, private setz: (d: Daten) => boolean, private leer: (d: Daten) => boolean, private sag: () => void) {
    try { const c = JSON.parse(localStorage.getItem(PLATZ) ?? 'null'); if (c && istSchluessel(c.k) && typeof c.g === 'string') { this.c = { k: c.k, g: c.g, rev: String(c.rev ?? ''), basis: String(c.basis ?? ''), zeit: +c.zeit || 0 }; this.zustand = 'gut'; } } catch {}
  }
  get an() { return !!this.c; } get zeit() { return this.c?.zeit ?? 0; } /** Millisekunden seit dem letzten geglückten Abgleich */ get alter() { return performance.now() - this.zuletzt; }
  /** für den QR-Code, mit dem ein zweites Gerät dazukommt */
  get code() { return this.c?.g ? `${VORN}${this.c.k}:${this.c.g}` : ''; }
  static istCode = (t: string) => t.startsWith(VORN);
  private ablegen() { try { this.c ? localStorage.setItem(PLATZ, JSON.stringify(this.c)) : localStorage.removeItem(PLATZ); } catch {} }
  private zeige(z: Zustand) { this.zustand = z; this.sag(); }
  /** Einschalten mit dem Schlüssel allein oder mit dem Code vom anderen Gerät */
  async ein(eingabe: string) {
    const t = eingabe.trim(), [k, g = ''] = (Abgleich.istCode(t) ? t.slice(VORN.length) : t).split(':'); if (!istSchluessel(k) || !/^[0-9a-f]{0,64}$/i.test(g)) { this.zustand = 'schluessel'; this.sag(); return false; }
    await this.lauf; this.c = { k, g, rev: '', basis: '', zeit: 0 }; this.dort = null; await this.los(); if (['schluessel', 'rechte', 'offline', 'fehler'].includes(this.zustand)) { const z = this.zustand; this.c = null; this.ablegen(); this.zeige(z); return false; } return true;
  }
  aus() { this.c = null; this.dort = null; this.ablegen(); this.zeige('aus'); }
  /** jetzt abgleichen; läuft schon einer, zählt der */
  los() { if (!this.c) return Promise.resolve(); return this.lauf ??= this.einmal().finally(() => { this.lauf = null; }); }
  /** jede Sekunde: lade = hier darf gerade abgeglichen werden, ruhig = im Menü */
  tick(lade: boolean, ruhig: boolean) {
    if (!this.c || !lade || this.lauf || this.dort || this.zustand === 'schluessel' || this.zustand === 'rechte') return; const t = performance.now(); if (t < this.pause) return; const h = JSON.stringify(this.lies()); if (h !== this.neu) { this.neu = h; this.neuSeit = t; }
    const seit = t - this.zuletzt; if (h !== this.c.basis && (ruhig ? t - this.neuSeit > 1500 : seit > 90000) || ruhig && seit > 60000 || ruhig && seit > 8000 && this.zustand === 'wartet') void this.los();
  }
  private async frage(weg: string, methode = 'GET', inhalt?: object) {
    const body = inhalt && JSON.stringify(inhalt); let r: Response; try { r = await fetch(API + weg, { method: methode, cache: 'no-store', referrerPolicy: 'no-referrer', keepalive: !!body && document.hidden && body.length < 5e4, signal: AbortSignal.timeout(12000), body, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + this.c!.k, ...(body ? { 'Content-Type': 'application/json' } : {}) } }); } catch { throw new Nein('offline'); }
    if (r.ok) return r.json(); throw new Nein(r.status === 401 ? 'schluessel' : r.status === 403 && r.headers.get('x-ratelimit-remaining') !== '0' && !r.headers.get('retry-after') ? 'rechte' : 'fehler', r.status);
  }
  private async holen(): Promise<Fassung | null> {
    const c = this.c!; if (!c.g) { const L = await this.frage('?per_page=100') as any[]; c.g = L.find(q => q?.files?.[DATEI])?.id ?? ''; if (!c.g) return null; }
    let q: any; try { q = await this.frage('/' + c.g); } catch (e) { if (e instanceof Nein && e.code === 404) { c.g = c.rev = c.basis = ''; return null; } throw e; }
    try { const f = JSON.parse(q.files[DATEI].content), d = f.daten; if (f.v === 1 && typeof f.rev === 'string' && d) return { rev: f.rev, zeit: +f.zeit || 0, daten: { liga: text(d.liga), team: text(d.team), spiel: text(d.spiel) } }; } catch {} throw new Nein('fehler');
  }
  private async hoch(d: Daten) {
    const c = this.c!, rev = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''), files = { [DATEI]: { content: JSON.stringify({ v: 1, rev, zeit: Date.now(), daten: d }, null, 1) } };
    if (c.g) await this.frage('/' + c.g, 'PATCH', { files }); else c.g = (await this.frage('', 'POST', { description: 'Bolzplatz-Kick: Liga-Stand (wird vom Spiel geschrieben)', public: false, files })).id; this.gleich(rev, d);
  }
  private gleich(rev: string, d: Daten) { const c = this.c!; c.rev = rev; c.basis = JSON.stringify(d); }
  private async einmal() {
    const c = this.c!; this.zeige('laeuft'); try {
      const dort = await this.holen(); if (this.c !== c) return; const hier = this.lies(), h = JSON.stringify(hier); this.dort = null;
      if (!dort) await this.hoch(hier); else if (dort.rev === c.rev) { if (h !== c.basis) await this.hoch(hier); } else if (JSON.stringify(dort.daten) === h) this.gleich(dort.rev, hier);
      else if (h === c.basis || this.leer(hier)) { if (!this.setz(dort.daten)) { this.zuletzt = performance.now(); return this.zeige('wartet'); } this.gleich(dort.rev, this.lies()); }
      else if (this.leer(dort.daten)) await this.hoch(hier); else { this.dort = dort; this.ablegen(); return this.zeige('streit'); }
      if (this.c !== c) return; c.zeit = Date.now(); this.zuletzt = performance.now(); this.ablegen(); this.zeige('gut');
    } catch (e) { if (this.c !== c) return; this.pause = performance.now() + 30000; this.zeige(e instanceof Nein ? e.art : 'fehler'); }
  }
  /** Entscheidung, wenn an beiden Stellen gespielt wurde */
  async waehle(hier: boolean) { const d = this.dort, c = this.c; if (!d || !c) return; if (hier) { c.rev = d.rev; c.basis = ''; } else { if (!this.setz(d.daten)) return; this.gleich(d.rev, this.lies()); } this.dort = null; this.pause = 0; this.ablegen(); await this.los(); }
  /** wieder online oder von Hand: nicht länger warten */
  wach() { this.pause = 0; }
}
/** Zweites Gerät: liest den Code des ersten mit der Kamera */
export class Scanner {
  private strom: MediaStream | null = null; private lauf = 0; private vorn = false; constructor(private film: HTMLVideoElement) {}
  static geht = () => isSecureContext && !!navigator.mediaDevices?.getUserMedia;
  private async kamera() { this.strom?.getTracks().forEach(t => t.stop()); this.strom = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: this.vorn ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 960 } } }); this.film.srcObject = this.strom; this.film.classList.toggle('vorn', this.vorn); await this.film.play().catch(() => {}); }
  /** null = abgebrochen; wirft, wenn es keine Kamera gibt */
  async los() { this.stopp(); const n = this.lauf; await this.kamera(); if (n !== this.lauf) { this.strom?.getTracks().forEach(t => t.stop()); return null; } const lies = leser(this.film, Abgleich.istCode); while (n === this.lauf) { await new Promise(r => setTimeout(r, 90)); const t = await lies(); if (t && n === this.lauf) { this.stopp(); return t; } } return null; }
  async drehen() { this.vorn = !this.vorn; try { await this.kamera(); } catch { this.vorn = !this.vorn; await this.kamera().catch(() => {}); } }
  stopp() { this.lauf++; this.strom?.getTracks().forEach(t => t.stop()); this.strom = null; this.film.srcObject = null; }
}
