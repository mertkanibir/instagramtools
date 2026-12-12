import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import { cleanUser, collectJson, collectContacts, classify, parseEntries, applyImport, connectionLists, readSelection, MAX_IMPORT_BYTES } from '../dist/lib/exports.js';
const fixture = async name => ({ name, text: await readFile(new URL('./fixtures/' + name, import.meta.url), 'utf8') });
const empty = () => ({ followers: [], following: [], pending: [], contacts: [], loaded: new Set() });

test('normalizes Instagram profile links and rejects other origins and non-profile routes', () => {
  assert.equal(cleanUser('https://www.instagram.com/_u/Example.Person/?hl=en'), 'example.person');
  assert.equal(cleanUser('@EXAMPLE.PERSON'), 'example.person');
  for (const input of ['https://instagram.com.evil.test/alice/', 'https://evil.test/instagram.com/alice', 'javascript:alert(1)', 'https://instagram.com/p/123', '<script>', 'two words']) assert.equal(cleanUser(input), '', input);
});

test('recognizes nested paths, Windows paths, numbered shards, and legacy HTML files', () => {
  assert.equal(classify('connections/followers_and_following/followers_2.json'), 'followers');
  assert.equal(classify('connections\\following_1.HTML'), 'following');
  assert.equal(classify('pending_follow_requests.htm'), 'pending');
  assert.equal(classify('synced_contacts_1.json'), 'contacts');
  assert.equal(classify('likes.json'), null);
});

test('supports string-list, direct username, and label-value export shapes', () => {
  const accounts = collectJson({ items: [
    { title: '', string_list_data: [{ value: 'Alice' }, { href: 'https://www.instagram.com/_u/bob/' }] },
    { username: 'ALICE', full_name: 'Duplicate Alice' },
    { label_values: [{ label: 'Username', value: 'charlie' }, { label: 'Name', value: 'Charlie' }] },
    { href: 'https://not-instagram.test/ignored' },
  ] });
  assert.deepEqual(accounts.map(x => x.username), ['alice', 'bob', 'charlie']);
  assert.equal(accounts[2].name, 'Charlie');
  assert.equal(accounts[0].href, 'https://www.instagram.com/alice/');
});

test('computes both relationship differences from independently known fixtures', async () => {
  const state = applyImport(empty(), parseEntries(await Promise.all(['followers_1.json', 'following.json', 'pending_follow_requests.json'].map(fixture))));
  const lists = connectionLists(state);
  assert.deepEqual(lists.notback.map(x => x.username), ['demo.morgan', 'demo.sam', 'demo.taylor']);
  assert.deepEqual(lists.notfollowing.map(x => x.username), ['demo.jules', 'demo.riley']);
  assert.equal(lists.pending.length, 2);
});

test('does not infer missing relationships when only one connection category is imported', async () => {
  const state = applyImport(empty(), parseEntries([await fixture('following.json')]));
  assert.equal(state.following.length, 4);
  assert.deepEqual(connectionLists(state).notback, []);
  assert.deepEqual(connectionLists(state).notfollowing, []);
});

test('incremental imports retain unrelated categories and replace the selected category', async () => {
  const state = applyImport(empty(), parseEntries([await fixture('following.json')]));
  applyImport(state, parseEntries([await fixture('contacts_contact_info.json')]));
  assert.equal(state.following.length, 4);
  assert.equal(state.contacts.length, 4);
  applyImport(state, parseEntries([{ name: 'following.json', text: '[]' }]));
  assert.equal(state.following.length, 0);
  assert.equal(state.contacts.length, 4);
  assert.ok(state.loaded.has('following'));
});

test('valid empty datasets remain distinct from absent datasets', () => {
  const patch = parseEntries([{ name: 'followers_1.json', text: '[]' }, { name: 'pending_follow_requests.json', text: '{"relationships_follow_requests_sent":[]}' }]);
  assert.deepEqual([...patch.loaded], ['followers', 'pending']);
  assert.equal(patch.followers.length, 0);
  assert.equal(patch.pending.length, 0);
  assert.equal(patch.loaded.has('following'), false);
});

test('combines follower shards and deduplicates case-insensitively', () => {
  const patch = parseEntries([{ name: 'followers_1.json', text: '[{"username":"a"}]' }, { name: 'followers_2.json', text: '[{"username":"A"},{"username":"b"}]' }]);
  assert.deepEqual(patch.followers.map(x => x.username), ['a', 'b']);
});

