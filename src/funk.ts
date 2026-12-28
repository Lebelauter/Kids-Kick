// Verbindung Handy ↔ Tablet ohne fremden Dienst: WebRTC im eigenen WLAN. Die Verbindungsdaten passen als Ziffern in je einen QR-Code.
import qrcode from 'qrcode-generator';
/** Knopfstand vom Handy: lfd. Nummer (2), Stick x und z, Schalter (1 = weit, 2 = Tschüss), gehaltene Knöpfe (2), Druckzähler je Knopf */
export const KNOEPFE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const, LANG = 7 + KNOEPFE.length;
/** Was das Handy zeigen soll: l = Lage, w = je Knopf Wort, Beiwort und Nummer der Taste */
export type Bild = { l: string; w: Record<string, [string, string, number]>; n: string; f: string; hot?: boolean };
export type Post = { b?: Bild; v?: number; t?: number };
export interface Leitung { pc: RTCPeerConnection; /** schnell, darf verlieren */ hin: RTCDataChannel; /** sicher */ post: RTCDataChannel }
export function leitung(): Leitung { const pc = new RTCPeerConnection(), hin = pc.createDataChannel('knopf', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 }), post = pc.createDataChannel('post', { negotiated: true, id: 1 }); hin.binaryType = 'arraybuffer'; pc.addEventListener('iceconnectionstatechange', () => { if (erreicht(pc)) mal.add(pc); }); return { pc, hin, post }; }

