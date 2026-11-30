/*
  "Help train the speech model": the browser's half (the server's: src/lib/donations/store.ts; the story: docs/voice-donations.md).
  Off until the player turns it on and agrees. Then each push-to-talk that a recogniser recorded (on this device or on
  our server; the browser's own recogniser keeps no audio) is compressed (oggOpus.ts) and sent with what the game made
  of it. The browser keeps a random donor id and a secret; with them the player can see how many calls are held and
  delete them all. Fire and forget: a failed upload never touches play.
*/
import { encodeCall } from './oggOpus';

const KEY = 'atc-voice-donate';
export const DONATE_EVENT = 'atc-voice-donate';
/** Must equal CONSENT_VERSION on the server: a new consent text asks again. */
export const CONSENT = '2026-11-28';

export interface DonorState { on: boolean; consent: string; id: string; token: string; since: string }

function b64url(n: number): string { const a = new Uint8Array(n); crypto.getRandomValues(a); return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
export function donorState(): DonorState | null { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && typeof s.id === 'string' ? s : null; } catch { return null; } }
function save(s: DonorState | null) { try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* private mode */ } window.dispatchEvent(new Event(DONATE_EVENT)); }
/** Giving calls now, under the consent text in force. */
export const donating = (): boolean => { const s = donorState(); return !!s && s.on && s.consent === CONSENT; };

/** Turn it on (the player agreed to `CONSENT`) or off. Off keeps the id, so what was sent can still be deleted. */
export function setDonating(on: boolean): void {
  const s = donorState();
  if (on) save({ on: true, consent: CONSENT, id: s?.id ?? `d${b64url(18)}`, token: s?.token ?? b64url(32), since: s?.since ?? new Date().toISOString() });
  else if (s) save({ ...s, on: false });
}

const headers = (s: DonorState) => ({ 'x-donor': s.id, 'x-donor-token': s.token, 'x-consent': s.consent });

/** How many of this browser's calls the server still holds. */
export async function myDonations(): Promise<{ clips: number; bytes: number } | null> {
  const s = donorState(); if (!s) return { clips: 0, bytes: 0 };
  try { const r = await fetch('/api/voice/donate', { headers: headers(s), cache: 'no-store' }); return r.ok ? await r.json() : null; } catch { return null; }
}
/** "Delete my recordings": everything not yet deleted, and a fresh id next time. */
export async function forgetMe(): Promise<number | null> {
  const s = donorState(); if (!s) return 0;
  try { const r = await fetch('/api/voice/donate', { method: 'DELETE', headers: headers(s) }); if (!r.ok) return null; const j = await r.json(); save(null); return j.deleted ?? 0; } catch { return null; }
}

export interface CallMeta { engine: string; model?: string; icao?: string; heard?: string; line?: string; ok?: boolean; sayAgain?: boolean; confidence?: number | null }
let inFlight = 0;
/** Give one call (when the player is donating): 0.4 to 20 s of 16 kHz mono audio. */
export async function donateCall(audio: Float32Array | null, meta: CallMeta): Promise<void> {
  const s = donorState(); if (!s || !s.on || s.consent !== CONSENT || !audio) return;
  const sec = audio.length / 16000; if (sec < 0.4 || sec > 20 || inFlight > 3) return;
  inFlight++;
  try {
    const enc = await encodeCall(audio), fd = new FormData();
    fd.append('audio', enc.blob, enc.codec === 'opus' ? 'call.ogg' : 'call.wav');
    fd.append('meta', JSON.stringify({ ...meta, sec, codec: enc.codec, app: (process.env.NEXT_PUBLIC_BUILD ?? '').slice(0, 16) }));
    const r = await fetch('/api/voice/donate', { method: 'POST', headers: headers(s), body: fd });
    // (the consent text has changed since: off until the player agrees to the new one)
    if (r.status === 409) save({ ...s, on: false });
  } catch { /* offline: this call is not given */ } finally { inFlight--; }
}
