import { applyImport, connectionLists, parseEntries, readSelection } from './lib/exports.js';

const $ = id => document.getElementById(id);
const state = { followers: [], following: [], pending: [], contacts: [], loaded: new Set(), active: 'notback', mode: 'connections' };
const DONE_KEY = 'instagramToolsDone-v1';
const doneTasks = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(DONE_KEY) || '[]');
    return new Set(Array.isArray(saved) ? saved.filter(item => typeof item === 'string') : []);
  } catch { return new Set(); }
})();
const labels = { notback: 'Don’t follow back', pending: 'Pending requests', notfollowing: 'You don’t follow back', following: 'Following' };
const categoryLabels = { followers: 'followers', following: 'following', pending: 'pending', contacts: 'contacts' };
const PAGE_SIZE = 200;
const pages = { accounts: 1, contacts: 1 };
let importing = false;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function emptyState(title, message, upload = false) {
  const icon = upload
    ? '<path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14.5v3.8A1.7 1.7 0 0 0 6.7 20h10.6a1.7 1.7 0 0 0 1.7-1.7v-3.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
    : '<path d="m6 12 4 4 8-8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
  return `<div class="empty"><div class="empty-inner"><div class="empty-orb"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true">${icon}</svg></div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(message)}</p></div></div>`;
}

function currentPage(items, kind) {
  const count = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  pages[kind] = Math.min(pages[kind], count);
  $(kind === 'accounts' ? 'accountPagination' : 'contactPagination').hidden = count <= 1;
  $(kind + 'Previous').disabled = pages[kind] === 1;
  $(kind + 'Next').disabled = pages[kind] === count;
  $(kind + 'Page').textContent = `Page ${pages[kind].toLocaleString()} of ${count.toLocaleString()}`;
  const start = (pages[kind] - 1) * PAGE_SIZE;
  return items.slice(start, start + PAGE_SIZE);
}

function render() {
  const lists = connectionLists(state);
  const comparable = state.loaded.has('followers') && state.loaded.has('following');
  $('statFollowing').textContent = state.loaded.has('following') ? state.following.length.toLocaleString() : '—';
  $('statFollowers').textContent = state.loaded.has('followers') ? state.followers.length.toLocaleString() : '—';
  $('statNotBack').textContent = comparable ? lists.notback.length.toLocaleString() : '—';
  $('statPending').textContent = state.loaded.has('pending') ? state.pending.length.toLocaleString() : '—';
  for (const [key, items] of Object.entries(lists)) {
    $('count' + key[0].toUpperCase() + key.slice(1)).textContent = items.length.toLocaleString();
  }
  const query = $('search').value.trim().toLowerCase();
  const items = lists[state.active].filter(account => account.username.includes(query) || account.name.toLowerCase().includes(query));
  const visibleItems = currentPage(items, 'accounts');
  $('rows').setAttribute('aria-labelledby', 'tab-' + state.active);
  $('listTitle').innerHTML = `<strong>${labels[state.active]}</strong>`;
  $('listCount').textContent = `${items.length.toLocaleString()} ${items.length === 1 ? 'account' : 'accounts'}`;
  if (!state.loaded.size) {
    $('rows').innerHTML = emptyState('Your lists will show up here', 'Upload your Instagram export above to compare your connections.', true);
    return;
  }
  if (['notback', 'notfollowing'].includes(state.active) && !comparable) {
    $('rows').innerHTML = emptyState('Load both connection lists', 'Choose followers and following files from the same export to compare your connections.', true);
    return;
  }
  if (!items.length) {
    const missing = state.active === 'pending' && !state.loaded.has('pending');
    $('rows').innerHTML = emptyState(query ? 'No accounts found' : missing ? 'No pending requests file loaded' : 'Nothing to show',
      query ? 'Try another username.' : missing ? 'Choose pending_follow_requests.json or the full Instagram export.' : 'This list is empty for the export you loaded.');
    return;
  }
  const tag = state.active === 'notback' ? '<span class="status-tag coral">Not following back</span>'
    : state.active === 'notfollowing' ? '<span class="status-tag mint">Follows you</span>'
      : state.active === 'pending' ? '<span class="status-tag gold">Request pending</span>'
        : '<span class="status-tag">Following</span>';
  $('rows').innerHTML = visibleItems.map(account => {
    const marked = doneTasks.has(`${state.active}:${account.username}`);
    return `<div class="person-row ${marked ? 'is-done' : ''}"><div class="person"><div class="avatar" aria-hidden="true">${escapeHtml(account.username.slice(0, 2).toUpperCase())}</div><div class="person-name"><div class="username">@${escapeHtml(account.username)}</div>${account.name ? `<div class="display-name">${escapeHtml(account.name)}</div>` : ''}</div></div>${tag}<a class="row-link" href="${escapeHtml(account.href)}" target="_blank" rel="noopener noreferrer">Open profile</a><label class="done-control"><input class="done-checkbox" type="checkbox" data-list="${state.active}" data-user="${escapeHtml(account.username)}" aria-label="Mark @${escapeHtml(account.username)} as done" ${marked ? 'checked' : ''}><span>Done</span></label></div>`;
  }).join('');
}

