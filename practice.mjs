export function nextNote(note, intervals, random = Math.random) {
  const choices = intervals.flatMap(distance => [note - distance, note + distance])
    .filter(candidate => candidate >= 0 && candidate <= 7);
  return choices[Math.floor(random() * choices.length)];
}

export function staffSpacing(width, playhead, landscape) {
  const available = width - playhead - 25;
  const bars = landscape ? Math.max(1, Math.floor(available / 240)) : 1;
  return { beats: bars * 4, pixels: available / (bars * 4) };
}

export function metronome(bpm) {
  const rate = 16000;
  const samplesPerBeat = Math.round(rate * 60 / bpm);
  const sampleCount = samplesPerBeat * 32;
  const bytes = new ArrayBuffer(44 + sampleCount * 2);
  const wav = new DataView(bytes);
  wav.setUint32(0, 0x52494646); // RIFF
  wav.setUint32(4, bytes.byteLength - 8, true);
  wav.setUint32(8, 0x57415645); // WAVE
  wav.setUint32(12, 0x666d7420); // fmt
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true);
  wav.setUint16(22, 1, true);
  wav.setUint32(24, rate, true);
  wav.setUint32(28, rate * 2, true);
  wav.setUint16(32, 2, true);
  wav.setUint16(34, 16, true);
  wav.setUint32(36, 0x64617461); // data
  wav.setUint32(40, sampleCount * 2, true);

  for (let beat = 0; beat < 32; beat++) {
    const accent = beat % 4 === 0;
    const frequency = accent ? 1100 : 800;
    const volume = accent ? .72 : .39;
    for (let sample = 0; sample < rate * .05; sample++) {
      const time = sample / rate;
      const envelope = Math.min(1, time * 1200) * Math.exp(-time * 100);
      const wave = Math.sin(2 * Math.PI * frequency * time) * envelope;
      wav.setInt16(44 + (beat * samplesPerBeat + sample) * 2, wave * volume * 32767, true);
    }
  }

  return { sound: new Blob([bytes], { type: 'audio/wav' }), secondsPerBeat: samplesPerBeat / rate };
}
