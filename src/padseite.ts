// Handys als Gamepads, Seite Handy: Code vom Tablet lesen (steht in der Adresse), Antwort zeigen, danach Stick und Knöpfe.
import { Daumen } from './input'; import { KNOEPFE, LANG, auspacken, befund, erreicht, netz, beschreiben, dranbleiben, fragen, leitung, marke, packen, qr, type Bild, type Leitung, type Post } from './funk';
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T, zeig = (s: 'start' | 'frage' | 'code' | 'pad') => { for (const q of ['start', 'frage', 'code', 'pad']) $('#' + q).hidden = q !== s; };
const PLATZ = ['thru', 'dash', 'high', 'chip', 'trick', 'pass', 'shoot'], runter = new Map<string, number>(), zahl = KNOEPFE.map(() => 0); let bild: Bild | null = null, frisch = 0, senden = () => {}, an = false, wach: WakeLockSentinel | null = null;
const st = new Daumen($('#stick'), $('#knob'), $('#zone'), () => {}); let x = 0, z = 0, weit = false;
const druck = (b: string, k: number) => { runter.set(b, k); zahl[k] = zahl[k] + 1 & 255; $(`[data-b=${b}]`).classList.add('down'); senden(); }, los = (b: string) => { if (!runter.delete(b)) return; $(`[data-b=${b}]`).classList.remove('down'); senden(); };
for (const e of document.querySelectorAll<HTMLElement>('[data-b]')) { const b = e.dataset.b!; e.addEventListener('pointerdown', q => { q.preventDefault(); try { e.setPointerCapture(q.pointerId); } catch {} const k = b === 'start' ? 9 : bild?.w[b]?.[2]; if (k === undefined || (b === 'shoot' || b === 'high') && performance.now() < frisch) return; druck(b, k); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(t, () => los(b)); }
$('#zone').addEventListener('pointermove', () => pruef()); for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture']) $('#zone').addEventListener(t, () => pruef());
const pruef = () => { if (st.x !== x || st.z !== z || st.weit !== weit) { x = st.x; z = st.z; weit = st.weit; $('#stick').classList.toggle('weit', weit && bild?.l === 'ball'); senden(); } };
function malen(b: Bild) { // andere Lage: Wörter tauschen; ändert ein Knopf seine Taste, zählt der liegende Finger nicht weiter
  const alt = bild; bild = b; if ((b.l === 'ball' || b.l === 'tor') && alt?.l === 'abw') frisch = performance.now() + 250; document.body.dataset.l = b.l; $('#btn').dataset.lage = b.l; text('#wer', b.n); document.body.style.setProperty('--f', /^#[0-9a-f]{6}$/i.test(b.f) ? b.f : '#ffc931'); $('[data-b=trick]').classList.toggle('hot', !!b.hot);
  for (const p of PLATZ) { const q = b.w[p], e = $(`[data-b=${p}]`); if (runter.has(p) && runter.get(p) !== q?.[2]) los(p); e.classList.toggle('aus', !q); if (!q) continue; const s = document.createElement('span'); s.textContent = q[0]; s.style.setProperty('--n', '' + q[0].length); const k = document.createElement('small'); k.textContent = q[1]; e.replaceChildren(s, ...(q[1] ? [k] : [])); }
}
const text = (s: string, t: string) => { const e = $(s); if (e.textContent !== t) e.textContent = t; };
const wecken = async () => { try { if (!wach || wach.released) wach = await navigator.wakeLock.request('screen'); } catch {} };
const gross = async () => { void wecken(); if (!an || document.fullscreenElement) return; try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await (screen.orientation as any).lock?.('landscape'); } catch {} }; addEventListener('pointerup', () => void gross(), true); addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (!document.hidden) void wecken(); });