const B64 = /^[A-Za-z0-9+/]+$/, zuB = (s: string) => [...atob(s)].map(c => c.charCodeAt(0)), vonB = (b: number[]) => btoa(String.fromCharCode(...b));
/** Prüfzahl eines Angebots: die Antwort muss zum gezeigten Code gehören */
export const marke = (sdp: string) => { let h = 7; for (const c of /a=ice-ufrag:(\S+)/.exec(sdp)?.[1] ?? '') h = h * 31 + c.charCodeAt(0) & 255; return h; };
/** IPv6 als 16 Bytes; Adressen, die nur auf einem Kabel gelten, taugen nicht */
const lang6 = (a: string) => { if (/^fe[89ab]|^::1?$|\./i.test(a)) return null; const [l, r] = a.split('::').map(t => t ? t.split(':') : []), g = r ? [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill('0'), ...r] : l; return g.length === 8 ? g.flatMap(h => { const v = parseInt(h, 16); return [v >> 8, v & 255]; }) : null; };
/** Verbindungsdaten → Ziffernfolge */
export function packen(sdp: string, zu: number, ohne = false) {
  const f = (r: RegExp) => r.exec(sdp)?.[1] ?? '', u = f(/a=ice-ufrag:(\S+)/), p = f(/a=ice-pwd:(\S+)/), kurz = u.length === 4 && p.length === 24 && B64.test(u + p), text = (s: string) => [s.length, ...[...s].map(c => c.charCodeAt(0))], out = [kurz ? 17 : 16, zu, ...(kurz ? [...zuB(u), ...zuB(p)] : [...text(u), ...text(p)]), ...f(/a=fingerprint:sha-256 (\S+)/i).split(':').map(h => parseInt(h, 16))]; let n = 0, sechs = 0;
  for (const [, ad, port] of sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gi)) { const w = +port, v4 = ad.split('.').map(Number), md = /^([0-9a-f-]{36})\.local$/i.exec(ad); const v6 = ad.includes(':') ? lang6(ad) : null; if (v6) { if (!sechs++) out.push(6, ...v6, w >> 8, w & 255); continue; } if (n >= 4) continue; if (v4.length === 4 && v4.every(z => z >= 0 && z < 256)) out.push(4, ...v4); else if (md) out.push(1, ...md[1].replace(/-/g, '').match(/../g)!.map(h => parseInt(h, 16))); else continue; out.push(w >> 8, w & 255); n++; }
  if (!n && !sechs && !ohne) throw Error('kein Netz'); let z = 0n; for (const b of out) z = z * 256n + BigInt(b); return z.toString();
}
/** Ziffernfolge → Verbindungsdaten; null, wenn es keiner unserer Codes ist */
export function auspacken(ziffern: string, art: 'offer' | 'answer') {
  if (!/^\d{120,420}$/.test(ziffern)) return null; const b: number[] = []; for (let z = BigInt(ziffern); z; z >>= 8n) b.unshift(Number(z & 255n)); if (b[0] !== 16 && b[0] !== 17) return null; let i = 2; const nimm = (n: number) => { if (i + n > b.length) throw 0; return b.slice(i, i += n); };
  try {
    const text = () => String.fromCharCode(...nimm(nimm(1)[0])), u = b[0] === 17 ? vonB(nimm(3)) : text(), p = b[0] === 17 ? vonB(nimm(18)) : text(); if (/[^\x21-\x7e]/.test(u + p)) return null; const h = (n: number) => n.toString(16).padStart(2, '0'), fp = nimm(32).map(n => h(n).toUpperCase()).join(':'), kand: string[] = [];
    while (i < b.length) { const t = nimm(1)[0]; if (t !== 1 && t !== 4 && t !== 6) return null; const a = t === 6 ? nimm(16).map(h).join('').replace(/(.{4})(?=.)/g, '$1:') : t === 4 ? nimm(4).join('.') : nimm(16).map(h).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-') + '.local', [x, y] = nimm(2); kand.push(`candidate:${kand.length + 1} 1 udp ${2113937151 - kand.length} ${a} ${x * 256 + y} typ host`); } if (!kand.length && art === 'offer') return null;
    const sdp = ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...kand.map(k => 'a=' + k), `a=ice-ufrag:${u}`, `a=ice-pwd:${p}`, `a=fingerprint:sha-256 ${fp}`, `a=setup:${art === 'offer' ? 'actpass' : 'active'}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n'); return { sdp, kand, zu: b[1] };
  } catch { return null; }
}
/** Eigene Beschreibung setzen und warten, bis die Adressen gefunden sind */
export async function beschreiben(pc: RTCPeerConnection) { await pc.setLocalDescription(); if (pc.iceGatheringState !== 'complete') await new Promise<void>(r => { pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r()); setTimeout(r, 2500); }); return pc.localDescription!.sdp; }
/** Solange nichts durchkommt, die Adressen der Gegenseite bis zu fünf Minuten lang neu anbieten. Jedes Mal mit anderer Kennung: gleiche überhört der Browser, sobald er die Verbindung einmal aufgegeben hat */
export function dranbleiben(pc: RTCPeerConnection, kand: string[]) { let n = 0, frei = true; const wurf = (m: number) => Math.random() * m | 0, t = setInterval(() => { if (pc.signalingState === 'closed') return clearInterval(t); if (pc.connectionState === 'connected') n = 0; else void netz().then(e => { frei = e !== 'prompt'; }); if (pc.connectionState !== 'connected' && pc.remoteDescription && n++ < 150 && (frei || n % 5 === 1)) for (const k of kand) pc.addIceCandidate({ candidate: k.replace(/^candidate:\S+ 1 udp \d+/, () => `candidate:${1 + wurf(1e9)} 1 udp ${2113937151 - wurf(1e6)}`), sdpMid: '0' }).catch(() => {}); }, 2000); }
/** Darf diese Seite Geräte im WLAN erreichen? Neuere Browser fragen danach; leer = der Browser kennt die Frage nicht */
export async function netz(): Promise<PermissionState | ''> { for (const name of ['local-network', 'local-network-access']) try { return (await navigator.permissions.query({ name: name as PermissionName })).state; } catch {} return ''; }
/** Die Frage nach dem lokalen Netzwerk gezielt auslösen: beim Verbinden selbst stellen sie nicht alle Browser. Dafür den Router im eigenen WLAN anrufen, die Antwort ist egal. Fertig, wenn entschieden ist oder der Browser gar nicht fragt */
export async function fragen(adressen: string) {
  const v4 = / ((?:10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d+)\.\d+ /.exec(adressen)?.[1]; if (!v4 || await netz() !== 'prompt') return; let fertig = false; const c = new AbortController();
  void Promise.allSettled(['http', 'https'].map(p => fetch(`${p}://${v4}.1/`, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', signal: c.signal, targetAddressSpace: 'local' } as RequestInit))).then(() => { fertig = true; });
  for (let i = 0; i < 100 && !fertig && await netz() === 'prompt'; i++) await new Promise(r => setTimeout(r, 300)); c.abort();
}
/** Hat dieses Gerät das andere schon erreicht? Das gelingt dem Handy, noch bevor das Tablet seinen Code gelesen hat */
const mal = new WeakSet<RTCPeerConnection>();
export const erreicht = (pc: RTCPeerConnection) => pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed';
/** Eine Zeile zum Abfotografieren, wenn es hakt: Browser, eigene Adressen (gekürzt), Erlaubnis, Stand, gesendet > empfangen < beantwortet, je für IPv4 und IPv6 */
export async function befund(pc: RTCPeerConnection, wer: string) {
  const u = navigator.userAgent, m = /(SamsungBrowser|CriOS|FxiOS|Firefox|Edg|Chrome)\/(\d+)/.exec(u.replace(/Chrome\/\d+(?=.*SamsungBrowser)/, '')) ?? /(Version)\/(\d+)/.exec(u), kurz = (a: string) => /\.local$/i.test(a) ? 'verdeckt' : a.includes(':') ? 'IPv6' : a.replace(/\.\d+$/, '.x'), adr = (s?: string) => [...new Set([...(s ?? '').matchAll(/a=candidate:\S+ 1 udp \d+ (\S+)/gi)].map(q => kurz(q[1])))].join(', ') || 'keine'; const z = [[0, 0, 0], [0, 0, 0]]; try { const S = await pc.getStats(); for (const s of S.values()) if (s.type === 'candidate-pair') { const g = S.get(s.remoteCandidateId), l = S.get(s.localCandidateId), q = z[+/:/.test((g?.address ?? '') + (l?.address ?? ''))]; q[0] += s.requestsSent ?? 0; q[1] += s.requestsReceived ?? 0; q[2] += s.responsesReceived ?? 0; } } catch {}
  return `${wer} · ${m ? m[1].replace('Version', 'Safari') + ' ' + m[2] : 'Browser?'} · ich ${adr(pc.localDescription?.sdp)} · dort ${adr(pc.remoteDescription?.sdp)} · Netz ${await netz() || 'fragt nie'} · ${pc.iceConnectionState}/${pc.connectionState}${mal.has(pc) ? ' (war da)' : ''} · ${z.map((q, i) => `v${i ? 6 : 4} ${q[0]}>${q[1]}<${q[2]}`).join(' · ')}`;
}
/** QR-Code als SVG; Ziffern werden platzsparend gepackt */
export function qr(vorn: string, ziffern: string) { const q = qrcode(0, vorn ? 'L' : 'M'); if (vorn) q.addData(vorn, 'Byte'); if (ziffern) q.addData(ziffern, 'Numeric'); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`; return `<svg viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="QR-Code"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path d="${d}"/></svg>`; }
