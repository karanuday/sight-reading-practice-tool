import { test, expect } from '@playwright/test'
import { PNG } from 'pngjs'

const button = (page, name) => page.getByRole('button', { name })
const radio = (page, name) => page.getByRole('radio', { name, exact: true })
const hint = (page, name) => page.getByRole('checkbox', { name, exact: true })
const score = page => page.getByRole('img')
const status = page => page.getByRole('region', { name: /Scrolling/ }).getByRole('status')

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

// Inspect the rendered staff at the desktop viewport. Each pitch step is half a line space.
async function staff(page) {
  const { data, width } = PNG.sync.read(await score(page).screenshot())
  const red = (x, y) => data[(y * width + x) * 4]
  const rows = (x, limit) => Array.from({ length: 164 }, (_, y) => y + 20)
    .filter(y => red(x, y) < limit)
  const lines = rows(110, 220)
    .filter(y => [210, 367, 461, 529, 745].every(x => red(x, y) < 220))
    .filter((y, i, a) => y > (a[i - 1] ?? -2) + 1)
  expect(lines).toHaveLength(5)
  const step = (lines[4] - lines[0]) / 8
  const letters = (left, right, top, bottom) => {
    let groups = 0
    let inLetter = false
    for (let x = left; x < right; x++) {
      let ink = false
      for (let y = top; y < bottom; y++) if (red(x, y) < 125) ink = true
      if (ink && !inLetter) groups++
      inLetter = ink
    }
    return groups
  }
  const lineLabels = lines.filter(y => letters(5, 18, y - 6, y + 6)).length
  const noteLabels = letters(117, width, 181, 200)
  const bars = []
  const notes = []
  for (let x = 118; x < width - 10; x++) {
    if (x > 140 && rows(x, 205).length >= 55 && x > (bars.at(-1) ?? 0) + 2) bars.push(x)
    // A notehead spans 10 dark horizontal pixels. A stem or staff line does not.
    const head = rows(x, 85).filter(y => red(x - 5, y) < 85 && red(x + 5, y) < 85)
    if (head.length >= 4 && x > (notes.at(-1)?.x ?? 0) + 16) {
      const center = (head[0] + head.at(-1)) / 2
      notes.push({ x, pitch: Math.round((lines[4] - center) / step) })
    }
  }
  return { lineLabels, noteLabels, bars, notes }
}

test('defaults and independent letter hints', async ({ page }) => {
  for (const name of ['Treble Right hand', '1', '4/4']) await expect(radio(page, name)).toBeChecked()
  for (const name of ['Lines', 'Notes']) await expect(hint(page, name)).not.toBeChecked()
  expect(await staff(page)).toMatchObject({ lineLabels: 0, noteLabels: 0 })
  await hint(page, 'Lines').check()
  expect(await staff(page)).toMatchObject({ lineLabels: 5, noteLabels: 0 })
  await hint(page, 'Notes').check()
  const both = await staff(page)
  expect(both.lineLabels).toBe(5)
  expect(both.noteLabels).toBe(both.notes.length)
  await hint(page, 'Lines').uncheck()
  expect(await staff(page)).toMatchObject({ lineLabels: 0, noteLabels: both.notes.length })
})

for (const [hand, octave, low] of [['Treble Right hand', 4, -2], ['Bass Left hand', 3, 3]]) {
  for (const span of [1, 2]) {
    test(`${hand}, ${span} octave(s) stay in range across resets`, async ({ page }) => {
      await radio(page, hand).press('Space')
      await radio(page, String(span)).press('Space')
      await expect(page.getByText(`C${octave}–C${octave + span}`)).toBeVisible()
      const sequences = new Set()
      if (span === 2) {
        for (const interval of [/Step/, /Skip/, /Hop/]) {
          await page.getByRole('checkbox', { name: interval }).uncheck()
        }
      }
      let highest = low
      for (let i = 0; i < 8; i++) {
        const { notes } = await staff(page)
        expect(notes.length).toBeGreaterThanOrEqual(12)
        const pitches = notes.map(n => n.pitch)
        expect(Math.min(...pitches)).toBeGreaterThanOrEqual(low)
        expect(Math.max(...pitches)).toBeLessThanOrEqual(low + span * 7)
        highest = Math.max(highest, ...pitches)
        sequences.add(pitches.join())
        if (sequences.size > 1 && (span === 1 || highest > low + 7)) break
        await button(page, /Reset/).click()
      }
      expect(sequences.size).toBeGreaterThan(1)
      if (span === 2) expect(highest).toBeGreaterThan(low + 7)
    })
  }
}

