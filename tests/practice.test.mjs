import assert from 'node:assert/strict';
import test from 'node:test';
import { nextNote, staffSpacing } from '../practice.mjs';

test('each enabled interval stays within the octave, including at the edges', () => {
  for (const distance of [1, 2, 3, 4]) {
    assert.equal(nextNote(0, [distance], () => 0), distance);
    assert.equal(nextNote(7, [distance], () => 0), 7 - distance);
    let note = 0;
    for (let beat = 0; beat < 100; beat++) {
      const next = nextNote(note, [distance]);
      assert.equal(Math.abs(next - note), distance);
      assert.ok(next >= 0 && next <= 7);
      note = next;
    }
  }
});

test('a mixed drill can go up or down by any selected distance', () => {
  assert.deepEqual(
    [0, .26, .51, .76].map(choice => nextNote(3, [1, 3], () => choice)).sort(),
    [0, 2, 4, 6]
  );
});

test('portrait shows four future beats and landscape adds whole bars', () => {
  assert.equal(staffSpacing(360, 112, false).beats, 4);
  assert.equal(staffSpacing(750, 112, true).beats, 8);
  assert.equal(staffSpacing(1020, 112, true).beats, 12);
});

test('two octaves allow crossing C while keeping both edges in range', () => {
  for (const step of [1, 2, 3, 4]) {
    assert.equal(nextNote(7, [step], () => .99, 14), 7 + step);
    assert.equal(nextNote(14, [step], () => .99, 14), 14 - step);
    assert.equal(nextNote(0, [step], () => 0, 14), step);
  }
});

test('spacing keeps whole bars for every meter', () => {
  for (const meter of [2, 3, 4]) {
    assert.equal(staffSpacing(360, 112, false, meter).beats, meter);
    assert.equal(staffSpacing(750, 112, true, meter).beats, 2 * meter);
  }
});
