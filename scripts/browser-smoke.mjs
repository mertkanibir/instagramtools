import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';
import JSZip from 'jszip';
import { createPreviewServer } from './serve.mjs';
const screenshots = process.argv.includes('--screenshots');
const server = createPreviewServer().listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;
const engine = process.env.PLAYWRIGHT_BROWSER === 'webkit' ? webkit : chromium;
const browser = await engine.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, colorScheme: 'light', reducedMotion: 'reduce' });
const errors = [], externalRequests = [];
context.on('request', request => { if (new URL(request.url()).origin !== origin) externalRequests.push(request.url()); });
const page = await context.newPage();
page.setDefaultTimeout(10000);
page.on('pageerror', error => errors.push(error.message));
const fixturePath = name => fileURLToPath(new URL('../tests/fixtures/' + name, import.meta.url));
const upload = names => page.locator('#fileInput').setInputFiles(names.map(fixturePath));
const shot = async name => {
  if (!screenshots) return;
  await page.mouse.move(0, 0);
  await page.evaluate(async () => {
    scrollTo(0, 0);
    await document.fonts.ready;
    await Promise.all([...document.images].map(image => image.decode()));
  });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('toast')).opacity === '0');
  await page.screenshot({ path: fileURLToPath(new URL('../docs/screenshots/' + name, import.meta.url)), animations: 'disabled', fullPage: name === 'desktop-contacts.png' });
};
try {
  if (screenshots) await mkdir(new URL('../docs/screenshots/', import.meta.url), { recursive: true });
  await page.goto(origin);
  await page.waitForFunction(() => document.querySelector('#total').textContent === (1420).toLocaleString());
  await page.evaluate(() => document.fonts.ready);
  const activeList = () => page.locator('.tab[aria-selected="true"]').getAttribute('data-list');
  const rows = page.locator('.person-row');
  const stillLocal = () => page.evaluate(() => localStorage.getItem('instagramToolsDone-v1'));
  assert.equal(await page.locator('#sourceName').innerText(), 'Demo data');
  assert.equal(await page.locator('a[href]').count(), 0, 'Demo profiles never link to real accounts');
  assert.equal(await page.locator('.portrait').first().isVisible(), true);
  await shot('desktop-connections.png');
  await page.locator('#showDates').click();
  assert.equal(await page.locator('#bars button').count(), 6);
  assert.match(await page.locator('#dateCoverage').innerText(), /0 undated/);
  await shot('desktop-dates.png');
  await page.locator('#dateSeries').selectOption('pending');
  await page.locator('#bars button').last().click();
  assert.equal(await activeList(), 'pending');
  assert.equal(await rows.count(), 12);
  assert.match(await page.locator('#listCount').innerText(), /Nov 2026/);
  await page.locator('#clearFilters').click();
  assert.equal(await rows.count(), 24);
  await page.locator('#showMix').click();
  const mutual = page.locator('#legend [data-list="mutual"]');
  await mutual.focus();
  assert.equal(await page.locator('#total').innerText(), '58.6%');
  await mutual.press('Enter');
  assert.equal(await activeList(), 'mutual');
  await page.locator('#segments [data-list="notback"]').click();
  assert.equal(await activeList(), 'notback');
  await page.locator('.stat[data-list="following"]').click();
  assert.equal(await activeList(), 'following');
  await page.locator('#tab-all').click();
  await page.locator('.row-link').first().click();
  await page.getByText('Fictional demo account').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#grid').click();
  assert.equal(await page.locator('#rows.grid').isVisible(), true);
  await shot('desktop-grid.png');
  await page.locator('#list').click();
  await page.getByRole('checkbox', { name: 'Mark @sofia.frames as done' }).check();
  assert.equal(await stillLocal(), null, 'Demo reviews must never write to persistent storage');
  await page.locator('#filterMenu summary').click();
  await page.locator('#review').selectOption('done');
  assert.equal(await rows.count(), 1);
  await page.locator('#review').selectOption('todo');
  await page.locator('#sort').selectOption('name');
  assert.equal(await page.getByRole('checkbox', { name: 'Mark @sofia.frames as done' }).count(), 0);
  const handles = await page.locator('.username').allTextContents();
  assert.deepEqual(handles, [...handles].sort((a, b) => a.localeCompare(b)));
  await page.locator('#showResults').click();
  await page.locator('#clearFilters').click();
  await page.locator('#contactsMode').click();
  await shot('desktop-contacts.png');
  await page.locator('#letters').getByRole('button', { name: 'S', exact: true }).click();
  assert.equal(await page.locator('.contact-card').count(), 1);
  await page.locator('#allContacts').click();
  await page.locator('#contactSearch').fill('2025550101');
  assert.equal(await page.locator('.contact-card').count(), 1);
  await page.locator('#contactSearch').fill('');
  await page.locator('#connectionsMode').click();
  await page.reload();
  await page.locator('.person-row').first().waitFor();
  assert.equal(await page.getByRole('checkbox', { name: 'Mark @sofia.frames as done' }).isChecked(), false);
  for (const width of [320, 390, 476, 520, 521, 760, 761, 820, 919, 920, 1024, 1200]) {
    await page.setViewportSize({ width, height: 844 });
    const overflow = await page.evaluate(() => ['.topbar-inner', '.stats', '#mix', '.toolbar', '.person-row', 'body'].filter(selector => {
      const node = document.querySelector(selector);
      return node.scrollWidth > node.clientWidth + 1;
    }));
    assert.deepEqual(overflow, [], 'No dashboard overflow at ' + width + 'px');
    const art = await page.locator('.decoration').boundingBox();
    const stats = await page.locator('.stats').boundingBox();
    assert.ok(stats.x + stats.width <= art.x + 10 || stats.y >= art.y + art.height - 5, 'Artwork clears totals at ' + width + 'px');
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('mobile-connections.png');
  await page.locator('.tab-scroll.forward').click();
  assert.ok(await page.locator('#accountTabs').evaluate(el => el.scrollLeft) > 0);
  await page.locator('.tab-scroll.backward').click();
  await page.locator('#contactsMode').click();
  await shot('mobile-contacts.png');
  await page.locator('#connectionsMode').click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  await shot('mobile-dark.png');
  await page.setViewportSize({ width: 1440, height: 960 });
  await shot('desktop-dark.png');
  await page.locator('#theme').click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  await page.emulateMedia({ colorScheme: 'light' });
  // Rejecting a malformed export in the picker must preserve the demo snapshot.
  await page.locator('.header-actions .primary').click();
  await page.locator('#fileInput').setInputFiles({ name: 'following.json', mimeType: 'application/json', buffer: Buffer.from('{bad') });
  await page.locator('#importError').filter({ hasText: /not valid JSON/ }).waitFor();
  assert.equal(await page.locator('#statFollowing').innerText(), '968');
  await page.locator('#clearData').click();
  await page.getByText('Your lists will show up here').waitFor();
  await shot('desktop-empty.png');
  assert.equal(await page.locator('#statFollowing').innerText(), '—');
  await page.locator('#source').click();
  await page.locator('#loadDemo').click();
  assert.equal(await page.locator('#statPending').innerText(), '24');
  // A first successful real import must drop *every* demo category.
  await page.locator('.header-actions .primary').click();
  const picker = page.waitForEvent('filechooser');
  await page.locator('#chooseBtn').click();
  await (await picker).setFiles(fixturePath('following.json'));
  await page.getByText('Load both connection lists').waitFor();
  assert.equal(await page.locator('#statFollowing').innerText(), '4');
  assert.equal(await page.locator('#statFollowers').innerText(), '—');
  assert.equal(await page.locator('#statPending').innerText(), '—');
  assert.equal(await page.locator('.contact-card').count(), 0);
  assert.equal(await page.locator('.person-row').count(), 0, 'Missing followers must not imply four non-followers');
  await page.locator('#showDates').click();
  assert.equal(await page.locator('#dateCoverage').innerText(), '0 dated · 4 undated');
  assert.equal(await page.locator('#bars button').count(), 0, 'Missing dates must not render zero bars');
  await page.locator('#dateSeries').selectOption('followers');
  assert.equal(await page.locator('#dateCoverage').innerText(), 'List missing');
  await upload(['followers_1.json', 'pending_follow_requests.json', 'contacts_contact_info.json']);
  await page.locator('.person-row').first().waitFor();
  assert.equal(await page.locator('#statFollowers').innerText(), '3');
  assert.equal(await page.locator('#statNotBack').innerText(), '3');
  assert.equal(await page.locator('#statPending').innerText(), '2');
  assert.equal(await page.locator('.person-row').count(), 3);
  await shot('desktop-imported.png');
  await page.locator('#search').fill('morgan');
  assert.equal(await page.locator('.person-row').count(), 1);
  await page.getByRole('checkbox', { name: 'Mark @demo.morgan as done' }).check();
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('instagramToolsDone-v1'))), ['notback:demo.morgan']);
  const href = await page.getByRole('link', { name: 'Open profile' }).getAttribute('href');
  assert.equal(href, 'https://www.instagram.com/demo.morgan/');
  await page.locator('#search').fill('');
  await page.getByRole('tab', { name: /^Pending/ }).click();
  assert.equal(await page.locator('.person-row').count(), 2);
  await page.getByRole('tab', { name: /^Pending/ }).press('ArrowLeft');
  assert.equal(await page.locator('#tab-notfollowing').getAttribute('aria-selected'), 'true');
  assert.equal(await page.locator('.person-row').count(), 2);
  await page.getByRole('tab', { name: 'Contacts', exact: true }).click();
  assert.equal(await page.locator('.contact-card').count(), 4);
  await page.locator('#contactSearch').fill('0102');
  assert.equal(await page.locator('.contact-card').count(), 1);
  // Start with one filtered result. The offline import resets the filter and
  // replaces the grid, then Chromium resolves the inline SVGs on a render pass.
  await context.setOffline(true);
  await upload(['contacts_contact_info.json']);
  await page.waitForFunction(() => {
    const icons = document.querySelectorAll('#contactsPanel .contact-card .icon use');
    return icons.length === 4 && [...icons].every(icon => icon.getBBox().width > 0);
  });
  assert.equal(await page.locator('#statFollowing').innerText(), '4', 'Contacts import must retain connections');
  await context.setOffline(false);
  await page.getByRole('tab', { name: 'Connections', exact: true }).click();
  await page.getByRole('tab', { name: /^Don’t follow back/ }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'Mobile should not overflow horizontally');
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.reload();
  assert.equal(await page.locator('#statFollowing').innerText(), '968', 'Reload must return to demo records');
  assert.equal(await page.getByText('@demo.morgan').count(), 0, 'Imported records must not persist');
  await upload(['followers_1.json', 'following.json']);
  await page.getByRole('checkbox', { name: 'Mark @demo.morgan as done' }).waitFor();
  assert.equal(await page.getByRole('checkbox', { name: 'Mark @demo.morgan as done' }).isChecked(), true);
  // Real ZIP import, including split follower files and irrelevant archive entries.
  const zip = new JSZip();
  for (const name of ['followers_1.json', 'following.json', 'pending_follow_requests.json']) zip.file('connections/' + name, await readFile(fixturePath(name)));
  zip.file('messages/ignored.json', 'not json');
  const buffer = await zip.generateAsync({ type: 'nodebuffer' });
  await page.locator('#fileInput').setInputFiles({ name: 'synthetic-export.zip', mimeType: 'application/zip', buffer });
  await page.locator('#statPending').filter({ hasText: '2' }).waitFor();
  assert.equal(await page.locator('#statNotBack').innerText(), '3');
  // A misleading filename must not turn a failed import into an empty list.
  const htmlFile = (name, html) => ({ name, mimeType: 'text/html', buffer: Buffer.from(html) });
  await page.locator('#fileInput').setInputFiles([
    htmlFile('following.html', '<a href="https://www.instagram.com/demo.avery/">Avery</a>'),
    htmlFile('followers.html', '<h2>Notes</h2><p>No profile links here.</p>'),
  ]);
  await page.getByRole('status').filter({ hasText: /followers\.html.*supported Instagram followers/ }).waitFor();
  assert.equal(await page.locator('#statFollowing').innerText(), '4');
  assert.equal(await page.locator('#statFollowers').innerText(), '3');
  assert.equal(await page.locator('#statNotBack').innerText(), '3');
  // HTML imports are parsed inertly; only exact Instagram origins become profiles.
  await page.locator('#fileInput').setInputFiles(htmlFile('following.html', '<a href="https://www.instagram.com/_u/demo.avery/">Avery</a><a href="https://instagram.com.evil.test/evil">Wrong origin</a><img src="https://example.test/private"><script>window.untrustedRan=true</script>'));
  await page.locator('#statFollowing').filter({ hasText: '1' }).waitFor();
  assert.equal(await page.locator('#statNotBack').innerText(), '0');
  assert.equal(await page.evaluate(() => window.untrustedRan), undefined);
  // An unrecognized link is different from a genuinely empty export.
  const header = '<header><img alt="Instagram"><h1>Followers</h1></header>';
  await page.locator('#fileInput').setInputFiles(htmlFile('followers_1.htm', header + '<main><a href="https://example.test/demo">Demo</a></main>'));
  await page.getByRole('status').filter({ hasText: /followers_1\.htm.*supported Instagram followers/ }).waitFor();
  assert.equal(await page.locator('#statFollowers').innerText(), '3');
  await page.locator('#fileInput').setInputFiles(htmlFile('followers_1.htm', header + '<main></main>'));
  await page.locator('#statFollowers').filter({ hasText: '0' }).waitFor();
  assert.equal(await page.locator('#statNotBack').innerText(), '1');
  // Malformed import reports the issue and leaves the last complete data intact.
  await page.locator('#fileInput').setInputFiles({ name: 'following.json', mimeType: 'application/json', buffer: Buffer.from('{bad') });
  await page.getByRole('status').filter({ hasText: /not valid JSON/ }).waitFor();
  assert.equal(await page.locator('#statFollowing').innerText(), '1');
  await page.locator('#fileInput').setInputFiles({ name: 'following.json', mimeType: 'application/json', buffer: Buffer.from('{"unrelated":true}') });
  await page.getByRole('status').filter({ hasText: /supported Instagram following/ }).waitFor();
  assert.equal(await page.locator('#statFollowing').innerText(), '1');
  await page.locator('#fileInput').setInputFiles({ name: 'following.json', mimeType: 'application/json', buffer: Buffer.from('[]') });
  await page.locator('#statFollowing').filter({ hasText: '0' }).waitFor();
  assert.equal(await page.locator('#statNotBack').innerText(), '0');
  await page.locator('#fileInput').setInputFiles({ name: 'contacts_contact_info.json', mimeType: 'application/json', buffer: Buffer.from('{"contacts_contact_info":[]}') });
  await page.getByRole('tab', { name: 'Contacts', exact: true }).click();
  await page.getByText('This export contains no synced contacts.').waitFor();
  // Large imports keep the DOM bounded while search still covers every record.
  await page.locator('#fileInput').setInputFiles([
    { name: 'followers_1.json', mimeType: 'application/json', buffer: Buffer.from('[]') },
    { name: 'following.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(Array.from({ length: 500 }, (_, i) => ({ username: `bulk.account${i}` })))) },
  ]);
  await page.getByRole('tab', { name: 'Connections', exact: true }).click();
  await page.locator('#statFollowing').filter({ hasText: '500' }).waitFor();
  assert.equal(await page.locator('.person-row').count(), 200);
  assert.equal(await page.locator('#accountsPrevious').isDisabled(), true);
  await page.locator('#accountsNext').click();
  assert.equal(await page.locator('.person-row .username').first().innerText(), '@bulk.account200');
  await page.locator('#accountsNext').click();
  assert.equal(await page.locator('.person-row').count(), 100);
  assert.equal(await page.locator('#accountsNext').isDisabled(), true);
  await page.locator('#search').fill('bulk.account499');
  assert.equal(await page.locator('.person-row').count(), 1);
  assert.equal(await page.locator('#accountPagination').isVisible(), false);
  await page.locator('#search').fill('');
  assert.equal(await page.locator('#accountsPage').innerText(), 'Page 1 of 3');
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    if (await page.locator('#accountsPrevious').isEnabled()) await page.locator('#accountsPrevious').click();
    await page.locator('#accountsNext').click();
    const first = await page.locator('.person-row').first().boundingBox();
    assert.ok(first.y >= 0 && first.y + first.height <= 844, 'New page must show its first account after mobile document scrolling');
    assert.equal(await page.locator('.person-row .username').first().innerText(), '@bulk.account200');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'rows');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  }
  await page.setViewportSize({ width: 1440, height: 960 });
  const contacts = { contacts_contact_info: Array.from({ length: 250 }, (_, i) => ({ string_map_data: { 'First Name': { value: `Contact${i}` }, 'Contact Information': { value: `+1 999 000 ${String(i).padStart(4, '0')}` } } })) };
  await page.locator('#fileInput').setInputFiles({ name: 'contacts_contact_info.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(contacts)) });
  await page.getByRole('tab', { name: 'Contacts', exact: true }).click();
  await page.getByText('250 synced contacts', { exact: true }).waitFor();
  assert.equal(await page.locator('.contact-card').count(), 200);
  await page.locator('#contactsNext').click();
  assert.equal(await page.locator('.contact-card').count(), 50);
  assert.equal(await page.locator('#contactsNext').isDisabled(), true);
  await page.locator('#contactSearch').fill('Contact249');
  assert.equal(await page.locator('.contact-card').count(), 1);
  assert.equal(await page.locator('#contactPagination').isVisible(), false);
  // Clearing saved reviews is explicit and does not clear imported lists.
  await page.locator('.privacy').click();
  await page.locator('#clearMarks').click();
  assert.equal(JSON.parse(await stillLocal()).length, 1);
  await page.locator('#clearMarks').click();
  assert.deepEqual(JSON.parse(await stillLocal()), []);
  assert.equal(await page.locator('#statFollowing').innerText(), '500');
  // A drop outside the file picker goes through the same parser.
  await page.evaluate(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['[{"username":"dropped"}]'], 'following.json', { type: 'application/json' }));
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true }));
  });
  await page.waitForFunction(() => document.querySelector('#statFollowing').textContent === '1');
  await page.locator('#connectionsMode').click();
  assert.equal(await page.locator('.username').innerText(), '@dropped');
  assert.deepEqual(errors, [], 'No browser errors');
  assert.deepEqual(externalRequests, [], 'No external resource, upload, telemetry, or imported HTML network requests');
  console.log('Browser checks passed for demo isolation, interactive charts, JSON/HTML/ZIP and drop imports, pagination, filters, keyboard tabs, review storage, contacts, offline use, responsive layouts, themes and local requests.');
} finally {
  await browser.close();
  server.close();
  await once(server, 'close');
}
