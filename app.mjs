import { nextNote, staffSpacing } from './practice.mjs';

const canvas = document.querySelector('#staff');
const context = canvas.getContext('2d');
const score = document.querySelector('.score');
const status = document.querySelector('#status');
const lookahead = document.querySelector('#lookahead');
const indicators = [...document.querySelectorAll('.beats span')];
const hand = document.querySelector('.hand');
const intervals = document.querySelector('.intervals');
const tempo = document.querySelector('#tempo');
const bpm = document.querySelector('#bpm');
const slower = document.querySelector('#slower');
const faster = document.querySelector('#faster');
const play = document.querySelector('#play');
const playLabel = document.querySelector('#play-label');

const settings = document.querySelector('#settings');
const settingsToggle = document.querySelector('#settings-toggle');
const lines = document.querySelector('#lines');
const noteLabels = document.querySelector('#notes');
const letters = 'CDEFGAB';

let meter;
let maxStep;
let position = 0;
let playingBeat = -1;
let paused = false;
let audio;
let metronome;
let pendingBeats = [];
let activeBeat;
let isRunning = false;
let frame = 0;
let notes = [];
let firstNote = 0;

function updateTempo(value) {
  tempo.value = value;
  if (metronome) metronome.parameters.get('bpm').value = tempo.valueAsNumber;
  bpm.firstChild.textContent = `${tempo.value} `;
  tempo.setAttribute('aria-valuetext', `${tempo.value} BPM`);
  slower.disabled = tempo.value === tempo.min;
  faster.disabled = tempo.value === tempo.max;
}

function draw() {
  const { width, height } = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);

  const treble = hand.querySelector(':checked').value === 'treble';
  const startPosition = treble ? -2 : 3;
  const playX = width < 420 ? 112 : 124;
  const spacing = staffSpacing(width, playX, matchMedia('(orientation: landscape)').matches, meter);
  const bars = spacing.beats / meter;
  lookahead.textContent = bars === 1 ? '1 bar ahead' : `${bars} bars ahead`;

  const staffHeight = height - (noteLabels.checked ? 16 : 0);
  const highBass = maxStep === 14 && !treble;
  const gap = Math.min(15, staffHeight / (highBass ? 12 : 10));
  const middle = staffHeight / 2 + (highBass ? gap * 1.25 : 0);
  const bottom = middle + gap * 2;
  const top = middle - gap * 2;
  const trackStart = playX - 16;
  const right = width - 12;
  const yFor = staffPosition => bottom - staffPosition * gap / 2;

  function line(x1, y1, x2, y2, color, width = 1) {
    context.beginPath();
    context.strokeStyle = color;
    context.lineWidth = width;
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  for (let staffLine = 0; staffLine < 5; staffLine++) {
    const y = top + gap * staffLine;
    line(lines.checked ? 24 : 13, y, right, y, '#949b8e');
    if (lines.checked) {
      context.fillStyle = '#31543b';
      context.font = '600 ' + Math.min(12, gap) + 'px system-ui';
      const note = 8 - staffLine * 2 - startPosition;
      context.fillText(letters[(note + 7) % 7], 8, y + gap * .27);
    }
  }

  context.save();
  context.beginPath();
  context.rect(trackStart, 0, right - trackStart, height);
  context.clip();

  context.fillStyle = '#e8efe4';
  context.fillRect(playX - 8, top - gap * 1.7, 16, gap * 7.4);
  line(playX, top - gap * 1.7, playX, bottom + gap * 1.7, '#587b5a', 1.3);
  context.beginPath();
  context.moveTo(playX - 4, top - gap * 1.8);
  context.lineTo(playX + 4, top - gap * 1.8);
  context.lineTo(playX, top - gap * 1.25);
  context.closePath();
  context.fillStyle = '#31543b';
  context.fill();

  const visibleFirst = Math.max(firstNote, Math.floor(position - 16 / spacing.pixels));
  const visibleLast = Math.max(0, Math.ceil(position + spacing.beats + 1));
  const distances = [...intervals.querySelectorAll(':checked')].map(input => Number(input.value));
  while (firstNote + notes.length <= visibleLast) {
    notes.push(nextNote(notes.at(-1), distances, Math.random, maxStep));
  }
  if (visibleFirst > firstNote) {
    notes.splice(0, visibleFirst - firstNote);
    firstNote = visibleFirst;
  }

  for (let index = visibleFirst; index <= visibleLast; index++) {
    const x = playX + (index - position) * spacing.pixels;
    if (index > 0 && index % meter === 0) {
      const barline = x - spacing.pixels / 2;
      line(barline, top, barline, bottom, '#647261');
    }

    const staffPosition = notes[index - firstNote] + startPosition;
    const y = yFor(staffPosition);
    const ink = index === playingBeat ? '#31543b' : '#202820';
    const half = gap / 2;
    for (let ledger = -2; ledger >= staffPosition; ledger -= 2) {
      line(x - gap * .75, yFor(ledger), x + gap * .75, yFor(ledger), ink, 1.2);
    }
    for (let ledger = 10; ledger <= staffPosition; ledger += 2) {
      line(x - gap * .75, yFor(ledger), x + gap * .75, yFor(ledger), ink, 1.2);
    }
    context.fillStyle = ink;
    context.beginPath();
    context.ellipse(x, y, half * 1.14, half * .72, -.32, 0, 2 * Math.PI);
    context.fill();
    if (noteLabels.checked) {
      context.font = '600 13px system-ui';
      context.fillText(letters[notes[index - firstNote] % 7], x - 4.5, height - 7);
    }
    const stemUp = staffPosition < 4;
    const stemX = x + (stemUp ? 1 : -1) * half;
    line(stemX, y, stemX, y + (stemUp ? -1 : 1) * gap * 2.7, ink, 1.45);
  }
  context.restore();

  context.fillStyle = '#202820';
  context.font = `${gap * 4}px Bravura`;
  context.fillText(treble ? '\uE050' : '\uE062', lines.checked ? 28 : 20, treble ? yFor(2) : yFor(6));
  context.fillText(String.fromCodePoint(0xE080 + meter), 68, yFor(6));
  context.fillText('\uE084', 68, yFor(2));
}

