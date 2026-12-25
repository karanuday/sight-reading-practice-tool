class PracticeMetronome extends AudioWorkletProcessor {
  static parameterDescriptors = [{
    name: 'bpm', defaultValue: 72, minValue: 40, maxValue: 200, automationRate: 'k-rate',
  }];

  nextFrame;
  constructor({ processorOptions } = {}) {
    super();
    const { meter = 4, startBeat = 0 } = processorOptions ?? {};
    this.meter = meter;
    this.startBeat = startBeat;
    this.beat = -4;
  }

  clickStart = -Infinity;
  frequency = 0;
  volume = 0;

  process(inputs, outputs, { bpm }) {
    const [samples] = outputs[0];
    this.nextFrame ??= currentFrame;
    for (let i = 0; i < samples.length; i++) {
      const frame = currentFrame + i;
      if (frame >= this.nextFrame) {
        const index = this.beat;
        const accent = index === -4 || (index >= 0 && index % this.meter === 0);
        this.clickStart = frame;
        this.frequency = accent ? 1100 : 800;
        this.volume = accent ? .72 : .39;
        this.nextFrame += sampleRate * 60 / bpm[0];
        this.beat = index === -1 ? this.startBeat : index + 1;
        this.port.postMessage({
          index,
          time: frame / sampleRate,
          duration: (Math.ceil(this.nextFrame) - frame) / sampleRate,
        });
      }

      const time = (frame - this.clickStart) / sampleRate;
      if (time < .05) {
        const envelope = Math.min(1, time * 1200) * Math.exp(-time * 100);
        samples[i] = Math.sin(2 * Math.PI * this.frequency * time) * envelope * this.volume;
      } else {
        samples[i] = 0;
      }
    }
    return true;
  }
}

registerProcessor('practice-metronome', PracticeMetronome);
