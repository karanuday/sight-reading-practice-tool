import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';
import { assertPausedBarlineMoved } from './bar-position.mjs';

// Read full-height barlines from the rendered staff, avoiding horizontal staff lines.
function barlines(buffer) {
  const png = PNG.sync.read(buffer);
  const xs = [];
  for (let x = Math.round(png.width * 0.16); x < png.width - 10; x++) {
    const dark = [103, 109, 119, 124, 134, 139, 149, 154].every(y => {
      const i = (y * png.width + x) * 4;
      return png.data[i] < 200 && png.data[i + 1] < 205;
    });
    if (dark && (xs.length === 0 || x - xs.at(-1) > 3)) xs.push(x);
  }
  return xs;
}

test('pause holds the mid-bar position until Resume counts back in', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 850 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Expand settings' }).click();
  await page.getByRole('button', { name: /^\d+ BPM$/ }).click();
  await page.getByRole('slider', { name: 'Tempo' }).fill('200');
  await expect(page.getByRole('option', { name: '4/4', selected: true })).toHaveCount(1);
  const score = page.getByRole('img', { name: /clef in 4\/4/ });
  const lines = async () => barlines(await score.screenshot());
  await page.getByRole('button', { name: 'Start practice' }).click();
  const initial = await lines();
  expect(initial.length).toBeGreaterThanOrEqual(2);
  const beatSpacing = (initial[1] - initial[0]) / 4;
  await expect(page.getByRole('status')).toHaveText('Playing', { timeout: 5000 });
  await page.waitForTimeout(1950);
  const beforePause = await lines();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByRole('status')).toHaveText('Paused');
  const paused = await lines();
  expect(paused.length).toBeGreaterThan(0);
  assertPausedBarlineMoved(paused[0], initial[0], beatSpacing);
  expect(Math.abs(paused[0] - beforePause[0])).toBeLessThan(beatSpacing);
  await page.waitForTimeout(500);
  expect(await lines()).toEqual(paused);
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.getByRole('status')).toHaveText('Count-in');
  const resumed = await lines();
  expect(Math.abs(resumed[0] - initial[0])).toBeLessThanOrEqual(2);
  await page.waitForTimeout(400);
  await expect(page.getByRole('status')).toHaveText('Count-in');
  expect(await lines()).toEqual(resumed);
});
