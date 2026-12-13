import { applyImport, connectionLists, parseEntries, readSelection } from './lib/exports.js';
import { shortCount } from './lib/counts.js';
import { demoData } from './lib/demo.js';
import { createMix } from './lib/mix.js';
import { createActivity, monthOf, monthLabel } from './lib/activity.js';

const $ = id => document.getElementById(id);
const DONE_KEY = 'instagramToolsDone-v1';
const PAGE_SIZE = 200;
const realMarks = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(DONE_KEY) || '[]');
    return new Set(Array.isArray(saved) ? saved.filter(item => typeof item === 'string') : []);
  } catch { return new Set(); }
})();
const demoMarks = new Set();
const pages = { accounts: 1, contacts: 1 };
const labels = {
  mutual: 'Mutual', notback: 'Not following back', notfollowing: 'Follows you',
  pending: 'Request pending', following: 'Following', followers: 'Follower',
};
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const renderMix = createMix($('mix'), chooseSummary);
const resetActivity = createActivity($('mix'), chooseSummary);
const emptyData = () => ({ followers: [], following: [], pending: [], contacts: [], loaded: new Set() });
const state = { active: 'all', mode: 'connections', grid: false, initial: '', month: null, demo: true };
let data = demoData();
let lists, followers, following, comparable;
let visibleAccounts = [], visibleContacts = [], importing = false;
const marks = () => state.demo ? demoMarks : realMarks;
const markKey = account => state.active + ':' + account.username;
const isMarked = account => marks().has(markKey(account));
const byUsername = accounts => new Map(accounts.map(account => [account.username, account]));

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}

function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $('toast').classList.remove('show'), 4000);
}

function emptyState(title, message, action = '') {
  const button = action === 'import' ? '<button class="control" data-dialog="importDialog">Import data</button>'
    : action === 'reset' ? '<button class="control" data-reset>Clear filters</button>' : '';
  return `<div class="empty"><div class="empty-icon">${icon(action === 'import' ? 'upload' : action === 'reset' ? 'search' : 'check')}</div>
    <h3>${escapeHtml(title)}</h3><p>${escapeHtml(message)}</p>${button}</div>`;
}

function currentPage(items, kind) {
  const pageSize = state.demo ? 24 : PAGE_SIZE;
  const count = Math.max(1, Math.ceil(items.length / pageSize));
  pages[kind] = Math.min(pages[kind], count);
  $(kind === 'accounts' ? 'accountPagination' : 'contactPagination').hidden = count <= 1;
  $(kind + 'Previous').disabled = pages[kind] === 1;
  $(kind + 'Next').disabled = pages[kind] === count;
  $(kind + 'Page').textContent = `Page ${pages[kind].toLocaleString()} of ${count.toLocaleString()}`;
  const start = (pages[kind] - 1) * pageSize;
  return items.slice(start, start + pageSize);
}

function avatar(person) {
  if (state.demo && Number.isInteger(person.portrait)) {
    const x = (person.portrait % 4) * 100 / 3;
    const y = Math.floor(person.portrait / 4) * 100 / 3;
    return `<span class="avatar portrait" aria-hidden="true" style="background-position:${x}% ${y}%"></span>`;
  }
  const name = person.name || person.username;
  const words = name.split(/[\s._]+/).filter(Boolean);
  const initials = words.length >= 2 ? [words[0], words.at(-1)].map(word => [...word][0]).join('') : [...name].slice(0, 2).join('');
  const tone = [...name].reduce((n, ch) => n + ch.codePointAt(0), 0) % 6;
  return `<span class="avatar tone-${tone}" aria-hidden="true">${escapeHtml(initials.toUpperCase())}</span>`;
}

function relationship(account) {
  if (state.active === 'pending') return 'pending';
  if (!comparable) return data.loaded.has('following') ? 'following' : 'followers';
  if (!following.has(account.username)) return 'notfollowing';
  return followers.has(account.username) ? 'mutual' : 'notback';
}

function tag(account) {
  const kind = relationship(account);
  const symbol = { followers: 'notfollowing', following: 'notback' }[kind] || kind;
  return `<span class="status-tag ${kind}">${icon(symbol)}${labels[kind]}</span>`;
}

function dateText(account) {
  return account?.timestamp ? dateFormat.format(account.timestamp * 1000) : '—';
}

