# Source provenance

Instagram Tools began as a single HTML page with inline styles and JavaScript. The standalone dashboard runs from `dist/` and keeps its dependencies and artwork on the same origin.

## Dashboard

- [HTML and inline SVG controls](../dist/index.html), [styles](../dist/styles.css), the [heart camera mark](../dist/assets/mark.svg) and [browser behavior](../dist/app.js) are part of this project.
- The [export parser](../dist/lib/exports.js) separates file recognition, normalization and comparison from the interface.
- The [relationship ring](../dist/lib/mix.js) and [date chart](../dist/lib/activity.js) are drawn directly from the active records.
- [Sample data](../dist/lib/demo.js) and [fixture files](../tests/fixtures/) use fictional names, handles and demonstration phone numbers. The [browser test](../scripts/browser-smoke.mjs) uses these records to generate the [screenshot gallery](SCREENSHOTS.md).

## Bundled software and type

The app ships with JSZip 3.10.1 and its [upstream license](../dist/vendor/JSZIP-LICENSE.md). The [vendor script](../scripts/vendor.mjs) copies both files from the installed npm package.

The Latin variable fonts below ship as local WOFF2 files under the SIL Open Font License 1.1.

| Asset | Source package | License |
| --- | --- | --- |
| [DM Sans](../dist/assets/dm-sans.woff2) | [@fontsource-variable/dm-sans 5.3.1](https://www.npmjs.com/package/@fontsource-variable/dm-sans/v/5.3.1) | [DM Sans license](../dist/vendor/dm-sans-LICENSE.txt) |
| [Fraunces Italic](../dist/assets/fraunces-italic.woff2) | [@fontsource-variable/fraunces 5.3.2](https://www.npmjs.com/package/@fontsource-variable/fraunces/v/5.3.2) | [Fraunces license](../dist/vendor/fraunces-LICENSE.txt) |

## Artwork

The built-in OpenAI image generation tool produced the [camera illustration](../dist/assets/camera.webp) and [portrait sheet](../dist/assets/portraits.webp) for this dashboard. Both use WebP compression. CSS selects a portrait from the sheet only for demo accounts. Imported records always use initials.

<details>
<summary>Camera prompt</summary>

```text
Use case: stylized-concept. Asset type: transparent 3D illustration for a playful premium social media analytics dashboard. A retrofuturist candy camera floating in midair, surrounded by 2 small tactile social media trinkets. Landscape wide 3:2 image, real transparent background. The central main subject is a gorgeous plump glossy 3D rose pink and tangerine compact digital point and shoot camera toy seen at slight three-quarter angle from above with visible top and right side, front facing the viewer slightly left, tilted 12 degrees counterclockwise, a striking huge round protruding stepped lens with opal rainbow chrome silver rim, jewel-like deep purple and blue optical glass center with elegant specular reflections, coral pink body with soft bevels, small silver flash, lilac shutter button. One glossy vivid red inflated love heart floats near upper right of camera. One small lavender chat bubble with three embossed pale white dots floats at lower left, behind the camera. Add a pair tiny four-point star sparkles in chrome yellow. Futuristic candy-coated Y2K pop aesthetic, meticulous high-end product design render, soft clay forms and reflective gel translucent plastic finishes, warm peach bounce light, deliciously saturated, deliberate clean composition. True transparent cutout. All subjects fully visible, safely padded, no clipping. No background, no surfaces, no floor, no large shadows, no logo, no words, no type, no people, no UI mockup, no geometric platform.
```

</details>

<details>
<summary>Portrait prompt</summary>

```text
Use case: photorealistic-natural. Asset type: square portrait contact sheet for fictional demo user avatars. Deliver a perfect REGULAR 4 by 4 GRID of exactly 16 different beautiful full-bleed square photos (4 equally sized columns, 4 equally sized rows), 1:1 square overall canvas. Every square is filled with a different close-up real-looking candid lifestyle portrait photo of a fictional adult indie creative in their 20s or 30s, shoulders to head, shot on various cameras and film stocks in outdoor or studio light. A mixture of genders, skin tones and hairstyles, art-forward stylish designers and photographers, some smiling. Each photo has a different dominant color backdrop, incorporate golden hour against a natural landscape, bright pink studio backdrop, urban cafe, turquoise sky, deep lush green, sunlit pastel yellow, forest, a black-and-white composition, beach and flowers. Each portrait is centered with entire face visible and naturally positioned for a circular profile crop. First row from left to right: a smiling woman with dark bob hair in warm sun against a pale yellow background, young man with stubble in a baseball cap against blue sky, black woman with curly hair and golden earrings on peach background, stylish Asian man in transparent eyeglasses against a city backdrop. Diverse stylish remaining subjects. Texture and spontaneity, preserve natural skin texture. Absolutely zero margins, spacing, border, or padding between images and around the edges. No text anywhere, no letters or numbers, no rounded corners, no frames, no gridlines, no watermark. 16 distinctly different people. Entire output is a square grid of 16 contiguous pictures.
```

</details>
