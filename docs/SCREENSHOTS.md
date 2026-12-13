# Screenshots

The [browser test](../scripts/browser-smoke.mjs) captures the dashboard at 1440 × 960 and 390 × 844. The desktop contacts image includes the full page. All records are fictional. The [sample network](../dist/lib/demo.js) powers the opening view. The imported example uses only the [small test fixtures](../tests/fixtures/).

Run these commands from the repository root to regenerate the screenshots.

```sh
npm ci
npx playwright install chromium
npm run screenshots
```

## Connection mix

![Desktop dashboard with interactive relationship chart](screenshots/desktop-connections.png)

## Follow dates

![Dated records for the six most recent months in the sample](screenshots/desktop-dates.png)

## Account cards

![Accounts in grid view](screenshots/desktop-grid.png)

## Synced contacts

![Desktop contacts and initial filters](screenshots/desktop-contacts.png)

## Imported example

![Connection review with the four JSON fixtures loaded](screenshots/desktop-imported.png)

## Cleared dashboard

![Dashboard after clearing the demo](screenshots/desktop-empty.png)

## Mobile connections and contacts

![Mobile connections](screenshots/mobile-connections.png)
![Mobile contacts](screenshots/mobile-contacts.png)

## Dark theme

![Desktop dark theme](screenshots/desktop-dark.png)

![Mobile dark theme](screenshots/mobile-dark.png)
