import test from 'node:test';
import assert from 'node:assert/strict';
import { activityWindow, monthLabel, monthOf } from '../dist/lib/activity.js';
import { demoData } from '../dist/lib/demo.js';
import { connectionLists, parseEntries } from '../dist/lib/exports.js';

test('demo snapshot uses unique identities without outbound URLs or real phone numbers', () => {
  const data = demoData();
  const lists = connectionLists(data);
  assert.equal(lists.followers.length, 1284);
  assert.equal(lists.following.length, 968);
  assert.equal(lists.mutual.length, 832);
  assert.equal(lists.notback.length, 136);
  assert.equal(lists.notfollowing.length, 452);
  assert.equal(lists.pending.length, 24);
  assert.equal(lists.all.length, 1420);
  const all = [...lists.all, ...lists.pending];
  assert.equal(new Set(all.map(x => x.username)).size, all.length);
  assert.ok(all.every(x => !x.href));
  assert.equal(data.contacts.length, 16);
  assert.ok(data.contacts.every(x => /^\+1 202-555-01\d\d$/.test(x.phone)));
});

test('account union includes one entry per identity and excludes pending requests', () => {
  const data = parseEntries([
    { name: 'followers.json', text: '[{"username":"sam"},{"username":"kai"}]' },
    { name: 'following.json', text: '[{"username":"em"},{"username":"Sam"}]' },
    { name: 'pending_follow_requests.json', text: '[{"username":"tia"}]' },
  ]);
  const lists = connectionLists(data);
  assert.deepEqual(lists.all.map(x => x.username), ['em', 'sam', 'kai']);
  assert.deepEqual(lists.mutual.map(x => x.username), ['sam']);
  const partial = connectionLists(parseEntries([{ name: 'followers.json', text: '[{"username":"sam"}]' }]));
  assert.equal(partial.all.length, 1);
  assert.equal(partial.mutual.length, 0);
  assert.equal(partial.notfollowing.length, 0);
});

test('keeps valid Unix seconds and leaves unsupported or absent dates unknown', () => {
  const records = [
    { string_list_data: [{ value: 'ivy', timestamp: 1700000000 }] },
    { username: 'lia', timestamp: '1700000000' },
    ...[undefined, null, -1, 0, true, 1700000000000, 'bad date'].map((timestamp, i) => ({ username: 'demo' + i, timestamp })),
  ];
  const { followers } = parseEntries([{ name: 'followers.json', text: JSON.stringify(records) }]);
  assert.deepEqual(followers.slice(0, 2).map(a => a.timestamp), [1700000000, 1700000000]);
  assert.ok(followers.slice(2).every(a => !('timestamp' in a)));
});

test('activity window ends at the latest known date and distinguishes undated from zero', () => {
  const january = { timestamp: Date.UTC(2026, 0, 1) / 1000 };
  const december = { timestamp: january.timestamp - 1 };
  assert.equal(monthLabel(monthOf(january)), 'Jan 2026');
  assert.equal(monthLabel(monthOf(december)), 'Dec 2025');
  assert.equal(monthOf({}), null);
  const result = activityWindow([january, {}, december, december, { timestamp: 1530000000 }]);
  assert.equal(result.dated, 4);
  assert.equal(result.missing, 1);
  assert.deepEqual(result.months.map(x => x.count), [0, 0, 0, 0, 2, 1]);
  assert.deepEqual(activityWindow([{}]), { months: [], missing: 1, dated: 0 });
  assert.deepEqual(activityWindow([]), { months: [], missing: 0, dated: 0 });
});
