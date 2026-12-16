import assert from 'node:assert/strict';
import test from 'node:test';

test('the audio renderer keeps counting through tempo changes and past 32 beats', async () => {
  const beats = [];
  let Processor;
  globalThis.sampleRate = 16000;
  globalThis.AudioWorkletProcessor = class {
    port = { postMessage: beat => beats.push(beat) };
  };
  globalThis.registerProcessor = (name, implementation) => {
    assert.equal(name, 'practice-metronome');
    Processor = implementation;
  };
  await import('../metronome.mjs');
  const processor = new Processor();
  const samples = new Float32Array(320000);

  for (let frame = 0; frame < samples.length; frame += 128) {
    globalThis.currentFrame = frame;
    processor.process([], [[samples.subarray(frame, frame + 128)]], {
      bpm: [frame < 4096 ? 60 : 120],
    });
  }

  assert.deepEqual(beats.slice(0, 5), [
    { index: 0, time: 0, duration: 1 },
    { index: 1, time: 1, duration: .5 },
    { index: 2, time: 1.5, duration: .5 },
    { index: 3, time: 2, duration: .5 },
    { index: 4, time: 2.5, duration: .5 },
  ]);
  assert.equal(beats.length, 39);
  assert.deepEqual(beats[32], { index: 32, time: 16.5, duration: .5 });

  const peak = start => Math.max(...samples.slice(start, start + 800).map(Math.abs));
  for (const { index, time, duration } of beats) {
    const start = time * 16000;
    assert.ok(peak(start) > (index % 4 === 0 ? .5 : .25));
    if (index % 4 !== 0) assert.ok(peak(start) < .4);
    assert.ok(samples.slice(start + 800, start + duration * 16000).every(sample => sample === 0));
  }
});