function profileLink(account) {
  return `<a class="row-link" href="${escapeHtml(account.href)}" target="_blank" rel="noopener noreferrer" aria-label="Open profile"><span>Open profile</span>${icon('external')}</a>`;
}

function personRow(account, index) {
  const marked = isMarked(account);
  const username = escapeHtml(account.username);
  const name = account.name && account.name.toLowerCase() !== account.username ? account.name : '';
  const action = state.demo
    ? `<button class="row-link" data-profile="${index}" aria-label="Preview @${username}"><span>Preview</span>${icon('arrow')}</button>`
    : profileLink(account);
  return `<article class="person-row${marked ? ' is-done' : ''}">
    <button class="person" data-profile="${index}" title="View account details">
      ${avatar(account)}
      <span class="person-name"><span class="username">@${username}</span>${name ? `<span class="display-name">${escapeHtml(name)}</span>` : ''}</span>
    </button>
    ${tag(account)}
    <span class="date">${dateText(account)}</span>
    ${action}
    <label class="done-control"><input class="done-checkbox" type="checkbox" data-index="${index}" aria-label="Mark @${username} as done" ${marked ? 'checked' : ''}>
      <span class="tick">${icon('check')}</span><span class="done-label">Done</span>
    </label>
  </article>`;
}

function openProfile(account) {
  const dates = state.active === 'pending' ? [['Request sent', account]]
    : [['Followed you', followers.get(account.username)], ['You followed', following.get(account.username)]];
  $('profileBody').innerHTML = `<div class="profile-banner"></div><div class="profile-content">
    ${avatar(account)}<h2 id="profileTitle">${escapeHtml(account.name || '@' + account.username)}</h2>
    ${account.name ? `<p>@${escapeHtml(account.username)}</p>` : ''}
    ${tag(account)}
    <dl>${dates.filter(([, record]) => record).map(([label, record]) => `<div><dt>${label}</dt><dd>${dateText(record)}</dd></div>`).join('')}</dl>
    ${state.demo ? '<p>Fictional demo account</p>' : profileLink(account)}
  </div>`;
  $('profileDialog').showModal();
}

function available(key) {
  if (key === 'all') return data.loaded.has('followers') || data.loaded.has('following');
  if (['mutual', 'notback', 'notfollowing'].includes(key)) return comparable;
  return data.loaded.has(key);
}

function updateProgress() {
  const accounts = lists[state.active];
  const done = marks().size ? accounts.reduce((n, item) => n + Number(isMarked(item)), 0) : 0;
  $('progress').hidden = !accounts.length;
  $('progress').style.setProperty('--progress', (accounts.length ? done / accounts.length * 100 : 0) + '%');
  $('progressLabel').textContent = `${done.toLocaleString()} of ${accounts.length.toLocaleString()} reviewed`;
}

function showAccounts() {
  const query = $('search').value.trim().toLowerCase().replace(/^@/, '');
  const review = $('review').value;
  const sort = $('sort').value;
  const filtered = !!query || review !== 'any' || state.month !== null;
  const items = lists[state.active].filter(account => {
    if (state.month !== null && monthOf(account) !== state.month) return false;
    if (review !== 'any' && isMarked(account) !== (review === 'done')) return false;
    return account.username.includes(query) || account.name.toLowerCase().includes(query);
  });
  if (sort === 'name') items.sort((a, b) => a.username.localeCompare(b.username));
  if (sort === 'newest' || sort === 'oldest') items.sort((a, b) => {
    if (!a.timestamp || !b.timestamp) return Number(!!b.timestamp) - Number(!!a.timestamp);
    return (a.timestamp - b.timestamp) * (sort === 'newest' ? -1 : 1);
  });
  visibleAccounts = currentPage(items, 'accounts');
  const summary = items.length.toLocaleString() + (items.length === 1 ? ' account' : ' accounts');
  $('rows').setAttribute('aria-labelledby', 'tab-' + state.active);
  $('activeFilters').hidden = !filtered;
  $('listCount').textContent = summary + (state.month !== null ? ' · ' + monthLabel(state.month) : '') + (review === 'any' ? '' : ' · ' + $('review').selectedOptions[0].textContent);
  $('showResults').textContent = 'Show ' + summary;
  $('filterMenu').classList.toggle('applied', review !== 'any' || sort !== 'default');
  $('tableHead').hidden = state.grid || !items.length;
  $('connectionsPanel').classList.toggle('undated', !items.some(account => account.timestamp));
  $('dateHeading').textContent = state.active === 'pending' ? 'Requested' : 'Connected';
  updateProgress();

  const rows = $('rows');
  if (!data.loaded.size) {
    rows.innerHTML = emptyState('Your lists will show up here', 'Choose an Instagram export to compare your connections.', 'import');
  } else if (!available(state.active)) {
    const comparison = ['mutual', 'notback', 'notfollowing'].includes(state.active);
    const file = state.active === 'pending' ? 'pending_follow_requests' : state.active;
    rows.innerHTML = comparison ? emptyState('Load both connection lists', 'Choose followers and following files from the same export.', 'import')
      : state.active === 'all' ? emptyState('No connections loaded', 'Add followers or following to see your accounts.', 'import')
        : emptyState('List unavailable', `Choose ${file}.json or your full Instagram export.`, 'import');
  } else if (!items.length) {
    rows.innerHTML = filtered ? emptyState('No accounts found', 'Try another name or change your filters.', 'reset')
      : emptyState('No accounts here', 'This list is empty in the current export.');
  } else {
    rows.innerHTML = visibleAccounts.map(personRow).join('');
  }
}

