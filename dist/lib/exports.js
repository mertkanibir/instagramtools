// Pure export parsing. Nothing in this module uploads, stores, or fetches data.
export const MAX_IMPORT_BYTES = 100 * 1024 * 1024;
const MAX_ARCHIVE_FILES = 1000;
const reservedPaths = new Set(['accounts', 'direct', 'explore', 'p', 'reel', 'reels', 'stories']);

export function cleanUser(value) {
  let user = String(value || '').trim().replace(/^@/, '');
  if (/^https?:\/\//i.test(user)) {
    try {
      const url = new URL(user);
      if (url.hostname.toLowerCase().replace(/^www\./, '') !== 'instagram.com') return '';
      const parts = url.pathname.split('/').filter(Boolean);
      user = parts[0] === '_u' ? parts[1] || '' : parts[0] || '';
      if (reservedPaths.has(user.toLowerCase())) return '';
    } catch { return ''; }
  }
  user = user.toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(user) ? user : '';
}

export function uniqueAccounts(accounts) {
  const result = new Map();
  for (const account of accounts) {
    const username = cleanUser(account.username || account.href || account.title || account.value);
    if (username && !result.has(username)) {
      // Instagram's connection records use Unix seconds. Missing and malformed
      // values are undated, so an absent date never appears as January 1970.
      const timestamp = typeof account.timestamp === 'number' || typeof account.timestamp === 'string'
        ? Number(account.timestamp) : NaN;
      result.set(username, {
        username,
        name: String(account.name || ''),
        ...(Number.isInteger(timestamp) && timestamp > 0 && timestamp < 253402300800 ? { timestamp } : {}),
        href: `https://www.instagram.com/${encodeURIComponent(username)}/`,
      });
    }
  }
  return [...result.values()];
}

export function collectJson(data) {
  const found = [];
  function visit(value) {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) { value.forEach(visit); return; }
    if (Array.isArray(value.string_list_data)) {
      for (const item of value.string_list_data) {
        if (!item || typeof item !== 'object') continue;
        const username = cleanUser(item.value) || cleanUser(item.href) || cleanUser(value.title || value.name);
        if (username) found.push({ username, name: value.title || value.name || '', timestamp: item.timestamp });
      }
    }
    if (Array.isArray(value.label_values)) {
      const fields = Object.fromEntries(value.label_values.filter(x => x && typeof x === 'object')
        .map(x => [String(x.label || '').toLowerCase(), x.value]));
      const username = cleanUser(fields.username);
      if (username) found.push({ username, name: fields.name || '' });
    }
    if (value.href) {
      const username = cleanUser(value.href);
      if (username) found.push({ username, name: value.title || value.name || '' });
    }
    if (value.username) {
      const username = cleanUser(value.username);
      if (username) found.push({ username, name: value.full_name || value.name || '', timestamp: value.timestamp });
    }
    for (const [key, child] of Object.entries(value)) {
      if (!['string_list_data', 'href', 'username'].includes(key)) visit(child);
    }
  }
  visit(data);
  return uniqueAccounts(found);
}

function isSupportedEmptyHtml(doc, type) {
  const headings = [...doc.querySelectorAll('title, h1, h2')].map(node =>
    node.textContent.trim().toLowerCase().replace(/\s+/g, ' '));
  const branded = doc.querySelector('img[alt="Instagram" i]') || headings.includes('instagram');
  const labels = type === 'pending' ? ['pending follow requests', 'sent follow requests'] : [type];
  return headings.some(heading => labels.some(label =>
    (branded && heading === label) || heading === `${label} - instagram` || heading === `instagram - ${label}`));
}

