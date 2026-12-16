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