test('pause and reset interrupt count-ins, preserve settings and cancel playback', async ({ page }) => {
  for (const name of ['Bass Left hand', '2', '3/4']) await radio(page, name).press('Space')
  await hint(page, 'Notes').check()
  await page.getByRole('slider').press('End')
  await button(page, /Start/).click()
  await expect(status(page)).toHaveText('Count-in')
  await button(page, /Pause/).click()
  await expect(status(page)).toHaveText('Paused')
  await button(page, /Resume/).click()
  await expect(status(page)).toHaveText('Count-in')
  await button(page, /Reset/).click()
  const fresh = await score(page).screenshot()
  await page.waitForTimeout(1500)
  await expect(status(page)).toHaveText('Ready to play')
  expect((await score(page).screenshot()).equals(fresh)).toBe(true)
  for (const name of ['Bass Left hand', '2', '3/4']) await expect(radio(page, name)).toBeChecked()
  await expect(hint(page, 'Notes')).toBeChecked()
  await expect(page.getByRole('slider')).toHaveValue('200')
})

test('mobile tempo uses its own row and controls survive hiding settings', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const slider = await page.getByRole('slider').boundingBox()
  const plus = await button(page, /Increase/).boundingBox()
  expect(slider.width).toBeGreaterThan(320)
  expect(slider.y).toBeGreaterThanOrEqual(plus.y + plus.height)
  await button(page, /Hide settings/).click()
  await expect(page.getByRole('slider')).toBeHidden()
  await expect(page.getByRole('region', { name: 'Practice settings' })).toBeHidden()
  await expect(score(page)).toBeInViewport()
  await button(page, /Start/).click()
  await button(page, /Pause/).click()
  await button(page, /Resume/).click()
  await button(page, /Reset/).click()
  await button(page, /Show settings/).click()
  await expect(page.getByRole('slider')).toBeVisible()
})

// The four count-in dots and the playing meter share the center below the score.
async function activeBeat(page, count) {
  const { x, y, width, height } = await score(page).boundingBox()
  const clip = { x: x + width / 2 - count * 13, y: Math.round(y + height) + 19, width: count * 26, height: 14 }
  const dots = PNG.sync.read(await page.screenshot({ clip }))
  for (let beat = 0; beat < count; beat++) {
    const offset = 4 * (dots.width * 7 + beat * 26 + 7)
    if (dots.data[offset] < 95) return beat + 1
  }
  return 0
}

for (const beats of [2, 3, 4]) {
  test(`${beats}/4 bars, four beats on start and resume, and a stationary pause`, async ({ page }) => {
    await radio(page, `${beats}/4`).press('Space')
    await expect(score(page)).toHaveAccessibleName(new RegExp(`${beats}/4`))
    const { notes, bars } = await staff(page)
    expect(bars).toHaveLength(3)
    bars.forEach((x, index) => {
      expect(notes.filter(note => note.x < x)).toHaveLength(beats * (index + 1))
    })
    await page.getByRole('slider').press('End')
    await button(page, /Hide/).click()
    for (const action of [/Start/, /Resume/]) {
      const before = await staff(page)
      await button(page, action).click()
      await expect(status(page)).toHaveText('Count-in')
      const highlighted = count => expect.poll(() => activeBeat(page, count), {
        intervals: [30], timeout: 900,
      })
      for (let beat = 1; beat <= 4; beat++) {
        await highlighted(4).toBe(beat)
        if (beat === 2) expect((await staff(page)).notes).toEqual(before.notes)
      }
      await page.getByText('Playing', { exact: true }).waitFor({ timeout: 800 })
      const first = await activeBeat(page, beats)
      expect(first).toBeGreaterThan(0)
      for (let step = 1; step <= beats; step++) {
        await highlighted(beats).toBe((first - 1 + step) % beats + 1)
      }
      await button(page, /Pause/).click()
      const paused = await score(page).screenshot()
      expect((await staff(page)).notes).not.toEqual(before.notes)
      await page.waitForTimeout(700)
      expect((await score(page).screenshot()).equals(paused)).toBe(true)
    }
  })
}