function renderContacts() {
  const query = $('contactSearch').value.trim().toLowerCase();
  const items = state.contacts.filter(contact => contact.name.toLowerCase().includes(query) || contact.phone.toLowerCase().includes(query));
  const visibleItems = currentPage(items, 'contacts');
  $('contactSummary').textContent = state.loaded.has('contacts') ? `${state.contacts.length.toLocaleString()} synced contacts` : 'Import contacts_contact_info.json to see your synced contacts.';
  if (!items.length) {
    const loaded = state.loaded.has('contacts');
    const title = state.contacts.length ? 'No contacts found' : loaded ? 'No synced contacts' : 'No contacts loaded';
    const message = state.contacts.length ? 'Try another name or phone number.' : loaded ? 'This export contains no synced contacts.' : 'Choose your contacts_contact_info.json file or the full Instagram export.';
    $('contactGrid').innerHTML = `<div class="empty" style="grid-column:1/-1"><div class="empty-inner"><div class="empty-orb"><span aria-hidden="true">${state.contacts.length ? '⌕' : '+'}</span></div><h3>${title}</h3><p>${message}</p></div></div>`;
    return;
  }
  $('contactGrid').innerHTML = visibleItems.map(contact => {
    const initials = contact.name.split(/\s+/).filter(word => word && word !== 'Unknown').slice(0, 2).map(word => word[0]).join('').toUpperCase() || '•';
    return `<article class="contact-card"><div class="avatar" aria-hidden="true">${escapeHtml(initials)}</div><div class="contact-details"><div class="contact-name">${escapeHtml(contact.name)}</div><div class="contact-phone">${escapeHtml(contact.phone)}</div></div></article>`;
  }).join('');
}

function toast(message) {
  const element = $('toast');
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove('show'), 4000);
}

async function ingest(files) {
  if (!files.length || importing) return;
  importing = true;
  $('chooseBtn').disabled = true;
  $('dropzone').setAttribute('aria-busy', 'true');
  try {
    const patch = parseEntries(await readSelection(files));
    applyImport(state, patch);
    pages.accounts = pages.contacts = 1;
    $('fileNote').textContent = 'Loaded ' + [...state.loaded].map(key => `${state[key].length} ${categoryLabels[key]}`).join(' · ');
    render();
    renderContacts();
    toast('Export loaded. Your files stayed in this browser.');
  } catch (error) {
    toast(error.message || 'Could not read those files.');
  } finally {
    importing = false;
    $('chooseBtn').disabled = false;
    $('dropzone').removeAttribute('aria-busy');
  }
}

$('rows').addEventListener('change', event => {
  const box = event.target.closest?.('.done-checkbox');
  if (!box) return;
  const key = `${box.dataset.list}:${box.dataset.user}`;
  if (box.checked) doneTasks.add(key); else doneTasks.delete(key);
  try { localStorage.setItem(DONE_KEY, JSON.stringify([...doneTasks])); }
  catch { toast('This browser could not save the Done mark. It will last until you reload.'); }
  box.closest('.person-row')?.classList.toggle('is-done', box.checked);
});
$('chooseBtn').addEventListener('click', () => $('fileInput').click());
$('fileInput').addEventListener('change', async event => {
  await ingest([...event.target.files]);
  event.target.value = '';
});
$('search').addEventListener('input', () => { pages.accounts = 1; render(); });
$('contactSearch').addEventListener('input', () => { pages.contacts = 1; renderContacts(); });
for (const kind of ['accounts', 'contacts']) {
  for (const [direction, step] of [['Previous', -1], ['Next', 1]]) {
    $(kind + direction).addEventListener('click', () => {
      pages[kind] = Math.max(1, pages[kind] + step);
      if (kind === 'accounts') { render(); $('rows').scrollTop = 0; }
      else { renderContacts(); document.querySelector('.contact-grid-wrap').scrollTop = 0; }
      const results = $(kind === 'accounts' ? 'rows' : 'contactGrid');
      // Mobile accounts scroll with the document, while desktop lists scroll internally.
      results.closest('.workspace').scrollIntoView({ block: 'start', behavior: 'auto' });
      results.focus({ preventScroll: true });
    });
  }
}

function setMode(mode) {
  state.mode = mode;
  const connections = mode === 'connections';
  $('connectionsPanel').hidden = !connections;
  $('contactsPanel').hidden = connections;
  for (const [id, active] of [['connectionsMode', connections], ['contactsMode', !connections]]) {
    $(id).classList.toggle('active', active);
    $(id).setAttribute('aria-selected', String(active));
    $(id).tabIndex = active ? 0 : -1;
  }
}
$('connectionsMode').addEventListener('click', () => setMode('connections'));
$('contactsMode').addEventListener('click', () => setMode('contacts'));

document.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(tab => {
    const active = tab === button;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  state.active = button.dataset.list;
  pages.accounts = 1;
  render();
}));
// Use the standard arrow/Home/End keyboard behavior for both existing tab strips.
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
const dropzone = $('dropzone');
for (const type of ['dragenter', 'dragover']) dropzone.addEventListener(type, event => { event.preventDefault(); dropzone.classList.add('drag'); });
for (const type of ['dragleave', 'drop']) dropzone.addEventListener(type, event => { event.preventDefault(); dropzone.classList.remove('drag'); });
dropzone.addEventListener('drop', event => ingest([...event.dataTransfer.files]));
render();
renderContacts();
