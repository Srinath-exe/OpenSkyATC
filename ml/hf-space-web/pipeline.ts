/*
  The Hugging Face Space's bundle (ml/hf-space-web/build.sh -> gen/pipeline.js): the game's own voice decision path,
  as on /reports/voice-demo.html (ml/report/demo_pipeline.ts) but only what the Space uses. Transcript repair and
  n-best, the rules (L0), System One through the page's worker (L1), rules-callsign fusion and the fitted safety gate
  (understand.ts / verify.ts); then the pilot's readback exactly as the game words it, the game's microphone capture
  and the neural pilot voice. The parse context is built from the scene's text instead of the live engine.
*/
import { understandHeard } from '../../src/lib/voice/asr-nbest';
import type { HeardResult } from '../../src/lib/voice/asr-nbest';
import type { L1Like } from '../../src/lib/voice/understand';
import { parseCommand } from '../../src/lib/sim/commands';
import type { ParseCtx } from '../../src/lib/sim/commands';
import { readback, AIRLINE_TELEPHONY } from '../../src/lib/sim/phraseology';
import type { PhraseVariant } from '../../src/lib/sim/phraseology';

export { createMicCapture } from '../../src/lib/voice/asr-capture';
export { NeuralPilotVoice } from '../../src/components/atc/pilotVoice';

function contextFromText(text: string): { parse: ParseCtx; state: { text: string; callsigns: string[] } } {
  const lines = text.split('\n');
  const runways = (lines[0] ?? '').split(/\s+/).slice(1).filter(Boolean);
  const aircraft = lines.slice(1).filter((l) => l.trim()).map((l) => ({ callsign: l.split(' ')[0] }));
  return { parse: { aircraft, runways }, state: { text, callsigns: aircraft.map((a) => a.callsign) } };
}

/** alternatives: the recogniser's guesses, best first (one when typed). */
export function decide(alternatives: string[], stateText: string, l1: L1Like): Promise<HeardResult> {
  const { parse, state } = contextFromText(stateText);
  return understandHeard(alternatives, parse, 0, l1, state);
}

const tel = (cs: string) => { const m = cs.match(/^([A-Z]{3})(\d+[A-Z]{0,2})$/); const t = m && AIRLINE_TELEPHONY[m[1]]; return t ? `${t} ${m![2]}` : cs; };
export const telephonyOf = tel;

/** The pilot's readback for a command line ('' when the command has none). Neutral wording where the live aircraft
 *  state would be needed. */
export function pilotReadback(line: string, stateText: string, icao = ''): { text: string; callsign: string | null } {
  const { parse } = contextFromText(stateText);
  const p = parseCommand(line, parse);
  if (!p.ok || !p.ast) return { text: '', callsign: p.callsign };
  const variant: PhraseVariant = /^[KP]/.test(icao) ? 'FAA' : 'ICAO';
  const ctx = { variant, telephony: tel, unit: () => '', freq: () => '', wind: null, qnh: null, atisLetter: null, magVar: 0,
    transitionAltFt: variant === 'FAA' ? 18000 : /^Y/.test(icao) ? 10000 : 6000, time: 0, aircraft: null, spokenType: (x: string) => x };
  try { return { text: readback(p.ast, ctx, variant), callsign: p.callsign }; } catch { return { text: '', callsign: p.callsign }; }
}