test('malformed recognized JSON fails before an import can change existing state', async () => {
  const state = applyImport(empty(), parseEntries([await fixture('following.json')]));
  assert.throws(() => applyImport(state, parseEntries([{ name: 'following.json', text: '[]' }, { name: 'followers_1.json', text: '{invalid' }])), /not valid JSON/);
  assert.equal(state.following.length, 4);
});

test('an empty HTML export must identify Instagram and the requested category', () => {
  // Supply just the DOM fields needed here. The browser suite parses actual HTML.
  class EmptyPage {
    parseFromString(title) {
      return {
        querySelector: () => null,
        querySelectorAll: selector => selector === 'a[href]' ? [] : [{ textContent: title }],
      };
    }
  }
  const parse = (name, text) => parseEntries([{ name, text }], EmptyPage);
  assert.throws(() => parse('followers.html', 'Followers'), /supported Instagram followers/);
  assert.throws(() => parse('followers.html', 'Instagram - Following'), /supported Instagram followers/);
  assert.ok(parse('following.html', 'Instagram - Following').loaded.has('following'));
  assert.ok(parse('pending_follow_requests.htm', 'Pending Follow Requests - Instagram').loaded.has('pending'));
});

test('deduplicates contacts by phone and handles missing names', () => {
  const data = { contacts_contact_info: [
    { string_map_data: { 'First Name': { value: 'Alex' }, 'Contact Information': { value: '+1 (202) 555-0101' } } },
    { string_map_data: { 'Contact Information': { value: '+12025550101' } } },
    { string_map_data: { 'Contact Information': { value: '+12025550102' } } },
    { string_map_data: { 'First Name': { value: 'No number' } } },
  ] };
  assert.deepEqual(collectContacts(data), [{ name: 'Alex', phone: '+1 (202) 555-0101' }, { name: 'Unknown contact', phone: '+12025550102' }]);
});

test('rejects unrelated selections but ignores unrelated invalid JSON beside a valid export', () => {
  assert.throws(() => parseEntries([{ name: 'likes.json', text: '[]' }]), /No Instagram/);
  const patch = parseEntries([{ name: 'unrelated.json', text: 'invalid' }, { name: 'followers.json', text: '[]' }]);
  assert.ok(patch.loaded.has('followers'));
});

test('reads nested ZIP exports, filters unrelated files, and merges shards', async () => {
  const zip = new JSZip();
  zip.file('connections/followers_1.json', '[{"username":"a"}]');
  zip.file('connections/followers_2.json', '[{"username":"b"}]');
  zip.file('messages/unrelated.json', 'not-json');
  const buffer = await zip.generateAsync({ type: 'nodebuffer' });
  const file = new File([buffer], 'export.zip');
  const patch = parseEntries(await readSelection([file], JSZip));
  assert.deepEqual(patch.followers.map(x => x.username), ['a', 'b']);
});

test('rejects oversized selections before reading their contents', async () => {
  const file = { name: 'huge.json', size: MAX_IMPORT_BYTES + 1, text() { throw new Error('Should not read'); } };
  await assert.rejects(readSelection([file], JSZip), /100 MB/);
});

test('reports missing ZIP support and corrupt archives without mutating state', async () => {
  const file = new File(['broken'], 'export.zip');
  await assert.rejects(readSelection([file], null), /ZIP reader/);
  await assert.rejects(readSelection([file], JSZip), /zip/i);
});

test('imports a valid 130,000-account list below the size cap without argument overflow', () => {
  const text = JSON.stringify(Array.from({ length: 130000 }, (_, index) => ({ username: 'account' + index })));
  assert.ok(Buffer.byteLength(text) < MAX_IMPORT_BYTES);
  const patch = parseEntries([{ name: 'followers_1.json', text }]);
  assert.equal(patch.followers.length, 130000);
  assert.equal(patch.followers.at(-1).username, 'account129999');
});

test('rejects unsupported recognized JSON instead of clearing an existing category', async () => {
  const state = applyImport(empty(), parseEntries([await fixture('following.json')]));
  for (const text of ['{"unrelated":true}', 'null', '[1,2,3]']) {
    assert.throws(() => applyImport(state, parseEntries([{ name: 'following.json', text }])), /supported Instagram following/);
    assert.equal(state.following.length, 4);
  }
  assert.throws(() => parseEntries([{ name: 'contacts_contact_info.json', text: '{"unrelated":[]}' }]), /supported Instagram contacts/);
  assert.equal(parseEntries([{ name: 'following.json', text: '{"relationships_following":[]}' }]).following.length, 0);
});
