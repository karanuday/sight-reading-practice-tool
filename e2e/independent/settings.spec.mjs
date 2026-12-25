import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test('mobile settings retain choices across collapse and reopening', async ({ page }) => {
  await page.goto('/');
  const settings = page.getByRole('region', { name: 'Settings' });
  await expect(settings).toBeVisible();
  await expect(settings.getByRole('option', { name: '4/4', selected: true })).toHaveCount(1);
  await settings.getByRole('button', { name: 'Expand settings' }).click();
  await settings.getByRole('radio', { name: /Bass Left hand/ }).check();
  await settings.getByRole('radio', { name: '2', exact: true }).check();
  await settings.getByRole('combobox', { name: 'Time signature' }).selectOption({ label: '3/4' });
  await settings.getByRole('button', { name: 'Collapse settings' }).click();
  await settings.getByRole('button', { name: 'Expand settings' }).click();
  await expect(settings.getByRole('radio', { name: /Bass Left hand/ })).toBeChecked();
  await expect(settings.getByRole('radio', { name: '2', exact: true })).toBeChecked();
  await expect(settings.getByRole('option', { name: '3/4', selected: true })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Bass staff' })).toBeVisible();
});

test('tempo buttons step by one and value opens a usable slider', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Expand settings' }).click();
  const tempo = page.getByRole('button', { name: /^\d+ BPM$/ });
  const initial = Number((await tempo.innerText()).match(/\d+/)[0]);
  await page.getByRole('button', { name: 'Increase tempo by 1 BPM' }).click();
  await expect(tempo).toContainText(String(initial + 1));
  await page.getByRole('button', { name: 'Decrease tempo by 1 BPM' }).click();
  await expect(tempo).toContainText(String(initial));
  await tempo.click();
  const slider = page.getByRole('slider', { name: 'Tempo' });
  await expect(slider).toBeVisible();
  await slider.press('ArrowRight');
  await expect(tempo).toContainText(String(initial + 1));
});

test('count-in and playback cover settings; pause and reset restore access', async ({ page }) => {
  await page.goto('/');
  const settings = page.getByRole('region', { name: 'Settings' });
  const expand = settings.getByRole('button', { name: 'Expand settings' });
  const sample = async () => {
    const png = PNG.sync.read(await settings.screenshot());
    const i = (20 * png.width + png.width - 20) * 4;
    return [...png.data.subarray(i, i + 3)];
  };
  const restingColor = await sample();
  await page.getByRole('button', { name: 'Start practice' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(settings.getByRole('radio', { name: /Treble Right hand/ })).toBeDisabled();
  await expect(expand).toBeHidden();
  expect(await sample()).not.toEqual(restingColor);
  await expect(page.getByRole('status')).toHaveText('Playing');
  await expect(expand).toBeHidden();
  expect(await sample()).not.toEqual(restingColor);
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(settings.getByRole('button', { name: 'Increase tempo by 1 BPM' })).toBeEnabled();
  await expect(expand).toBeVisible();
  expect(await sample()).toEqual(restingColor);
  await expand.click();
  await settings.getByRole('checkbox', { name: 'Notes', exact: true }).check();
  await settings.getByRole('button', { name: 'Collapse settings' }).click();
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByRole('button', { name: 'Start practice' })).toBeVisible();
  await expect(expand).toBeVisible();
  await expand.click();
  await expect(settings.getByRole('checkbox', { name: 'Notes', exact: true })).toBeChecked();
});

test('compact mobile settings can be swiped horizontally', async ({ page }) => {
  await page.goto('/');
  const settings = page.getByRole('region', { name: 'Settings' });
  const box = await settings.boundingBox();
  const faster = settings.getByRole('button', { name: 'Increase tempo by 1 BPM' });
  const before = await faster.boundingBox();
  const touch = await page.context().newCDPSession(page);
  const y = box.y + 68;
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width - 30, y }] });
  for (let step = 1; step <= 8; step++) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + box.width - 30 - step * 35, y }] });
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await faster.boundingBox()).x).toBeLessThan(before.x - 30);
  await touch.detach();
});