function resetPreview() {
  const treble = hand.querySelector(':checked').value === 'treble';
  const octaves = Number(settings.querySelector('[name=octaves]:checked').value);
  maxStep = octaves * 7;
  meter = Number(settings.querySelector('[name=meter]:checked').value);
  document.querySelector('#signature').textContent = meter + '/4';
  const low = treble ? 4 : 3;
  firstNote = 0;
  notes = [treble ? 0 : 7];
  document.querySelector('#staff-title').textContent = treble ? 'Treble staff' : 'Bass staff';
  document.querySelector('#range-label').textContent = (treble ? 'Right' : 'Left') + ' hand · C' + low + '–C' + (low + octaves);
  canvas.setAttribute('aria-label', (treble ? 'Treble' : 'Bass') + ' clef in ' + meter + '/4 time, with scrolling quarter notes');
  showBeats(meter, -1);
  draw();
}

function showBeats(count, beat) {
  indicators.forEach((indicator, index) => {
    indicator.hidden = index >= count;
    indicator.classList.toggle('active', index === beat);
  });
}

function setStatus(message) {
  if (status.textContent !== message) status.textContent = message;
}

function render() {
  const timestamp = audio.getOutputTimestamp?.();
  const time = timestamp?.performanceTime
    ? timestamp.contextTime
    : audio.currentTime - audio.baseLatency;

  while (pendingBeats.length && pendingBeats[0].time <= time) {
    activeBeat = pendingBeats.shift();
  }
  frame = requestAnimationFrame(render);
  if (!activeBeat) return;

  const { index, duration } = activeBeat;
  if (index < 0) {
    setStatus('Count-in');
    showBeats(4, index + 4);
    return;
  }
  playingBeat = Math.floor(index);
  const progress = Math.min(1, Math.max(0, (time - activeBeat.time) / duration));
  position = index + (playingBeat + 1 - index) * progress;
  setStatus('Playing');
  showBeats(meter, playingBeat % meter);
  draw();
}

function setRunning(running) {
  isRunning = running;
  for (const group of settings.querySelectorAll('fieldset:not(.labels)')) {
    group.disabled = running || paused;
  }
  score.toggleAttribute('data-running', running);
  play.toggleAttribute('data-running', running);
  playLabel.textContent = running ? 'Pause' : paused ? 'Resume' : 'Start practice';
}

function stop(message = 'Ready to play', pause = false) {
  paused = pause;
  if (metronome) {
    metronome.onprocessorerror = null;
    metronome.port.onmessage = null;
    metronome.port.close();
    metronome.disconnect();
    metronome = undefined;
  }
  audio?.close();
  audio = undefined;
  activeBeat = undefined;
  pendingBeats = [];
  cancelAnimationFrame(frame);
  setRunning(false);
  setStatus(message);
  if (paused) {
    showBeats(meter, playingBeat % meter);
  } else {
    position = 0;
    playingBeat = -1;
    resetPreview();
  }
}

document.querySelector('#reset').addEventListener('click', () => stop());
settingsToggle.addEventListener('click', () => {
  settings.hidden = !settings.hidden;
  document.querySelector('#tempo-panel').hidden = settings.hidden;
  settingsToggle.setAttribute('aria-expanded', String(!settings.hidden));
  settingsToggle.textContent = settings.hidden ? 'Show settings' : 'Hide settings';
});

play.addEventListener('click', async () => {
  if (isRunning) {
    stop('Paused', true);
    return;
  }
  setRunning(true);
  setStatus('Starting…');
  let session;
  try {
    session = new AudioContext({ latencyHint: 'interactive' });
    audio = session;
    await Promise.all([
      session.resume(),
      session.audioWorklet.addModule(new URL('./metronome.mjs', import.meta.url)),
    ]);
    if (audio !== session) return;
    metronome = new AudioWorkletNode(session, 'practice-metronome', {
      processorOptions: { meter, position },
      numberOfInputs: 0,
      outputChannelCount: [1],
      parameterData: { bpm: tempo.valueAsNumber },
    });
    metronome.port.onmessage = event => pendingBeats.push(event.data);
    metronome.onprocessorerror = () => stop('Audio unavailable. Tap Start to retry.');
    metronome.connect(session.destination);
    render();
  } catch {
    if (!session || audio === session) stop('Audio unavailable. Tap Start to retry.');
  }
});

tempo.addEventListener('input', () => updateTempo(tempo.value));
slower.addEventListener('click', () => updateTempo(tempo.valueAsNumber - 1));
faster.addEventListener('click', () => updateTempo(tempo.valueAsNumber + 1));
hand.addEventListener('change', resetPreview);
settings.querySelector('.octaves').addEventListener('change', resetPreview);
settings.querySelector('.meter').addEventListener('change', resetPreview);
settings.querySelector('.labels').addEventListener('change', () => draw());
intervals.addEventListener('change', event => {
  if (!intervals.querySelector(':checked')) {
    event.target.checked = true;
    setStatus('Keep at least one interval on');
    return;
  }
  setStatus('Ready to play');
  resetPreview();
});

new ResizeObserver(() => {
  draw();
}).observe(canvas);
document.fonts.load('48px Bravura').then(() => {
  draw();
}, () => {});
updateTempo(tempo.value);
resetPreview();
