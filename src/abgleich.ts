// Liga und Turnier auf mehreren Geräten: beides liegt als eine nicht gelistete Notiz (Gist) im GitHub-Konto. Jede Fassung trägt eine Kennung; so ist klar, ob hier, dort oder an beiden Stellen weitergespielt wurde.
// Rechnet und funkt nur; wann etwas übernommen werden darf, entscheidet main.ts.
import { leser } from './handy';
/** Rohtexte aus dem Speicher: Tabelle bzw. Turnierbaum, Team dazu, angefangenes Spiel */
export interface Daten { liga: string | null; team: string | null; spiel: string | null }
export type Fach = 'liga' | 'cup'; export const FAECHER: Fach[] = ['liga', 'cup'];
interface Fassung { rev: string; zeit: number; daten: Daten }
/** k = Schlüssel, g = Notiz, s = zuletzt gemeinsamer Stand je Fach */
interface Merk { k: string; g: string; s: Record<Fach, { rev: string; basis: string }>; zeit: number }
const frischS = (): Merk['s'] => ({ liga: { rev: '', basis: '' }, cup: { rev: '', basis: '' } });
export type Zustand = 'aus' | 'laeuft' | 'gut' | 'offline' | 'schluessel' | 'rechte' | 'fehler' | 'streit' | 'wartet';
const DATEI: Record<Fach, string> = { liga: 'bolzplatz-kick-liga.json', cup: 'bolzplatz-kick-turnier.json' }, API = 'https://api.github.com/gists', PLATZ = 'kk-abgleich', VORN = 'BOLZPLATZ-ABGLEICH:';
export const HOLEN = 'https://github.com/settings/personal-access-tokens/new?name=Bolzplatz-Kick&description=Spielstand+auf+allen+Ger%C3%A4ten&expires_in=none&gists=write';
const istSchluessel = (k: string) => /^(github_pat_|ghp_)[A-Za-z0-9_]{20,250}$/.test(k), text = (v: unknown) => typeof v === 'string' && v.length < 2e5 ? v : null;
class Nein extends Error { constructor(readonly art: Zustand, readonly code = 0) { super(art); } }
export class Abgleich {
  private c: Merk | null = null; zustand: Zustand = 'aus'; private streitig: Partial<Record<Fach, Fassung>> = {}; private lauf: Promise<void> | null = null; private neu = ''; private neuSeit = 0; private war: (Fassung & { fach: Fach }) | null = null; private zuletzt = -1e9; private pause = 0;
  /** an beiden Stellen weitergespielt: das erste strittige Fach mit dem Stand von dort */
  get dort() { const F = FAECHER.find(f => this.streitig[f]); if (!F) return this.war = null; const s = this.streitig[F]!; return this.war?.fach === F && this.war.rev === s.rev ? this.war : this.war = { ...s, fach: F }; }
  /** lies = Stand hier, setz = Stand von dort übernehmen (falsch: gerade nicht), leer = noch nichts gespielt, misch = gewählter Stand samt dem, was vom anderen bleibt, sag = Anzeige auffrischen */
  constructor(private lies: (F: Fach) => Daten, private setz: (F: Fach, d: Daten) => boolean, private leer: (F: Fach, d: Daten) => boolean, private misch: (F: Fach, d: Daten, anderer: Daten) => Daten, private sag: () => void) {
    try { const c = JSON.parse(localStorage.getItem(PLATZ) ?? 'null'); if (c && istSchluessel(c.k) && typeof c.g === 'string') { const s = frischS(); for (const F of FAECHER) { const q = c.s?.[F] ?? (F === 'liga' ? c : null); /* vorher lag nur die Liga hier */ if (q) s[F] = { rev: String(q.rev ?? ''), basis: String(q.basis ?? '') }; } this.c = { k: c.k, g: c.g, s, zeit: +c.zeit || 0 }; this.zustand = 'gut'; } } catch {}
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
    await this.lauf; this.c = { k, g, s: frischS(), zeit: 0 }; this.streitig = {}; await this.los(); if (['schluessel', 'rechte', 'offline', 'fehler'].includes(this.zustand)) { const z = this.zustand; this.c = null; this.ablegen(); this.zeige(z); return false; } return true;
  }
  aus() { this.c = null; this.streitig = {}; this.ablegen(); this.zeige('aus'); }
  /** jetzt abgleichen; läuft schon einer, zählt der */
  los() { if (!this.c) return Promise.resolve(); return this.lauf ??= this.einmal().finally(() => { this.lauf = null; }); }
  /** jede Sekunde: lade = hier darf gerade abgeglichen werden, ruhig = im Menü */
  tick(lade: boolean, ruhig: boolean) {
    if (!this.c || !lade || this.lauf || this.dort || this.zustand === 'schluessel' || this.zustand === 'rechte') return; const t = performance.now(); if (t < this.pause) return; const H = FAECHER.map(F => JSON.stringify(this.lies(F))), h = H.join(); if (h !== this.neu) { this.neu = h; this.neuSeit = t; }
    const seit = t - this.zuletzt; if (H.some((q, i) => q !== this.c!.s[FAECHER[i]].basis) && (ruhig ? t - this.neuSeit > 1500 : seit > 90000) || ruhig && seit > 60000 || ruhig && seit > 8000 && this.zustand === 'wartet') void this.los();
  }
  private async frage(weg: string, methode = 'GET', inhalt?: object) {
    const body = inhalt && JSON.stringify(inhalt); let r: Response; try { r = await fetch(API + weg, { method: methode, cache: 'no-store', referrerPolicy: 'no-referrer', keepalive: !!body && document.hidden && body.length < 5e4, signal: AbortSignal.timeout(12000), body, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + this.c!.k, ...(body ? { 'Content-Type': 'application/json' } : {}) } }); } catch { throw new Nein('offline'); }
    if (r.ok) return r.json(); throw new Nein(r.status === 401 ? 'schluessel' : r.status === 403 && r.headers.get('x-ratelimit-remaining') !== '0' && !r.headers.get('retry-after') ? 'rechte' : 'fehler', r.status);
  }
  /** Notiz lesen; null = es gibt noch keine */
  private async holen(): Promise<Partial<Record<Fach, Fassung>> | null> {
    const c = this.c!; if (!c.g) { const L = await this.frage('?per_page=100') as any[]; c.g = L.find(q => q?.files?.[DATEI.liga])?.id ?? ''; if (!c.g) return null; }
    let q: any; try { q = await this.frage('/' + c.g); } catch (e) { if (e instanceof Nein && e.code === 404) { c.g = ''; c.s = frischS(); return null; } throw e; }
    const o: Partial<Record<Fach, Fassung>> = {}; for (const F of FAECHER) { const t = q?.files?.[DATEI[F]]; if (!t) continue; try { const f = JSON.parse(t.content), d = f.daten; if (f.v !== 1 || typeof f.rev !== 'string' || !d) throw 0; o[F] = { rev: f.rev, zeit: +f.zeit || 0, daten: { liga: text(d.liga), team: text(d.team), spiel: text(d.spiel) } }; } catch { throw new Nein('fehler'); } } return o;
  }
  private async hoch(L: Partial<Record<Fach, Daten>>) {
    const c = this.c!, files: Record<string, { content: string }> = {}, revs: Partial<Record<Fach, string>> = {}; for (const F of FAECHER) if (L[F]) { const rev = revs[F] = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''); files[DATEI[F]] = { content: JSON.stringify({ v: 1, rev, zeit: Date.now(), daten: L[F] }, null, 1) }; }
    if (c.g) await this.frage('/' + c.g, 'PATCH', { files }); else c.g = (await this.frage('', 'POST', { description: 'Bolzplatz-Kick: Spielstand (wird vom Spiel geschrieben)', public: false, files })).id; for (const F of FAECHER) if (L[F]) this.gleich(c, F, revs[F]!, L[F]!);
  }
  private gleich(c: Merk, F: Fach, rev: string, d: Daten) { c.s[F] = { rev, basis: JSON.stringify(d) }; }
  /** Liga und Turnier werden einzeln verglichen: wer hier das eine und dort das andere spielt, wird nichts gefragt */
  private async einmal() {
    const c = this.c!; this.zeige('laeuft'); try {
      const alle = await this.holen(); if (this.c !== c) return; const L: Partial<Record<Fach, Daten>> = {}; let wartet = false; this.streitig = {};
      for (const F of FAECHER) { const dort = alle?.[F], hier = this.lies(F), h = JSON.stringify(hier), m = c.s[F];
        if (!dort) L[F] = hier; else if (dort.rev === m.rev) { if (h !== m.basis) L[F] = hier; } else if (JSON.stringify(dort.daten) === h) this.gleich(c, F, dort.rev, hier);
        else if (h === m.basis || this.leer(F, hier)) { if (this.setz(F, dort.daten)) this.gleich(c, F, dort.rev, this.lies(F)); else wartet = true; } else if (this.leer(F, dort.daten)) L[F] = hier; else this.streitig[F] = dort; }
      if (Object.keys(L).length) await this.hoch(L); if (this.c !== c) return; this.zuletzt = performance.now(); if (!wartet && !this.dort) c.zeit = Date.now(); this.ablegen(); this.zeige(this.dort ? 'streit' : wartet ? 'wartet' : 'gut');
    } catch (e) { if (this.c !== c) return; this.ablegen(); this.pause = performance.now() + 30000; this.zeige(e instanceof Nein ? e.art : 'fehler'); }
  }
  /** Entscheidung, wenn an beiden Stellen gespielt wurde; was sich zusammenlegen lässt (Pokale), bleibt von beiden */
  async waehle(hier: boolean) {
    const d = this.dort, c = this.c; if (!d || !c) return; await this.lauf; if (this.c !== c || this.dort !== d && this.streitig[d.fach]?.rev !== d.rev) return; const F = d.fach, mein = this.lies(F);
    if (!this.setz(F, hier ? this.misch(F, mein, d.daten) : this.misch(F, d.daten, mein))) return; this.gleich(c, F, d.rev, d.daten); delete this.streitig[F]; this.pause = 0; this.ablegen(); await this.los();
  }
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
