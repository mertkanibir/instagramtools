# Verification

Run the checks from the repository root with Node.js 22 or newer. The browser suite starts a temporary server on the loopback interface. All checks use synthetic data.

```sh
npm ci
npx playwright install chromium
npm run check
```

The [CI workflow](../.github/workflows/ci.yml) runs the same unit and browser checks on Node.js 24 for pushes to `main` and pull requests.

## Unit tests

`npm test` runs the [export parser tests](../tests/exports.test.mjs). They cover account normalization, Instagram host filtering, JSON formats, numbered files, both relationship comparisons, incremental imports, missing and empty categories, malformed JSON, contact deduplication, ZIP selection and size limits. A generated 130,000-account list checks large imports.

The [dashboard tests](../tests/dashboard.test.mjs) check the fictional data, account union, mutuals and handling of absent or malformed dates. Month aggregation includes UTC boundaries, historical gaps and partial coverage.

## Browser checks

`npm run test:browser` runs the [Chromium test](../scripts/browser-smoke.mjs) through the file picker.

- Inspect fictional profiles, switch layouts, select charts and list totals, and filter the review queue. Check that demo marks never reach local storage and that no demo records survive a real import.
- Choose a date bar to filter accounts. Check that missing files and undated records produce distinct messages.
- Import JSON, HTML and ZIP files through the picker and simulate a drop. Check the displayed counts and verify that failed imports preserve existing data.
- Import contacts while offline. Verify that connections remain available and contact search works.
- Reload the page and check that imported lists disappear. Reimport the same fixture and confirm that Done marks persist. Check explicit two-step clearing of saved reviews.
- Page through 500 accounts and 250 contacts. Check that search finds records beyond the first page.
- Exercise the keyboard controls, light and dark themes, and mobile layouts from 320 to 1,440 pixels. Check for horizontal overflow and verify focus after changing pages.
- Fail on page errors or requests outside the local origin. The HTML fixture includes a remote image and an inline script to check that imported markup stays inert.

For an additional WebKit pass, run the same browser suite with a second Playwright engine.

```sh
npx playwright install webkit
PLAYWRIGHT_BROWSER=webkit npm run test:browser
```

## Manual check with fixture files

Start the app with `npm start`, open [the local preview](http://127.0.0.1:5180) and use **Import data → Choose files** to select all four JSON files in [`tests/fixtures/`](../tests/fixtures/). The fixture files have one mutual connection.

| Result | Expected count |
| --- | ---: |
| Following | 4 |
| Followers | 3 |
| Don’t follow back | 3 |
| You don’t follow back | 2 |
| Pending requests | 2 |
| Synced contacts | 4 |

## Additional checks

Run `npm run screenshots` to refresh the [gallery](SCREENSHOTS.md) using the browser checks. Run `npm audit` to check dependencies and `git diff --check` to flag whitespace errors before committing.
