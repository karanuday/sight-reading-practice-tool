import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.sampleRate = 16000;
globalThis.AudioWorkletProcessor = class {
  port = {};
};
let Processor;
globalThis.registerProcessor = (name, implementation) => {
  assert.equal(name, 'practice-metronome');
  Processor = implementation;
};
await import('../metronome.mjs');

test('the audio renderer keeps counting through tempo changes and past 32 beats', () => {
  const beats = [];
  const processor = new Processor();
  processor.port.postMessage = beat => beats.push(beat);
  const samples = new Float32Array(320000);

  for (let frame = 0; frame < samples.length; frame += 128) {
    globalThis.currentFrame = frame;
    processor.process([], [[samples.subarray(frame, frame + 128)]], {
      bpm: [frame < 4096 ? 60 : 120],
    });
  }

  assert.deepEqual(beats.slice(0, 5), [
    { index: -4, time: 0, duration: 1 },
    { index: -3, time: 1, duration: .5 },
    { index: -2, time: 1.5, duration: .5 },
    { index: -1, time: 2, duration: .5 },
    { index: 0, time: 2.5, duration: .5 },
  ]);
  assert.equal(beats.length, 39);
  assert.deepEqual(beats[32], { index: 28, time: 16.5, duration: .5 });

  const peak = start => Math.max(...samples.slice(start, start + 800).map(Math.abs));
  for (const { index, time, duration } of beats) {
    const start = time * 16000;
    assert.ok(peak(start) > (index % 4 === 0 ? .5 : .25));
    if (index % 4 !== 0) assert.ok(peak(start) < .4);
    assert.ok(samples.slice(start + 800, start + duration * 16000).every(sample => sample === 0));
  }
});

test('resuming within one sample of the next beat keeps a positive duration', () => {
  const beats = [];
  globalThis.currentFrame = 0;
  const processor = new Processor({ processorOptions: { position: .99999 } });
  processor.port.postMessage = beat => beats.push(beat);
  processor.process([], [[new Float32Array(54000)]], { bpm: [72] });
  assert.equal(beats[4].duration, 1 / sampleRate);
  assert.equal(beats[5].time, beats[4].time + beats[4].duration);
});

test('four clicks precede each meter and resume preserves the remaining beat', () => {
  for (const meter of [2, 3, 4]) {
    for (const position of [0, 2.25]) {
      const beats = [];
      globalThis.currentFrame = 0;
      const processor = new Processor({ processorOptions: { meter, position } });
      processor.port.postMessage = beat => beats.push(beat);
      const samples = new Float32Array(16000 * 10);
      processor.process([], [[samples]], { bpm: [60] });
      assert.deepEqual(beats.slice(0, 5).map(b => b.index), [-4, -3, -2, -1, position]);
      assert.equal(beats[4].time, 4);
      assert.equal(beats[5].time, position ? 4.75 : 5);
      for (const { index, time } of beats) {
        const start = time * 16000;
        const peak = Math.max(...samples.slice(start, start + 800));
        assert.equal(peak > .5, index === -4 || index % meter === 0 && index >= 0);
      }
    }
  }
});