test('mobile layout keeps transport, settings and compact controls usable', async ({ page }) => {
  await page.goto('/');
  const score = page.getByRole('region', { name: 'Scrolling sheet music' });
  const playback = page.getByRole('group', { name: 'Playback' });
  const settings = page.getByRole('region', { name: 'Settings' });
  const bounds = async locator => {
    const box = await locator.boundingBox();
    expect(box).toBeTruthy();
    return box;
  };
  const scoreBox = await bounds(score);
  const playbackBox = await bounds(playback);
  const titleBox = await bounds(settings.getByRole('heading', { name: 'Settings' }));
  const imageBox = await bounds(score.getByRole('img'));
  expect(playbackBox.y).toBeGreaterThanOrEqual(imageBox.y + imageBox.height - 1);
  expect(titleBox.y).toBeGreaterThanOrEqual(scoreBox.y + scoreBox.height - 1);
  expect(titleBox.y).toBeGreaterThanOrEqual(playbackBox.y + playbackBox.height - 1);
  for (const button of [playback.getByRole('button', { name: 'Start practice' }), playback.getByRole('button', { name: 'Reset' })]) {
    const box = await bounds(button);
    expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(2);
    const png = PNG.sync.read(await button.screenshot());
    const pixel = (x, y) => [...png.data.subarray((y * png.width + x) * 4, (y * png.width + x) * 4 + 3)];
    const corner = pixel(1, 1);
    expect([0, 1, 2, 3, 4].some(y => pixel(Math.floor(png.width / 2), y).join() !== corner.join())).toBeTruthy();
  }

  const expand = settings.getByRole('button', { name: 'Expand settings' });
  const settingsBox = await bounds(settings);
  const chevron = await bounds(expand);
  expect(Math.abs(chevron.x + chevron.width / 2 - settingsBox.x - settingsBox.width / 2)).toBeLessThanOrEqual(3);
  const hand = await bounds(settings.getByRole('radio', { name: /Bass Left hand/ }));
  const octave = await bounds(settings.getByRole('radio', { name: '1', exact: true }));
  expect(Math.abs(hand.y + hand.height / 2 - octave.y - octave.height / 2)).toBeLessThanOrEqual(3);

  // The separator between hand and octave is visible in the compact row.
  const compact = PNG.sync.read(await settings.screenshot());
  const dotX = Math.round((hand.x + hand.width + octave.x) / 2 - settingsBox.x);
  const dotY = Math.round(hand.y + hand.height / 2 - settingsBox.y);
  const dotPixel = (dotY * compact.width + dotX) * 4;
  const nearbyPixel = ((dotY - 8) * compact.width + dotX) * 4;
  expect([...compact.data.subarray(dotPixel, dotPixel + 3)]).not.toEqual([...compact.data.subarray(nearbyPixel, nearbyPixel + 3)]);

  const touch = await page.context().newCDPSession(page);
  const y = settingsBox.y + 68;
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: settingsBox.x + settingsBox.width - 30, y }] });
  for (let step = 1; step <= 8; step++) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: settingsBox.x + settingsBox.width - 30 - step * 35, y }] });
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touch.detach();
  const movedChevron = await bounds(expand);
  expect(Math.abs(movedChevron.x - chevron.x)).toBeLessThanOrEqual(2);

  const meter = settings.getByRole('combobox', { name: 'Time signature' });
  await meter.scrollIntoViewIfNeeded();
  const meterImage = PNG.sync.read(await meter.screenshot());
  let arrowInk = 0;
  for (let y = 5; y < meterImage.height - 5; y++) {
    for (let x = meterImage.width - 22; x < meterImage.width - 6; x++) {
      const i = (y * meterImage.width + x) * 4;
      if (meterImage.data[i] < 150 && meterImage.data[i + 1] < 150) arrowInk++;
    }
  }
  expect(arrowInk).toBeGreaterThan(3);
  await meter.selectOption({ label: '2/4' });
  await expect(score.getByRole('img')).toHaveAccessibleName(/2\/4/);
  const tempo = settings.getByRole('button', { name: /^\d+ BPM$/ });
  await tempo.click();
  await expect(settings.getByRole('slider', { name: 'Tempo' })).toBeVisible();
});
