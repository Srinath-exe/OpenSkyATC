/*
  A radio call made small for the network: 16 kHz mono speech -> Opus at 24 kbit/s in an Ogg file (about 3 kB a second,
  a tenth of the raw 16-bit audio), with the browser's own encoder (WebCodecs AudioEncoder). Where the browser has no
  Opus encoder: a µ-law WAV (8 bits a sample, half the size). Both decode with ffmpeg for training.
  Ogg Opus: RFC 7845 (OpusHead, OpusTags, granule positions in 48 kHz samples, pre-skip).
*/

export interface EncodedCall { blob: Blob; codec: 'opus' | 'mulaw'; bytes: number }

const PRESKIP = 312;   // libopus look-ahead at 48 kHz
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let r = i << 24; for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; t[i] = r >>> 0; } return t; })();
function crc32(b: Uint8Array): number { let c = 0; for (let i = 0; i < b.length; i++) c = ((c << 8) ^ CRC[((c >>> 24) ^ b[i]) & 0xff]) >>> 0; return c; }

/** Ogg pages for one logical stream: the two header packets on their own pages, then the audio packets packed. */
export function oggOpus(packets: Uint8Array[], durations48: number[], inputRate: number, totalSamples48: number): Uint8Array {
  const serial = (Math.random() * 0xffffffff) >>> 0, pages: Uint8Array[] = []; let seq = 0;
  const page = (data: Uint8Array[], granule: number, flags: number) => {
    const seg: number[] = []; for (const p of data) { let n = p.length; while (n >= 255) { seg.push(255); n -= 255; } seg.push(n); }
    const body = data.reduce((s, p) => s + p.length, 0), out = new Uint8Array(27 + seg.length + body), v = new DataView(out.buffer);
    out.set([0x4f, 0x67, 0x67, 0x53], 0); out[4] = 0; out[5] = flags;
    v.setUint32(6, granule % 0x100000000, true); v.setUint32(10, Math.floor(granule / 0x100000000), true);
    v.setUint32(14, serial, true); v.setUint32(18, seq++, true); out[26] = seg.length; out.set(seg, 27);
    let o = 27 + seg.length; for (const p of data) { out.set(p, o); o += p.length; }
    v.setUint32(22, crc32(out), true); pages.push(out);
  };
  const head = new Uint8Array(19), hv = new DataView(head.buffer);
  head.set([...'OpusHead'].map(c => c.charCodeAt(0)), 0); head[8] = 1; head[9] = 1; hv.setUint16(10, PRESKIP, true); hv.setUint32(12, inputRate, true); hv.setInt16(16, 0, true); head[18] = 0;
  page([head], 0, 0x02);
  const vendor = [...'OpenATC'].map(c => c.charCodeAt(0)), tags = new Uint8Array(8 + 4 + vendor.length + 4), tv = new DataView(tags.buffer);
  tags.set([...'OpusTags'].map(c => c.charCodeAt(0)), 0); tv.setUint32(8, vendor.length, true); tags.set(vendor, 12); tv.setUint32(12 + vendor.length, 0, true);
  page([tags], 0, 0);
  let granule = PRESKIP, cur: Uint8Array[] = [], segs = 0;
  for (let i = 0; i < packets.length; i++) {
    const need = Math.floor(packets[i].length / 255) + 1;
    if (cur.length && segs + need > 255) { page(cur, granule, 0); cur = []; segs = 0; }
    cur.push(packets[i]); segs += need; granule += durations48[i];
  }
  // (the last page ends at the true length: the decoder drops the encoder's padding)
  page(cur, PRESKIP + totalSamples48, 0x04);
  const all = new Uint8Array(pages.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of pages) { all.set(p, o); o += p.length; }
  return all;
}

/** µ-law (G.711) of one sample in -1..1. */
function mulaw(s: number): number {
  let x = Math.round(Math.max(-1, Math.min(1, s)) * 32635); const sign = x < 0 ? 0x80 : 0; if (x < 0) x = -x; x += 0x84;
  let exp = 7; for (let m = 0x4000; (x & m) === 0 && exp > 0; m >>= 1) exp--;
  return ~(sign | (exp << 4) | ((x >> (exp + 3)) & 0x0f)) & 0xff;
}
/** 16 kHz mono µ-law WAV. */
export function mulawWav(pcm: Float32Array, rate = 16000): Uint8Array {
  const n = pcm.length, out = new Uint8Array(58 + n), v = new DataView(out.buffer), w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  w(0, 'RIFF'); v.setUint32(4, 50 + n, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 18, true); v.setUint16(20, 7, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); v.setUint16(36, 0, true);
  w(38, 'fact'); v.setUint32(42, 4, true); v.setUint32(46, n, true); w(50, 'data'); v.setUint32(54, n, true);
  for (let i = 0; i < n; i++) out[58 + i] = mulaw(pcm[i]);
  return out;
}

function upsample3(x: Float32Array): Float32Array { const y = new Float32Array(x.length * 3); for (let i = 0; i < x.length; i++) { const a = x[i], b = i + 1 < x.length ? x[i + 1] : a; y[3 * i] = a; y[3 * i + 1] = a + (b - a) / 3; y[3 * i + 2] = a + 2 * (b - a) / 3; } return y; }

/** Opus in Ogg with the browser's encoder, or null when it has none. */
async function opus(pcm: Float32Array, rate: number): Promise<Uint8Array | null> {
  const W = globalThis as unknown as { AudioEncoder?: any; AudioData?: any };
  if (!W.AudioEncoder || !W.AudioData) return null;
  let sr = 0; for (const r of [rate, 48000]) { try { const s = await W.AudioEncoder.isConfigSupported({ codec: 'opus', sampleRate: r, numberOfChannels: 1, bitrate: 24000 }); if (s?.supported) { sr = r; break; } } catch { /* next */ } }
  if (!sr) return null;
  const x = sr === rate ? pcm : sr === 3 * rate ? upsample3(pcm) : null; if (!x) return null;
  const packets: Uint8Array[] = [], dur: number[] = []; let failed: unknown = null;
  const enc = new W.AudioEncoder({ output: (c: any) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); packets.push(b); dur.push(Math.round((c.duration ?? 20000) * 48 / 1000)); }, error: (e: unknown) => { failed = e; } });
  enc.configure({ codec: 'opus', sampleRate: sr, numberOfChannels: 1, bitrate: 24000, opus: { application: 'voip', complexity: 10 } });
  const data = new W.AudioData({ format: 'f32', sampleRate: sr, numberOfFrames: x.length, numberOfChannels: 1, timestamp: 0, data: x });
  try { enc.encode(data); await enc.flush(); } catch (e) { failed = e; } finally { data.close(); try { enc.close(); } catch { /* closed */ } }
  if (failed || !packets.length) return null;
  return oggOpus(packets, dur, rate, Math.round(pcm.length * 48000 / rate));
}

/** The call, compressed: Opus where the browser can, µ-law WAV where it cannot. */
export async function encodeCall(pcm: Float32Array, rate = 16000): Promise<EncodedCall> {
  const o = await opus(pcm, rate).catch(() => null);
  const bytes = o ?? mulawWav(pcm, rate), codec = o ? 'opus' : 'mulaw';
  return { blob: new Blob([bytes as BlobPart], { type: o ? 'audio/ogg' : 'audio/wav' }), codec, bytes: bytes.length };
}
