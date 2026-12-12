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

## Browser checks

`npm run test:browser` runs the [Chromium test](../scripts/browser-smoke.mjs) through the file picker.

- Import JSON, HTML and ZIP files. Check the displayed counts and verify that failed imports preserve existing data.
- Import contacts while offline. Verify that connections remain available and contact search works.
- Reload the page and check that imported lists disappear. Load the demo again and confirm that Done marks persist.
- Page through 500 accounts and 250 contacts. Check that search finds records beyond the first page.
- Exercise the keyboard controls, light and dark themes, and mobile layouts at 320 and 390 pixels. Check for horizontal overflow and verify focus after changing pages.
- Fail on page errors or requests outside the local origin. The HTML fixture includes a remote image and an inline script to check that imported markup stays inert.

## Manual check with demo data

Start the app with `npm start`, open [the local preview](http://127.0.0.1:5180) and choose all four JSON files in [`tests/fixtures/`](../tests/fixtures/). The demo has one mutual connection.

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
