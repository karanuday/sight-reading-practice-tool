import assert from 'node:assert/strict';
import test from 'node:test';
import { nextNote, metronome, staffSpacing } from '../practice.mjs';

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

test('the media track clicks on every beat and accents only beat one', async () => {
  for (const bpm of [40, 72, 120, 200]) {
    const { sound, secondsPerBeat } = metronome(bpm);
    const bytes = await sound.arrayBuffer();
    const wav = new DataView(bytes);
    const rate = wav.getUint32(24, true);
    const stride = Math.round(rate * 60 / bpm);
    assert.equal(secondsPerBeat, stride / rate);
    assert.equal(wav.getUint32(40, true), 32 * stride * 2);
    const peaks = [];
    for (let beat = 0; beat < 32; beat++) {
      const offset = 44 + beat * stride * 2;
      let peak = 0;
      for (let sample = 0; sample < stride; sample++) {
        const amplitude = Math.abs(wav.getInt16(offset + sample * 2, true));
        if (sample >= rate * .06) assert.equal(amplitude, 0);
        peak = Math.max(peak, amplitude);
      }
      peaks.push(peak);
      assert.ok(peak > 1000);
    }
    for (let bar = 0; bar < 8; bar++) {
      const index = bar * 4;
      assert.ok(peaks[index] > 1.5 * peaks[index + 1]);
      assert.equal(peaks[index + 1], peaks[index + 2]);
      assert.equal(peaks[index + 1], peaks[index + 3]);
    }
  }
});