function resetAccountFilters() {
  state.month = null;
  $('search').value = '';
  $('review').value = 'any';
  $('sort').value = 'default';
  pages.accounts = 1;
  $('rows').scrollTop = 0;
}

const earlierTabs = document.querySelector('.tab-scroll.backward');
const laterTabs = document.querySelector('.tab-scroll.forward');
const strip = $('accountTabs');
function showTabCues() {
  earlierTabs.hidden = strip.scrollLeft <= 1;
  laterTabs.hidden = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1;
}
function revealTab() {
  if (!strip.clientWidth) return;
  const tab = $('tab-' + state.active);
  const left = tab.getBoundingClientRect().left - strip.getBoundingClientRect().left;
  if (left < 40 || left + tab.offsetWidth > strip.clientWidth - 40) strip.scrollLeft += left - (strip.clientWidth - tab.offsetWidth) / 2;
  showTabCues();
}
strip.addEventListener('scroll', showTabCues, { passive: true });
new ResizeObserver(revealTab).observe(strip);
document.fonts.ready.then(revealTab);
for (const [button, direction] of [[earlierTabs, -1], [laterTabs, 1]]) {
  button.addEventListener('click', () => {
    strip.scrollLeft += direction * (strip.clientWidth - 100);
    showTabCues();
    if (button.hidden) (direction > 0 ? earlierTabs : laterTabs).focus({ preventScroll: true });
  });
}

function changeList(key, month = null) {
  state.month = month;
  state.active = key;
  for (const tab of document.querySelectorAll('.tab')) {
    const active = tab.dataset.list === key;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    tab.querySelector('span').textContent = available(tab.dataset.list) ? lists[tab.dataset.list].length.toLocaleString() : '—';
  }
  revealTab();
  pages.accounts = 1;
  $('rows').scrollTop = 0;
  showAccounts();
}

function chooseSummary(key, month = null) {
  resetAccountFilters();
  changeList(key, month);
  $('tab-' + key).focus({ preventScroll: true });
  if ($('rows').getBoundingClientRect().top > innerHeight - 160) $('connectionsPanel').scrollIntoView({ block: 'start' });
}

function initialOf(contact) {
  const first = [...contact.name.trim()][0]?.toUpperCase();
  return /^[A-Z]$/.test(first) ? first : '#';
}

