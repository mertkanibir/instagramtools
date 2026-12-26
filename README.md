<p align="center"><img src="dist/assets/mark.svg" width="54" alt="" /></p>
<h1 align="center">Instagram Tools</h1>

<p align="center">Explore your Instagram export in your browser. Review mutual follows, pending requests and synced contacts without uploading your files.</p>

<p align="center">
  <a href="#run-locally">Run locally</a> &nbsp; · &nbsp; <a href="#use-your-export">Use your data</a> &nbsp; · &nbsp; <a href="#15-second-demo">15-second demo</a> &nbsp; · &nbsp; <a href="docs/SCREENSHOTS.md">Screenshot gallery</a> &nbsp; · &nbsp; <a href="#privacy-and-storage">Privacy</a>
</p>

## 15-second demo

Filter a sample export by who follows back, switch to the dark grid and mark an account as reviewed.

https://github.com/user-attachments/assets/993058e2-1697-4ae7-b1ad-81753b0c504c

<p align="center">
  <a href="docs/preview.png"><img src="docs/preview.png" width="960" alt="Instagram Tools showing the connection mix on desktop and monthly follow dates in dark mode on a phone" /></a>
</p>

**Start with the demo.** Select a segment of the [connection chart](docs/screenshots/desktop-connections.png) to filter 1,420 fictional accounts. Switch to **Follow dates** to see which records have timestamps, then choose a month to inspect those accounts.

<details>
<summary>See the dark grid, follow dates, contacts and mobile views</summary>

<p align="center">
  <a href="docs/dark-grid.png"><img src="docs/dark-grid.png" width="960" alt="Dark mode with profile cards and review checkboxes" /></a>
</p>

<p align="center">
  <a href="docs/screenshots/desktop-dates.png"><img src="docs/screenshots/desktop-dates.png" width="960" alt="Monthly counts for the demo network" /></a>
</p>

<p align="center">
  <a href="docs/screenshots/desktop-contacts.png"><img src="docs/screenshots/desktop-contacts.png" width="960" alt="Fictional contacts with an alphabetical filter" /></a>
</p>

<p align="center">
  <a href="docs/screenshots/mobile-connections.png"><img src="docs/screenshots/mobile-connections.png" width="390" alt="Connection review on a phone" /></a>
</p>

</details>

## Run locally

Use Node.js 22 or newer. CI uses Node.js 24.

```sh
npm ci
npm start
```