async function verbinden() {
  const ziffern = location.hash.slice(1); if (!ziffern) return zeig('start'); const o = auspacken(ziffern, 'offer'); if (!o || !('RTCPeerConnection' in window)) { text('#st', o ? 'Dieser Browser kann das leider nicht. Öffne den Link in Chrome oder Samsung Internet.' : 'Der Code ist unvollständig. Scanne ihn bitte noch einmal vom Tablet.'); return zeig('start'); }
  history.replaceState(null, '', location.pathname); if (/Firefox\//.test(navigator.userAgent)) return fuchsWahl(o, ziffern); const l = leitung(); let sdp: string; try { await l.pc.setRemoteDescription({ type: 'offer', sdp: o.sdp }); sdp = await beschreiben(l.pc); $('#qr').innerHTML = qr('', packen(sdp, marke(o.sdp))); } catch { text('#st', 'Kein WLAN gefunden. Verbinde das Handy mit demselben WLAN wie das Tablet und scanne noch einmal.'); return zeig('start'); }
  void wecken(); let weiter = false; $('#fw').onclick = () => { weiter = true; }; $('#fb').onclick = () => { for (const candidate of o.kand) l.pc.addIceCandidate({ candidate: candidate.replace(/^candidate:\S+/, () => 'candidate:' + (1 + (Math.random() * 1e9 | 0))), sdpMid: '0' }).catch(() => {}); };
  let gefragt = false; const frage = () => fragen(sdp + o.kand.join('\n')).then(() => { gefragt = true; }), f0 = $('#fb').onclick as () => void; $('#fb').onclick = () => { f0(); void frage(); };
  // Ohne Erlaubnis fürs lokale Netzwerk sucht der Browser gar nicht erst: die klären, dann den Code zeigen
  for (let i = 0; i < 25 && !erreicht(l.pc); i++) await new Promise(r => setTimeout(r, 100));
  // Auch wenn es über IPv6 schon klappt: das allein trägt nicht in jedem WLAN. Fragt der Browser aber gar nicht, geht es weiter
  if (await netz() === 'prompt') void frage();
  for (let i = 0; !weiter; i++) {
    const k = await netz(); if (erreicht(l.pc) && (k !== 'prompt' || gefragt)) break; if (k !== 'prompt' && k !== 'denied') { if (i) { $('#fb').click(); for (let j = 0; j < 30 && !erreicht(l.pc); j++) await new Promise(r => setTimeout(r, 100)); } break; }
    text('#ft', k === 'prompt' && gefragt ? 'Kam keine Frage? Tippe oben neben der Adresse auf das Symbol, dann auf Berechtigungen, und erlaube „Lokales Netzwerk“. Gibt es das dort nicht, tippe auf „Trotzdem weiter“.' : k === 'prompt' ? 'Das Handy muss Geräte im lokalen Netzwerk finden dürfen, sonst erreicht es dein Tablet nicht. Tippe bei der Frage auf „Zulassen“.' : 'Der Browser sperrt das lokale Netzwerk. Tippe oben neben der Adresse auf das Symbol, dann auf Berechtigungen, und erlaube „Lokales Netzwerk“. Danach geht es hier von selbst weiter.'); $('#fb').hidden = k !== 'prompt'; zeig('frage'); await new Promise(r => setTimeout(r, 300));
  }
  zeig('code'); dranbleiben(l.pc, o.kand); const seit = performance.now(), info = setInterval(async () => { if (an) return clearInterval(info); if (performance.now() - seit > (erreicht(l.pc) ? 25000 : 4000)) text('#pi', await befund(l.pc, 'Handy')); }, 2000); lauschen(l);
}
/** Firefox: gibt für immer auf, wenn 11 Sekunden lang nichts zurückkommt, und fragt bei dieser Art Verbindung nicht zuverlässig nach dem lokalen Netzwerk. Darum erst Chrome anbieten, sonst vorher fragen und erst auf Tippen suchen */
async function fuchsWahl(o: Angebot, ziffern: string) {
  if (/Android/.test(navigator.userAgent)) {
    text('#fh', 'Lieber mit Chrome'); text('#ft', 'Du bist gerade in Firefox. In Chrome klappt die Verbindung zuverlässiger, und nur dort vibriert das Handy mit.'); text('#fb', 'In Chrome öffnen'); text('#fw', 'Mit Firefox weiter'); zeig('frage');
    $('#fb').onclick = () => { location.href = `intent://${location.host}${location.pathname}#${ziffern}#Intent;scheme=https;package=com.android.chrome;end`; }; await new Promise<void>(r => { $('#fw').onclick = () => r(); });
    await fragen(o.kand.join('\n')); // jetzt und nicht mitten im Verbinden
  } return fuchs(o);
}
type Angebot = NonNullable<ReturnType<typeof auspacken>>;
async function fuchs(o: Angebot, nochmal = false): Promise<void> {
  const l = leitung(); let a: RTCSessionDescriptionInit; try { await l.pc.setRemoteDescription({ type: 'offer', sdp: o.sdp }); a = await l.pc.createAnswer(); $('#qr').innerHTML = qr('', packen(a.sdp!, marke(o.sdp), true)); } catch { text('#st', 'Firefox konnte den Code nicht lesen. Öffne den Link in Chrome.'); return zeig('start'); }
  const v = $<HTMLButtonElement>('#cv'); v.hidden = false; v.disabled = false; text('#cv', 'Verbinden'); text('#cp', nochmal ? 'Das hat noch nicht geklappt. Tippe am Tablet auf „Noch einmal“ und scanne neu. Falls es noch auf den Code wartet: Halte ihn vor die Kamera und tippe erst dann auf „Verbinden“.' : 'Halte diesen Code vor die Kamera vom Tablet. Sobald es „Code erkannt“ sagt, tippe hier auf „Verbinden“. Fragt Firefox nach dem lokalen Netzwerk, wähle „Zulassen“.');
  zeig('code'); void wecken(); lauschen(l); let los = false; v.onclick = () => { if (los) return; los = true; v.disabled = true; text('#cv', 'Verbinde …'); void l.pc.setLocalDescription(a); };
  l.pc.addEventListener('iceconnectionstatechange', async () => { if (l.pc.iceConnectionState !== 'failed') return; const war = an; if (!war) text('#pi', await befund(l.pc, 'Handy')); l.pc.close(); if (war) schluss(); else void fuchs(o, true); });
}
const schluss = () => { an = false; text('#st', 'Die Verbindung ist beendet. Tippe am Tablet auf „Handy als Gamepad“ und scanne noch einmal.'); zeig('start'); };
/** Ab hier gleich für alle Browser: Knöpfe senden, Bilder und Vibration empfangen */
let takt = 0; function lauschen(l: Leitung) {
  let nr = 0, stumm = 0, letzte = 0;
  const raus = (tschuess = false) => { if (l.hin.readyState !== 'open' || l.hin.bufferedAmount > 2000) return; const d = new Uint8Array(LANG); nr = nr + 1 & 65535; let m = 0; if (!document.hidden) for (const k of runter.values()) m |= 1 << k; d.set([nr >> 8, nr & 255, Math.round(x * 127) & 255, Math.round(z * 127) & 255, +weit | (tschuess ? 2 : 0), m >> 8, m & 255, ...zahl]); try { l.hin.send(d); } catch {} letzte = performance.now(); };
  senden = () => raus(document.hidden); clearInterval(takt); takt = window.setInterval(() => { pruef(); if (performance.now() - letzte > 40) raus(document.hidden); if (an) { const weg = performance.now() - stumm > 3500; document.body.classList.toggle('stumm', weg); } }, 50);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { for (const b of [...runter.keys()]) los(b); st.los(); x = z = 0; weit = false; } raus(document.hidden); }); addEventListener('pagehide', () => raus(true));
  l.hin.onopen = () => { an = true; stumm = performance.now(); zeig('pad'); raus(); navigator.vibrate?.(60); }; l.hin.onclose = () => { if (an) schluss(); };
  l.post.onmessage = e => { stumm = performance.now(); let p: Post; try { p = JSON.parse(e.data); } catch { return; } if (p.t !== undefined) { try { l.post.send(JSON.stringify({ t: p.t })); } catch {} } if (p.v) try { navigator.vibrate?.(Math.min(400, p.v)); } catch {} if (p.b) malen(p.b); };
  addEventListener('beforeunload', e => { if (an) e.preventDefault(); });
}
addEventListener('hashchange', () => location.reload()); void verbinden();
if ((window as any).__pause) (window as any).__p = { get bild() { return bild; }, runter, st };