function showContacts() {
  const query = $('contactSearch').value.trim().toLowerCase();
  const digits = query.replace(/\D/g, '');
  const items = data.contacts.filter(contact => (!state.initial || initialOf(contact) === state.initial) &&
    (contact.name.toLowerCase().includes(query) || contact.phone.toLowerCase().includes(query) ||
      (digits && /^[+()\d .-]+$/.test(query) && contact.phone.replace(/\D/g, '').includes(digits))));
  visibleContacts = currentPage(items, 'contacts');
  const loaded = data.loaded.has('contacts');
  const filtered = !!query || !!state.initial;
  $('contactSummary').textContent = !loaded ? '' : filtered ? `${items.length.toLocaleString()} of ${data.contacts.length.toLocaleString()} contacts`
    : items.length.toLocaleString() + (items.length === 1 ? ' synced contact' : ' synced contacts');
  const grid = $('contactGrid');
  if (!items.length) {
    if (!loaded) grid.innerHTML = emptyState('No contacts loaded', 'Choose contacts_contact_info.json or your Instagram export ZIP.', 'import');
    else if (!data.contacts.length) grid.innerHTML = emptyState('No synced contacts', 'This export contains no synced contacts.');
    else grid.innerHTML = emptyState('No contacts found', 'Try another name or phone number.', 'reset');
    return;
  }
  grid.innerHTML = visibleContacts.map((contact, index) => `<article class="contact-card">
    ${avatar(contact)}
    <div class="contact-details"><strong>${escapeHtml(contact.name)}</strong><span>${escapeHtml(contact.phone)}</span></div>
    <button class="icon-button" data-copy="${index}" aria-label="Copy number for ${escapeHtml(contact.name)}">${icon('copy')}</button>
  </article>`).join('');
}

function selectInitial(initial) {
  state.initial = initial;
  $('contactSearch').value = '';
  $('allContacts').disabled = !initial;
  for (const button of $('letters').children) button.setAttribute('aria-pressed', String(button.textContent === initial));
  pages.contacts = 1;
  $('contactGrid').scrollTop = 0;
  showContacts();
}

function setMode(mode) {
  state.mode = mode;
  for (const name of ['connections', 'contacts']) {
    const active = name === mode;
    const button = $(name + 'Mode');
    $(name + 'Panel').hidden = !active;
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
  }
  const connections = mode === 'connections';
  $('contactStats').hidden = $('alphabet').hidden = connections;
  $('connectionStats').hidden = $('mix').hidden = !connections;
  $('title').innerHTML = connections ? 'Your <em>network</em>' : 'Your <em>contacts</em>';
  document.title = 'Instagram Tools · ' + (connections ? 'Connections' : 'Contacts');
}

function displayData(mode, list) {
  followers = byUsername(data.followers);
  following = byUsername(data.following);
  comparable = data.loaded.has('followers') && data.loaded.has('following');
  lists = connectionLists(data);
  if (state.demo) lists.all.sort((a, b) => b.timestamp - a.timestamp);
  const loaded = data.loaded.size > 0;
  $('sourceName').textContent = state.demo ? 'Demo data' : loaded ? 'Your export' : 'Import data';
  $('source').querySelector('use').setAttribute('href', '#i-' + (state.demo ? 'demo' : loaded ? 'lock' : 'upload'));
  $('fileNote').textContent = state.demo ? 'You’re exploring fictional accounts. Choosing files replaces all demo data.'
    : loaded ? 'Loaded ' + [...data.loaded].map(key => data[key].length.toLocaleString() + ' ' + key).join(' · ') + '. New files replace matching lists.'
      : 'Choose a ZIP or extracted files. Select all parts of each list together.';
  $('clearData').textContent = state.demo ? 'Clear demo' : 'Clear imported lists';
  $('clearData').hidden = !loaded;
  $('loadDemo').hidden = loaded;
  $('footnote').textContent = state.demo ? 'Demo accounts and contacts are fictional. Import your data to review your own network.'
    : loaded ? 'Lists reflect your export. Done marks save in this browser for each list.' : 'Your files stay in this browser.';
  for (const name of ['followers', 'following', 'pending', 'contacts']) {
    const total = $('stat' + name[0].toUpperCase() + name.slice(1));
    total.textContent = data.loaded.has(name) ? shortCount(data[name].length) : '—';
    total.title = data.loaded.has(name) ? data[name].length.toLocaleString() : 'List missing';
  }
  renderMix(lists, comparable);
  resetActivity(data);
  const initials = new Set(data.contacts.map(initialOf));
  $('letters').innerHTML = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'].map(letter => `<button ${initials.has(letter) ? '' : 'disabled'}>${letter}</button>`).join('');
  $('profileBody').replaceChildren();
  $('filterMenu').open = false;
  setMode(mode);
  resetAccountFilters();
  changeList(list);
  selectInitial('');
}

