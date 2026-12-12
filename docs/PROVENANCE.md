# Source provenance

Instagram Tools began as a single HTML page with inline styles and JavaScript. It loaded JSZip from a CDN. The standalone version keeps the original responsive layout, logo and light and dark themes.

## Standalone source

- The page, styles and browser behavior live in [index.html](../dist/index.html), [styles.css](../dist/styles.css) and [app.js](../dist/app.js).
- The [export parser](../dist/lib/exports.js) separates file recognition, normalization and comparison from the interface. The [test suite](VERIFICATION.md) exercises those operations with synthetic records.
- Account and contact lists render up to 200 records at a time. Search still covers the full list.
- Keyboard controls, visible focus and status announcements support navigation across lists and pages.

## Bundled software

The app ships with JSZip 3.10.1 and its [upstream license](../dist/vendor/JSZIP-LICENSE.md). The [vendor script](../scripts/vendor.mjs) copies both files from the installed npm package. The browser loads the local bundle when the page opens.

## Sample data and screenshots

The [example files](../tests/fixtures/) use fictional accounts, names and phone numbers. The [browser test](../scripts/browser-smoke.mjs) uses those files to generate the [screenshot gallery](SCREENSHOTS.md).