Open [http://127.0.0.1:5180](http://127.0.0.1:5180). Set `PORT` to change the local port.

The demo also includes 24 pending requests and 16 fictional contacts. Preview a profile, mark it as **Done** and use **Filters** to review what remains.

For a smaller example, open **Import data → Choose files** and select all four JSON files in [`tests/fixtures/`](tests/fixtures/). The sample files have four accounts followed, three followers, two pending requests and four synced contacts.

You can also preview the app with Python alone. The complete app and ZIP library are in `dist/`. Run this command from the repository root and open the same address.

```sh
python3 -m http.server 5180 --bind 127.0.0.1 --directory dist
```

Use one server at a time. Both serve the app over HTTP so the browser can load its JavaScript modules.

## Use your export

Request an Instagram data download with followers, following, pending requests and any synced contacts you want to review. Choose JSON if you need contacts. Keep personal files outside this repository, especially outside the web server's `dist/` directory.

1. Click **Import data → Choose files** or drop your ZIP or extracted files onto the dashboard.
2. Select **all numbered parts of a list together**, such as `followers_1.json` and `followers_2.json`. The app combines them and removes duplicates.
3. Load both followers and following from the **same export** to compare the two lists.
4. Select a summary number or chart segment to open a list. Search by username or display name and switch between list and grid views. Imported lists show up to 200 records per page.
5. Select an account to see the available dates. **Open profile** visits Instagram. Check **Done** to mark the account as reviewed in the current list.
6. Switch to **Contacts** to filter by initial, search names or phone numbers, and copy a number.

Your first successful import removes all fictional records. Later imports replace only the categories they contain. For example, adding contacts keeps your connection lists. Selecting a single follower file later replaces the entire follower list. Before switching accounts or exports, choose **Your export → Clear imported lists** or reload the page.

| Category | Recognized filenames |
| --- | --- |
| Followers | `followers.json`, `followers_1.json` and other numbered parts |
| Following | `following.json` and numbered parts |
| Pending requests | `pending_follow_requests.json` and numbered parts |
| Synced contacts | `contacts_contact_info.json`, `synced_contacts.json` and numbered parts |

The three account lists also accept `.html` and `.htm` files with the same base names. The ZIP reader looks for these filenames in any folder and decompresses only matching files. The app can also identify an individual contacts JSON file by its `contacts_contact_info` collection.

If the app cannot recognize an empty HTML list, it rejects the selection and keeps your current data. Try a JSON export instead, especially for localized HTML.

Selections are limited to 100 MB of input and 100 MB of expanded data. The ZIP reader accepts up to 1,000 recognized files. For a larger export, extract it first and select only the files you need.

## What the lists mean

| List | What it shows |
| --- | --- |
| **All accounts** | Unique accounts from the available followers and following lists |
| **Mutuals** | Accounts that follow you and that you follow |
| **Followers** | All accounts following you at export time |
| **Don’t follow back** | Accounts you follow that are missing from your followers |
| **You don’t follow back** | Followers missing from the accounts you follow |
| **Pending** | Follow requests you sent that were pending at export time |
| **Following** | All accounts you followed at export time |
| **Contacts** | Names and phone numbers in the synced contacts export |

These lists reflect the downloaded snapshot. The app cannot check live relationships, unfollow an account or cancel a request. In the stats panel, a dash means the data is missing and a zero means the loaded list is empty.

**Follow dates** groups dated JSON records by UTC month. It shows six months ending with the latest recorded date in the selected list. Undated records appear in the coverage counts and stay out of monthly totals. A zero means no known dates for that month. This snapshot cannot show past unfollows or net growth.

## Privacy and storage

Instagram Tools is independent of Instagram and Meta. It never asks for your Instagram password or connects to the Instagram API.

The app processes your export in browser memory. It never uploads the selected files. Reloading or closing the page discards imported lists and contacts.

**Done marks for imported accounts persist across reloads.** For each checked account, the app saves the list name and username in local storage under `instagramToolsDone-v1`. Marks belong to the browser and site origin and can carry over between exports on the same device. Uncheck an individual mark or open **Privacy & storage → Clear saved marks** and confirm. Demo marks last only for the current demo session.

The browser requests the page and bundled assets from the static host. Portraits belong to the fictional demo. Imported accounts use initials and the app never requests a profile image. The app includes no analytics, remote fonts or third-party scripts loaded over the network. Clicking **Open profile** opens Instagram in a separate tab.

## Source map

| File | Responsibility |
| --- | --- |
| `dist/index.html` | Page structure and accessible controls |
| `dist/styles.css` | Layout, system dark theme and responsive styles |
| `dist/app.js` | Browser state, rendering, file selection, tabs and Done marks |
| `dist/lib/exports.js` | File recognition, parsing, normalization and set comparison |
| `dist/lib/mix.js`, `activity.js`, `counts.js` | Relationship chart, monthly records and count formatting |
| `dist/lib/demo.js` | Fictional sample network |
| `dist/assets/` | Local artwork, demo portraits, logo and fonts |
| `dist/vendor/` | Bundled JSZip 3.10.1 and upstream license |
| `scripts/serve.mjs` | Local static preview server, bound to loopback |
| `scripts/browser-smoke.mjs` | End-to-end checks and reproducible screenshots |
| `tests/fixtures/` | Synthetic account and contact exports |

See [architecture and import behavior](docs/ARCHITECTURE.md), [source provenance](docs/PROVENANCE.md), and the [screenshot gallery](docs/SCREENSHOTS.md).

## Verification

<p align="center">
  <a href="https://developer.mozilla.org/en-US/docs/Web/HTML"><img src="https://img.shields.io/badge/HTML5-E34F26?style=plastic&logo=html5&logoColor=white" alt="HTML5" /></a>
  <a href="https://developer.mozilla.org/en-US/docs/Web/CSS"><img src="https://img.shields.io/badge/CSS3-1572B6?style=plastic&logoColor=white" alt="CSS3" /></a>
  <a href="https://developer.mozilla.org/en-US/docs/Web/JavaScript"><img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=plastic&logo=javascript&logoColor=black" alt="JavaScript" /></a>
</p>

<p align="center">
  <a href="https://stuk.github.io/jszip/"><img src="https://img.shields.io/badge/JSZip-D4A000?style=plastic&logoColor=white" alt="JSZip" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js%2024-339933?style=plastic&logo=nodedotjs&logoColor=white" alt="Node.js 24" /></a>
  <a href="https://playwright.dev/"><img src="https://img.shields.io/badge/Playwright-2EAD33?style=plastic&logoColor=white" alt="Playwright" /></a>
</p>

After `npm ci`, install Chromium and run both the unit and browser suites.

```sh
npx playwright install chromium
npm run check
```

Use `npm test` for unit tests alone or `npm run test:browser` for the Chromium checks. Run `npm run screenshots` to regenerate the gallery with demo data. The [verification guide](docs/VERIFICATION.md) describes coverage and expected results.

## Reporting issues and contributing

Include your browser version, file format, steps to reproduce, expected result and actual result. Use **synthetic data only** in issues, pull requests, test files, logs and screenshots. Start with the demo fixtures and change the fields needed to reproduce the problem. Never attach a real export, account list or contact record.

## Static hosting

Publish only the contents of `dist/` on a static host you trust. There is no build step or application backend. Configure access on the host and keep personal exports outside the served directory.

Run `npm run vendor` after an intentional JSZip dependency update to refresh the bundle and license together.

## License

Instagram Tools is available under the [MIT License](LICENSE). The bundled copy of JSZip retains its [upstream license](dist/vendor/JSZIP-LICENSE.md). [DM Sans](dist/vendor/dm-sans-LICENSE.txt) and [Fraunces](dist/vendor/fraunces-LICENSE.txt) use the SIL Open Font License 1.1.
