# Architecture

Instagram Tools is a static page with browser-local state. `dist/` is both the editable source and the deployable output. Node.js is used only for development and verification.

```mermaid
flowchart LR
  Files[Selected JSON / HTML / ZIP] --> Read[Read recognized files locally]
  Read --> Parse[Parse and normalize]
  Parse --> Patch[Complete category patch]
  Patch --> Memory[In-memory state]
  Memory --> Sets[Set differences and filters]
  Sets --> UI[Accounts and contacts]
  UI --> Marks[Done list/username pairs]
  Marks --> Storage[Browser local storage]
```

## Import lifecycle

The initial view reads a deterministic [fictional snapshot](../dist/lib/demo.js). Demo accounts have no outbound URLs. A first successful import creates a fresh empty state before applying the parsed categories. Neither demo contacts nor demo review marks can carry over to a real export.

1. `readSelection()` reads individual files or opens a ZIP with the bundled JSZip. The ZIP reader normalizes paths and decompresses only recognized connection and contact files.
2. `parseEntries()` collects the selected categories in a temporary object. It combines all numbered parts of each category and removes duplicates. The `loaded` set tracks which categories were present, including empty lists.
3. `applyImport()` replaces only the categories in `loaded`. Loading contacts leaves the account lists intact. Selecting a single follower file replaces the entire follower list, so select all numbered parts together.

If a recognized file fails validation, the app rejects the whole selection before calling `applyImport()`. This preserves previously loaded data. The file picker is disabled during an import, and the page ignores additional drops until the import finishes.

## Recognizing exports

`classify()` uses the filename patterns in the [usage guide](../README.md#use-your-export). Individual JSON files can also be recognized by a `contacts_contact_info` array. A malformed JSON file with an unrelated name is ignored.

`collectJson()` reads Instagram's `string_list_data`, direct `username`, `href` and `label_values` account records. An empty array or a recognized empty collection can represent a list with zero accounts.

`collectHtml()` reads profile links and their labels from a detached HTML document. To accept an empty export, the parser requires Instagram branding, a matching English title or heading for the category, and no links with an `href` attribute. This keeps unrelated HTML from clearing a loaded list. If the markup is ambiguous or localized, use JSON. The app never inserts imported markup into the live page.

`collectContacts()` reads names and phone numbers from `string_map_data` in the contacts collection. It skips records without phone numbers. Deduplication strips formatting punctuation but retains country codes and the leading plus sign.

## Account normalization

`cleanUser()` removes an initial `@`, lowercases usernames and accepts Instagram profile links, including the `/_u/username` form. It checks the hostname against `instagram.com` and `www.instagram.com`, filters known non-profile routes and allows 1–30 letters, digits, dots or underscores in the normalized username.

The app deduplicates accounts by normalized username and builds a new HTTPS Instagram profile link for each account. It escapes account names, usernames, contact names and phone numbers before rendering.

## Comparison semantics

`connectionLists()` builds sets of usernames and computes both differences once the user has imported both connection categories.

```text
All accounts           = following ∪ followers
Mutuals                = following ∩ followers
Don’t follow back      = following − followers
You don’t follow back  = followers − following
```

If the followers export is empty, every account in following appears in the first list. If the followers export is missing, the comparison stays unavailable. The stats panel uses `—` for missing data and `0` for an empty list.

The [ring chart](../dist/lib/mix.js) divides the union into three disjoint lists. The legend offers the same navigation as the segments. Pending requests stay separate.

## Recorded dates

The parser preserves valid positive Unix seconds from JSON string-list and direct username records. [Follow dates](../dist/lib/activity.js) groups the selected category by UTC month. Undated accounts contribute to the undated count alone. An empty category, a missing category and an undated category have different display states. The latest known record anchors the six-month chart. Selecting a bar filters the corresponding list to that month.

The date shown in a row belongs to the displayed record. For mutuals and the combined list, following takes precedence when both categories contain the same username. Account details show the available dates from each category separately.

## Rendering and accessibility

Search covers the full list before pagination. Pages display up to 200 imported accounts or contacts, or 24 demo records. A new search, list choice or import resets pagination. Moving between pages brings the first new result into view and focuses the results panel.

Both tab strips use a single tab stop. Left and right arrows, Home and End move focus and activate a tab. Each tab identifies its panel. Status messages are announced to assistive technology. The app follows system dark mode and reduced-motion preferences. A manual theme switch affects the current page.

## Storage and deployment

Only imported reviews persist. The app saves checked list and username pairs under `instagramToolsDone-v1` in local storage. Marking a pending request has no effect on the same username in a different list. Marks are shared across exports opened in the same browser profile and origin. If storage is unavailable, marks last until reload and the app displays a notice.

The local preview serves files from `dist/` on `127.0.0.1`. It has no import endpoint. The browser reads user-selected files directly. Any static host can serve the same directory and control access to it.

JSZip is copied from its pinned npm package into `dist/vendor/` by `scripts/vendor.mjs`. Playwright is a development-only dependency. See [source provenance](PROVENANCE.md) for artwork and dependency details.

## Known limits

The app works with a downloaded snapshot. Format changes may require parser updates. Contacts require JSON. Account lists accept JSON and HTML.

Pagination limits rendered elements, but the browser still holds the imported records in memory. The 100 MB input and expanded-data checks limit accidental overloading. Use only exports you trust.