async function ingest(files) {
  if (!files.length || importing) return;
  importing = true;
  $('importError').hidden = true;
  $('chooseBtn').textContent = 'Reading files…';
  for (const id of ['chooseBtn', 'loadDemo', 'clearData']) $(id).disabled = true;
  $('dropzone').setAttribute('aria-busy', 'true');
  try {
    // Parse before clearing the demo or updating any real categories. A failed
    // selection must leave the last complete snapshot and filters untouched.
    const patch = parseEntries(await readSelection(files));
    const first = state.demo || !data.loaded.size;
    data = applyImport(first ? emptyData() : data, patch);
    state.demo = false;
    demoMarks.clear();
    let list = first ? 'notback' : state.active;
    if (!data.loaded.has('following') && !data.loaded.has('followers') && data.loaded.has('pending')) list = 'pending';
    const mode = first && patch.loaded.size === 1 && patch.loaded.has('contacts') ? 'contacts' : first ? 'connections' : state.mode;
    displayData(mode, list);
    $('importDialog').close();
    toast('Export loaded. Your files stayed in this browser.');
  } catch (error) {
    const message = error.message || 'Could not read those files.';
    if ($('importDialog').open) {
      $('importError').textContent = message;
      $('importError').hidden = false;
    } else toast(message);
  } finally {
    importing = false;
    $('chooseBtn').textContent = 'Choose files';
    for (const id of ['chooseBtn', 'loadDemo', 'clearData']) $(id).disabled = false;
    $('dropzone').removeAttribute('aria-busy');
  }
}

function saveMarks() {
  try { localStorage.setItem(DONE_KEY, JSON.stringify([...realMarks])); }
  catch { toast('This browser could not save the change. It will last until you reload.'); }
}

$('rows').addEventListener('change', event => {
  const box = event.target.closest('.done-checkbox');
  if (!box) return;
  const index = Number(box.dataset.index);
  const key = markKey(visibleAccounts[index]);
  if (box.checked) marks().add(key); else marks().delete(key);
  if (!state.demo) saveMarks();
  if ($('review').value !== 'any') {
    showAccounts();
    const boxes = $('rows').querySelectorAll('.done-checkbox');
    (boxes[Math.min(index, boxes.length - 1)] || $('rows')).focus();
  } else {
    box.closest('.person-row').classList.toggle('is-done', box.checked);
    updateProgress();
  }
});

$('rows').addEventListener('click', event => {
  const button = event.target.closest('[data-profile]');
  if (button) openProfile(visibleAccounts[button.dataset.profile]);
});

$('contactGrid').addEventListener('click', async event => {
  const button = event.target.closest('[data-copy]');
  if (!button) return;
  try {
    await navigator.clipboard.writeText(visibleContacts[button.dataset.copy].phone);
    toast('Phone number copied.');
  } catch {
    toast('Clipboard unavailable. Select the number to copy it.');
  }
});

$('chooseBtn').addEventListener('click', () => $('fileInput').click());
$('fileInput').addEventListener('change', async event => {
  await ingest([...event.target.files]);
  event.target.value = '';
});
for (const id of ['clearData', 'loadDemo']) {
  $(id).addEventListener('click', () => {
    if (importing) return;
    state.demo = id === 'loadDemo';
    demoMarks.clear();
    data = state.demo ? demoData() : emptyData();
    displayData('connections', 'all');
    $('importDialog').close();
  });
}
$('clearMarks').addEventListener('click', () => {
  if ($('clearMarks').textContent !== 'Confirm clear') {
    $('clearMarks').textContent = 'Confirm clear';
    return;
  }
  realMarks.clear();
  $('privacyDialog').close();
  saveMarks();
  showAccounts();
});

function clearFilters() {
  resetAccountFilters();
  showAccounts();
}

