# Sight Reading Studio

Serve the project with Python 3 and open [the practice tool](http://127.0.0.1:8765/).

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

## Tests

Run the note, spacing and metronome checks with `npm test`. For browser tests, install the development dependencies and Chromium once. Playwright starts the local server automatically when needed.

```sh
npm ci
npx playwright install chromium
npm run test:e2e
```
