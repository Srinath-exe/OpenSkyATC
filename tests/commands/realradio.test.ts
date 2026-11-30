// Real-world radio (2026-11-28): what real controllers wrap round an instruction, measured on the public ATC corpora
// (ml/s1/freeword/real6.json): greetings, the unit naming itself, wind readouts, "roger" first, rate add-ons, flight
// levels said in hundreds, letter callsigns, airlines the game does not fly, several crossings, intersection departures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCommand } from '../../src/lib/sim/commands';
import { understand, radioTidy } from '../../src/lib/voice/understand';
import { canonicalLine } from '../../src/lib/voice/context';

const pc = { aircraft: [
  { callsign: 'AFR1509', altitude: 30000 }, { callsign: 'KLM346', altitude: 20000 }, { callsign: 'CSA72C', altitude: 0 }, { callsign: 'DLH4393', altitude: 33000 },
  { callsign: 'SWR124A', altitude: 900 }, { callsign: 'DLH8221', altitude: 35000 }, { callsign: 'SAS43', altitude: 900 }, { callsign: 'UAL123', altitude: 0 },
] };
const said: [string, string][] = [
  ['air france one five zero nine good afternoon squawk two seven seven six', 'AFR1509 Squawk 2776'],
  ['air france one five zero nine zurich radar good afternoon squawk two seven seven six', 'AFR1509 Squawk 2776'],
  ['klm three four six climb to flight level three hundred', 'KLM346 Altitude 30000'],
  ['csa seven two charlie runway three one cleared for takeoff wind two two zero degrees five knots', 'CSA72C Cleared for takeoff 31'],
  ['lufthansa four three nine three descend flight level two eight zero your rate of descent not above one eight zero zero feet', 'DLH4393 Altitude 28000'],
  ['swiss one two four alpha runway three one cleared to land wind one eight zero degrees three knots', 'SWR124A Cleared to land 31'],
  ['scandinavian four three runway two five center cleared to land wind two seven zero degrees one five knots gusting two five bye bye', 'SAS43 Cleared to land 25C'],
];
for (const [s, want] of said) test(`real radio: ${s}`, () => { const u = understand(s, pc, 0); assert.equal(u.ok, true, u.error ?? ''); assert.equal(u.line, want); });

test('"roger, descend ..." keeps the instruction', () => { const u = understand('lufthansa eight two two one roger descend flight level three one zero', pc, 0); assert.equal(u.ok, true); assert.match(u.line, /Altitude 31000/); });
test('a bare "roger" is still a roger', () => { const u = understand('lufthansa eight two two one roger', pc, 0); assert.equal(u.line, 'DLH8221 Roger'); });
test('the clean-up never eats a runway ("two five center")', () => { assert.match(radioTidy('runway two five center cleared to land'), /two five center/); });
test('the clean-up takes out a unit naming itself, not one being handed to', () => {
  assert.doesNotMatch(radioTidy('zurich radar squawk two seven seven six'), /zurich/);
  assert.match(radioTidy('contact zurich radar one two seven decimal one'), /zurich radar/);
});

const line = (t: string) => { const r = parseCommand(t, pc); assert.equal(r.ok, true, r.errors?.[0]?.message); return canonicalLine(r.ast!, 0); };
test('two runways crossed: both kept', () => { assert.equal(line('UAL123 cross runway 28L cross runway 28R'), 'UAL123 Cross 28L / Cross 28R'); assert.equal(line('UAL123 cross runway two eight left and two eight right'), 'UAL123 Cross 28L / Cross 28R'); });
test('"crossing runway" inside a taxi clearance', () => { assert.match(line('UAL123 taxi runway 01L via A B crossing runway 28L'), /cross 28L/); });
test('intersection departure: "runway 28L at M1 line up and wait" keeps the intersection', () => { assert.match(line('UAL123 runway 28L at M1 line up and wait'), /Line up and wait 28L at M1/); });
test('intersection takeoff: "cleared for takeoff runway 28L from intersection M1"', () => { assert.equal(line('UAL123 cleared for takeoff runway 28L from intersection M1'), 'UAL123 Cleared for takeoff 28L'); assert.equal(line('UAL123 runway 28L at M1 cleared for takeoff'), 'UAL123 Cleared for takeoff 28L'); });
