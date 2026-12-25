# Piano Practice Implementation Plan

**Goal:** Let players choose their reading range, meter and visual aids, then pause and resume with a predictable four-click lead-in.

**Architecture:** Keep calculations in practice.mjs, drawing and controls in app.mjs, and click scheduling in metronome.mjs. Reuse the existing settings and transport layout in index.html and style.css.

**Tech Stack:** Browser JavaScript, Canvas, Web Audio, CSS, Node’s test runner and Playwright.

**Spec:** The practice settings agreed in the planning conversation are recorded below.

## Global Constraints

Use Ponytail and Superpowers throughout. Keep the code DRY and functional. Prefer small pure calculations, existing controls and native APIs. Share the meter value across audio and notation and the count-in logic across Start and Resume. Preserve keyboard access and audio error recovery.

Run the new logic tests first and confirm they catch the missing behaviour. Use `npm test` for the unit suite and `npm run test:e2e` for the independent browser suite.

## Review Focus

Check bass notes above the staff, three-beat bars after four clicks, pausing mid-beat, resetting during a count-in and overlapping labels on narrow screens.

### 1. Range and reading aids

- [x] Extend tests/practice.test.mjs to exercise each interval alone at both limits and through repeated steps. Check that a two-octave exercise can cross the C at the octave boundary.
- [x] In practice.mjs extend `nextNote(note, intervals, random = Math.random, maxStep = 7)` to accept 7 or 14 diatonic steps. Keep the selected intervals.
- [x] Add one- and two-octave choices in index.html, defaulting to one. In app.mjs use the selected range for the preview, generator and range text. Treble spans C4–C5 or C4–C6. Bass spans C3–C4 or C3–C5. Keep the initial bass note at C4.
- [x] Add two independent checkboxes, initially off. Draw letters beside the five lines at the staff start and beneath individual notes. Omit octave numbers. Verify treble E G B D F and bass G B D F A from bottom to top. Check ledger lines and stems at both extremes.

### 2. Meter and playback

- [x] Extend tests/metronome.test.mjs to assert four lead-in clicks followed by an accented first note and accents every 2, 3 or 4 beats. Check tempo changes. In tests/practice.test.mjs verify whole-bar spacing in each meter.
- [x] Add 2/4, 3/4 and 4/4 in index.html, defaulting to 4/4. Pass beats per bar to `staffSpacing(width, playhead, landscape, meter = 4)` and the metronome processor. Update app.mjs to draw the signature, barlines, beat dots, accessible description and lookahead from the same choice.
- [x] In app.mjs and metronome.mjs separate the four count-in clicks from the exercise beat index. Show upcoming notes during the clicks. Preserve the existing quarter-note tempo.
- [x] Change Start to Pause while playing. Pause silences the metronome and holds the score in place. Resume rewinds to the beginning of the current bar and gives four clicks before replaying the same notes. Reset stops playback, clears pending beats and returns to Ready with fresh notes and the selected settings.
- [x] Check all three meters using audio samples and the on-screen beats. Pause between beats, resume, reset during the lead-in and start again. Verify a single click stream and the first note of the paused bar.

### 3. Mobile and hidden controls

- [x] In index.html and style.css give the mobile tempo slider its own full-width row below the BPM controls. Keep Start/Pause/Resume and Reset reachable when settings collapse. Use a small Show settings control with an accessible expanded state.
- [x] In app.mjs redraw at the current position when resizing or toggling settings and labels, including while paused.
- [x] Check portrait and landscape phones with both labels on and the two-octave range. Verify the full slider travel, visible focus, readable notes and no horizontal overflow. Check desktop playback with settings hidden and restored.

### 4. End-to-end verification

Use Impeccable’s refinement guidance and native controls to preserve the static app and keyboard interaction. Shadcn’s React components would require a framework change.

- [x] Have a fresh independent tester write Playwright tests from the written behaviour and public UI alone. Keep test authorship separate from implementation. Challenge the suite against temporary copies with known defects.

- [x] Run the full automated suite and report results. Open the locally served app in a browser and personally run each task’s visual and playback checks. Verify both hands, all four label combinations, both octave settings and every meter.
- [x] Check Start and Resume against the generated clicks and visible score. Check Reset while playing and paused. Exercise the controls with settings collapsed and confirm the mobile slider fills its row.
- [x] Fix and retest failures. Record the browsers and viewport sizes actually checked and flag any behaviour that could not be verified.


## Verification notes

- Chromium at 320×568, 375×667, 390×844, 568×320 and 844×390. The slider reached 40 and 200 BPM in both orientations, with a visible keyboard focus outline and no horizontal overflow.
- Chromium, Firefox and WebKit at 844×390. With settings hidden, start in 3/4, pause, resume and reset returned to Ready.
- Chromium at 844×390 in every meter. Compared the frozen score with the resume lead-in and confirmed movement once playing.

- All 8 Node checks passed, including the generated audio samples. All 10 independent Chromium checks passed twice consecutively. The browser suite counts visible beats. Chromium crashed during teardown with tab audio capture enabled, so the repeatable suite uses visual beat checks.
- Temporary faulty copies exposed five regressions to the tests. Missing labels, a narrow slider, a pause that reset the score, a three-click lead-in and a one-octave cap with two octaves selected all failed checks. The octave cap initially escaped detection until the independent tester checked actual pitches with constrained jumps.
