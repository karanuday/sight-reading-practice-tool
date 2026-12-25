import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';

// Inspect rendered pixels only; the score is exposed as an image.
function components(png) {
  const { width: w, height: h, data } = png;
  const seen = new Uint8Array(w * h), result = [];
  const dark = i => data[i * 4] < 85 && data[i * 4 + 1] < 95 && data[i * 4 + 2] < 85;
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || !dark(i)) continue;
    const queue = [i]; seen[i] = 1;
    let x0 = i % w, x1 = x0, y0 = Math.floor(i / w), y1 = y0;
    for (let n = 0; n < queue.length; n++) {
      const j = queue[n], x = j % w, y = Math.floor(j / w);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const k of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) {
        if (k >= 0 && k < w * h && !seen[k] && dark(k)) { seen[k] = 1; queue.push(k); }
      }
    }
    if (queue.length > 5) result.push({ x0, x1, y0, y1, size: queue.length });
  }
  return result;
}

async function score(page) {
  return PNG.sync.read(await page.getByRole('img', { name: /clef/i }).screenshot());
}

for (const viewport of [{ width: 1280, height: 800 }, { width: 900, height: 500 }, { width: 390, height: 844 }]) {
  for (const hand of ['Treble', 'Bass']) {
    test(`${hand} labels and badges at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await page.getByRole('radio', { name: new RegExp(hand) }).check();
      const notes = page.getByRole('checkbox', { name: 'Notes' });
      const lines = page.getByRole('checkbox', { name: 'Lines' });
      await expect(notes).not.toBeChecked();
      await expect(lines).not.toBeChecked();
      const initial = await score(page);
      await notes.check();
      await lines.check();
      const shown = await score(page);
      expect(shown.data.equals(initial.data)).toBe(false);
      const parts = components(shown);
      const badges = parts.filter(p => {
        const w = p.x1 - p.x0 + 1, h = p.y1 - p.y0 + 1;
        return w >= 18 && w <= 27 && h >= 18 && h <= 27 && Math.abs(w - h) <= 2 && p.size > 220;
      }).sort((a, b) => a.x0 - b.x0);
      expect(badges.length).toBeGreaterThanOrEqual(1);
      if (viewport.width > 800) expect(badges.length).toBeGreaterThanOrEqual(2);
      for (const badge of badges) {
        // A dark badge with light numeral pixels inside.
        let light = 0, black = 0, interior = 0;
        for (let y = badge.y0 + 5; y <= badge.y1 - 5; y++)
          for (let x = badge.x0 + 5; x <= badge.x1 - 5; x++) {
            const i = (y * shown.width + x) * 4;
            const r = shown.data[i], g = shown.data[i + 1], b = shown.data[i + 2];
            interior++;
            if (r < 35 && g < 35 && b < 35) black++;
            if (r > 235 && g > 235 && b > 235) light++;
          }
        expect(black / interior).toBeGreaterThan(0.5);
        expect(light).toBeGreaterThan(3);
      }
      const stems = parts.filter(p => p.x0 > 100 && p.x1 - p.x0 >= 7 && p.x1 - p.x0 <= 22 &&
        p.y1 - p.y0 >= 22 && p.y1 - p.y0 <= 55);
      expect(stems.length).toBeGreaterThan(0);
      const letters = parts.filter(p => p.x1 - p.x0 <= 10 && p.y1 - p.y0 >= 4 && p.y1 - p.y0 <= 12);
      for (const stem of stems) {
        const x = (stem.x0 + stem.x1) / 2;
        // Stems on the right rise from the head; stems on the left descend.
        const up = letters.some(p => Math.abs((p.x0 + p.x1) / 2 - x) < 5 &&
          p.y0 > stem.y1 && p.y0 - stem.y1 < 15);
        const down = letters.some(p => Math.abs((p.x0 + p.x1) / 2 - x) < 5 &&
          p.y1 < stem.y0 && stem.y0 - p.y1 < 15);
        const bandWidth = (from, to) => {
          const xs = new Set();
          for (let y = from; y <= to; y++) for (let x = stem.x0; x <= stem.x1; x++) {
            const i = (y * shown.width + x) * 4;
            if (shown.data[i] < 85 && shown.data[i + 1] < 95 && shown.data[i + 2] < 85) xs.add(x);
          }
          return xs.size;
        };
        const rises = bandWidth(stem.y0, stem.y0 + 4) < bandWidth(stem.y1 - 4, stem.y1);
        expect(rises ? up : down, JSON.stringify(stem)).toBe(true);
      }
      await notes.uncheck();
      await expect(lines).toBeChecked();
      await lines.uncheck();
      await expect(notes).not.toBeChecked();
    });
  }
}
