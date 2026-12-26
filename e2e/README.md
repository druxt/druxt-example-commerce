# Browser tests

A Playwright spec for what a customer sees and does. It passes on the recorded Drupal that `npm run dev:mock` starts in `nuxt/`, and needs Node 20 or newer.

With the shop running:

```bash
npm ci
npx playwright install --with-deps chromium
npm test
```

Set `E2E_BASE_URL` when the shop isn't at `http://127.0.0.1:3000`.