for (const [id, type] of [['search', 'input'], ['review', 'change'], ['sort', 'change']]) {
  $(id).addEventListener(type, () => {
    pages.accounts = 1;
    $('rows').scrollTop = 0;
    showAccounts();
  });
}
$('resetFilters').addEventListener('click', clearFilters);
$('clearFilters').addEventListener('click', clearFilters);
$('showResults').addEventListener('click', () => {
  $('filterMenu').open = false;
  $('filterMenu').querySelector('summary').focus();
});
$('filterMenu').addEventListener('toggle', () => {
  const rect = $('filterMenu').getBoundingClientRect();
  $('filterMenu').classList.toggle('above', rect.top > innerHeight - rect.bottom && innerHeight - rect.bottom < 320);
});
$('filterMenu').addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('filterMenu').open) $('showResults').click();
});
$('contactSearch').addEventListener('input', () => {
  pages.contacts = 1;
  $('contactGrid').scrollTop = 0;
  showContacts();
});
$('letters').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button) selectInitial(button.textContent === state.initial ? '' : button.textContent);
});
$('allContacts').addEventListener('click', () => selectInitial(''));
for (const layout of ['list', 'grid']) {
  $(layout).addEventListener('click', () => {
    state.grid = layout === 'grid';
    $('grid').setAttribute('aria-pressed', String(state.grid));
    $('list').setAttribute('aria-pressed', String(!state.grid));
    $('rows').classList.toggle('grid', state.grid);
    $('tableHead').hidden = state.grid || !visibleAccounts.length;
    $('rows').scrollTop = 0;
  });
}
for (const kind of ['accounts', 'contacts']) {
  for (const [direction, step] of [['Previous', -1], ['Next', 1]]) {
    $(kind + direction).addEventListener('click', () => {
      pages[kind] = Math.max(1, pages[kind] + step);
      if (kind === 'accounts') showAccounts();
      else showContacts();
      const results = $(kind === 'accounts' ? 'rows' : 'contactGrid');
      results.scrollTop = 0;
      results.closest('.workspace').scrollIntoView({ block: 'start' });
      results.focus({ preventScroll: true });
    });
  }
}

$('connectionsMode').addEventListener('click', () => setMode('connections'));
$('contactsMode').addEventListener('click', () => setMode('contacts'));
document.querySelectorAll('.stat').forEach(button => button.addEventListener('click', () => chooseSummary(button.dataset.list)));
document.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => changeList(button.dataset.list)));
for (const tablist of document.querySelectorAll('[role="tablist"]')) {
  tablist.addEventListener('keydown', event => {
    const tabs = [...tablist.querySelectorAll('[role="tab"]')];
    const index = tabs.indexOf(document.activeElement);
    if (index < 0 || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[next].focus();
    tabs[next].click();
  });
}

document.addEventListener('click', event => {
  const target = event.target;
  if (!target.closest('#filterMenu')) $('filterMenu').open = false;
  const trigger = target.closest('[data-dialog]');
  if (trigger) {
    const dialog = $(trigger.dataset.dialog);
    if (dialog.id === 'privacyDialog') {
      $('savedMarks').textContent = realMarks.size.toLocaleString() + ' saved ' + (realMarks.size === 1 ? 'mark' : 'marks');
      $('clearMarks').textContent = 'Clear saved marks';
      $('clearMarks').disabled = !realMarks.size;
    }
    if (dialog.id === 'importDialog') $('importError').hidden = true;
    dialog.showModal();
  }
  if (target.closest('[data-close]')) target.closest('dialog').close();
  if (target.matches('dialog')) {
    const rect = target.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) target.close();
  }
  if (target.closest('[data-reset]')) {
    if (state.mode === 'contacts') selectInitial('');
    else clearFilters();
  }
});
$('importDialog').addEventListener('close', () => {
  $('importError').textContent = '';
  $('importDialog').querySelector('details').open = false;
});

const systemTheme = matchMedia('(prefers-color-scheme: dark)');
function useTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('theme').innerHTML = icon(dark ? 'sun' : 'moon');
  $('theme').setAttribute('aria-pressed', String(dark));
  document.querySelector('meta[name="theme-color"]').content = dark ? '#15141b' : '#faf9fb';
}
systemTheme.addEventListener('change', () => useTheme(systemTheme.matches));
$('theme').addEventListener('click', () => useTheme(document.documentElement.dataset.theme !== 'dark'));
useTheme(systemTheme.matches);

// Handle files across the whole workspace, including the native import dialog.
function showDrop(active) {
  $('dragOverlay').hidden = !active || $('importDialog').open;
  $('dropzone').classList.toggle('drag', active);
}
document.addEventListener('dragover', event => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  if (!importing) showDrop(true);
});
document.addEventListener('dragleave', event => {
  if (!event.relatedTarget) showDrop(false);
});
document.addEventListener('drop', event => {
  event.preventDefault();
  showDrop(false);
  if (document.querySelector('dialog[open]:not(#importDialog)')) return;
  ingest([...event.dataTransfer.files]);
});
displayData('connections', 'all');
