export function nextNote(note, intervals, random = Math.random, maxStep = 7) {
  const choices = intervals.flatMap(distance => [note - distance, note + distance])
    .filter(candidate => candidate >= 0 && candidate <= maxStep);
  return choices[Math.floor(random() * choices.length)];
}

export function staffSpacing(width, playhead, landscape, meter = 4) {
  const available = width - playhead - 25;
  const bars = landscape ? Math.max(1, Math.floor(available / 240)) : 1;
  return { beats: bars * meter, pixels: available / (bars * meter) };
}