export function collectHtml(text, Parser = globalThis.DOMParser, filename) {
  if (!Parser) throw new Error('HTML import needs a browser.');
  const doc = new Parser().parseFromString(text, 'text/html');
  const found = [];
  const anchors = doc.querySelectorAll('a[href]');
  for (const anchor of anchors) {
    const href = anchor.getAttribute('href') || '';
    if (!/^https?:\/\//i.test(href)) continue;
    const username = cleanUser(href);
    if (username) found.push({ username, name: anchor.textContent.trim() });
  }
  // Unrecognized links may be a changed export format. Never count them as an empty list.
  if (filename && !found.length) {
    const type = classify(filename);
    if (anchors.length || !isSupportedEmptyHtml(doc, type)) {
      throw new Error(`${filename} does not contain a supported Instagram ${type} export. Try exporting as JSON.`);
    }
  }
  return uniqueAccounts(found);
}

export function uniqueContacts(contacts) {
  const result = new Map();
  for (const contact of contacts) {
    const key = contact.phone.replace(/[^0-9+]/g, '');
    if (key && !result.has(key)) result.set(key, contact);
  }
  return [...result.values()];
}

export function collectContacts(data) {
  if (!Array.isArray(data?.contacts_contact_info)) return [];
  const contacts = [];
  for (const entry of data.contacts_contact_info) {
    const fields = entry?.string_map_data || {};
    const text = key => String(fields[key]?.value ?? '').trim();
    const phone = text('Contact Information');
    if (phone) contacts.push({ name: [text('First Name'), text('Last Name')].filter(Boolean).join(' ') || 'Unknown contact', phone });
  }
  return uniqueContacts(contacts);
}

export function classify(name) {
  const filename = name.toLowerCase().replace(/\\/g, '/').split('/').pop();
  if (/^(?:contacts_contact_info|synced_contacts)(?:_\d+)?\.json$/.test(filename)) return 'contacts';
  if (/^pending_follow_requests(?:_\d+)?\.(json|html?)$/.test(filename)) return 'pending';
  if (/^followers(?:_\d+)?\.(json|html?)$/.test(filename)) return 'followers';
  if (/^following(?:_\d+)?\.(json|html?)$/.test(filename)) return 'following';
  return null;
}

function isSupportedEmptyAccounts(data, type) {
  if (Array.isArray(data)) return data.length === 0;
  if (!data || typeof data !== 'object') return false;
  const collectionNames = {
    followers: ['relationships_followers', 'followers'],
    following: ['relationships_following', 'following'],
    pending: ['relationships_follow_requests_sent', 'pending_follow_requests'],
  };
  return collectionNames[type].some(key => Array.isArray(data[key]) && data[key].length === 0);
}

export function parseEntries(entries, Parser = globalThis.DOMParser) {
  const patch = { followers: [], following: [], pending: [], contacts: [], loaded: new Set() };
  for (const entry of entries) {
    let type = classify(entry.name);
    let data;
    if (entry.name.toLowerCase().endsWith('.json')) {
      try { data = JSON.parse(entry.text); }
      catch {
        if (type) throw new Error(`${entry.name} is not valid JSON.`);
        continue;
      }
      if (!type && Array.isArray(data?.contacts_contact_info)) type = 'contacts';
    }
    if (!type) continue;
    patch.loaded.add(type);
    if (type === 'contacts') {
      if (!Array.isArray(data?.contacts_contact_info)) {
        throw new Error(`${entry.name} does not contain a supported Instagram contacts export.`);
      }
      for (const contact of collectContacts(data)) patch.contacts.push(contact);
    } else {
      const accounts = data !== undefined ? collectJson(data) : collectHtml(entry.text, Parser, entry.name);
      if (data !== undefined && !accounts.length && !isSupportedEmptyAccounts(data, type)) {
        throw new Error(`${entry.name} does not contain a supported Instagram ${type} export.`);
      }
      // Avoid function-argument limits for legitimate exports with 100k+ accounts.
      for (const account of accounts) patch[type].push(account);
    }
  }
  if (!patch.loaded.size) throw new Error('No Instagram connection or synced contacts files were found. Choose the export ZIP or extracted JSON/HTML files.');
  for (const category of ['followers', 'following', 'pending']) patch[category] = uniqueAccounts(patch[category]);
  patch.contacts = uniqueContacts(patch.contacts);
  return patch;
}

export function applyImport(state, patch) {
  // A selection replaces only its own categories; include all follower shards together.
  for (const category of patch.loaded) {
    state[category] = patch[category];
    state.loaded.add(category);
  }
  return state;
}

export function connectionLists(state) {
  const followers = new Set(state.followers.map(x => x.username));
  const following = new Set(state.following.map(x => x.username));
  const comparable = state.loaded.has('followers') && state.loaded.has('following');
  const notfollowing = comparable ? state.followers.filter(x => !following.has(x.username)) : [];
  return {
    all: comparable ? state.following.concat(notfollowing) : state.loaded.has('following') ? state.following : state.followers,
    mutual: comparable ? state.following.filter(x => followers.has(x.username)) : [],
    notback: comparable ? state.following.filter(x => !followers.has(x.username)) : [],
    notfollowing,
    pending: state.pending,
    followers: state.followers,
    following: state.following,
  };
}

export async function readSelection(files, ZipReader = globalThis.JSZip) {
  if (files.reduce((sum, file) => sum + file.size, 0) > MAX_IMPORT_BYTES) {
    throw new Error('Choose up to 100 MB at a time. You can extract the ZIP and select only the connection files.');
  }
  const entries = [];
  let expandedBytes = 0;
  for (const file of files) {
    if (file.name.toLowerCase().endsWith('.zip')) {
      if (!ZipReader) throw new Error('ZIP reader did not load. Choose the extracted JSON or HTML files instead.');
      const zip = await ZipReader.loadAsync(await file.arrayBuffer());
      const wanted = Object.values(zip.files).filter(entry => !entry.dir && classify(entry.name));
      if (wanted.length + entries.length > MAX_ARCHIVE_FILES) throw new Error('Too many connection files. Select fewer than 1,000 files.');
      for (const entry of wanted) {
        // JSZip exposes the advertised expanded size before decompression.
        const advertisedSize = entry._data?.uncompressedSize;
        if (Number.isFinite(advertisedSize) && advertisedSize + expandedBytes > MAX_IMPORT_BYTES) {
          throw new Error('The expanded connection files exceed 100 MB. Select a smaller export.');
        }
        const bytes = await entry.async('uint8array');
        expandedBytes += bytes.byteLength;
        if (expandedBytes > MAX_IMPORT_BYTES) throw new Error('The expanded connection files exceed 100 MB. Select a smaller export.');
        entries.push({ name: entry.name, text: new TextDecoder().decode(bytes) });
      }
    } else {
      const text = await file.text();
      expandedBytes += new TextEncoder().encode(text).byteLength;
      if (expandedBytes > MAX_IMPORT_BYTES) throw new Error('Choose up to 100 MB at a time.');
      entries.push({ name: file.name, text });
    }
  }
  return entries;
}
