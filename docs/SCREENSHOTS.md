# Screenshots

The browser test captures the local app at 1440 × 1000 and 390 × 844 using [synthetic fixtures](../tests/fixtures/). The account handles, contact names and phone numbers are fictional.

Run these commands from the repository root to regenerate the screenshots.

```sh
npm ci
npx playwright install chromium
npm run screenshots
```

## Connection comparison

![Desktop connection comparison](screenshots/desktop-connections.png)

## Synced contacts

![Desktop contacts](screenshots/desktop-contacts.png)

## Empty state

![Desktop before any import](screenshots/desktop-empty.png)

## Mobile connections and contacts

![Mobile connections](screenshots/mobile-connections.png)

![Mobile contacts](screenshots/mobile-contacts.png)

## System dark theme

![Desktop dark theme](screenshots/desktop-dark.png)

![Mobile dark theme](screenshots/mobile-dark.png)
