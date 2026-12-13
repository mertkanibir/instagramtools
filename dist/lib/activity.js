import { shortCount } from './counts.js';

const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
export function monthOf(account) {
  if (!account.timestamp) return null;
  const date = new Date(account.timestamp * 1000);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
}

export function monthLabel(month) {
  return monthFormat.format(Date.UTC(Math.floor(month / 12), month % 12));
}

// Aggregate the six months ending with the newest *recorded* date. This is a
// snapshot of existing relationships. It cannot show gains or losses over time.
export function activityWindow(accounts) {
  const counts = new Map();
  let missing = 0, latest = null;
  for (const account of accounts) {
    const month = monthOf(account);
    if (month === null) {
      missing++;
      continue;
    }
    counts.set(month, (counts.get(month) ?? 0) + 1);
    if (latest === null || month > latest) latest = month;
  }
  const months = latest === null ? [] : Array.from({ length: 6 }, (_, i) => {
    const month = latest - 5 + i;
    return { month, count: counts.get(month) ?? 0 };
  });
  return { months, missing, dated: accounts.length - missing };
}

export function createActivity(root, selectMonth) {
  const series = root.querySelector('select');
  const bars = root.querySelector('#bars');
  const summary = root.querySelector('#dateCoverage');
  let data;
  function render() {
    const key = series.value;
    const { months, missing, dated } = activityWindow(data[key]);
    summary.textContent = data.loaded.has(key) ? `${dated.toLocaleString()} dated · ${missing.toLocaleString()} undated` : 'List missing';
    if (!months.length) {
      bars.textContent = !data.loaded.has(key) ? 'Import this list to see its dates.'
        : missing ? 'This list contains no recorded dates.' : 'This list is empty.';
      return;
    }
    const max = Math.max(...months.map(m => m.count));
    bars.innerHTML = months.map(({ month, count }) => {
      const label = monthLabel(month);
      const shortLabel = label.replace(/ (\d\d)(\d\d)$/, ' ’$2');
      return `<button data-month="${month}" ${count ? '' : 'disabled'} aria-label="${shortCount(count)} ${shortLabel} · ${key}" title="${count.toLocaleString()} ${key} in ${label}">
        <strong>${shortCount(count)}</strong>
        <span style="--height:${count / max}"></span>${shortLabel}
      </button>`;
    }).join('');
  }
  function toggle(active) {
    root.querySelector('#mixTitle').textContent = active ? 'Follow dates' : 'Connection mix';
    root.querySelector('#showMix').setAttribute('aria-pressed', String(!active));
    root.querySelector('#showDates').setAttribute('aria-pressed', String(active));
    root.querySelector('.mix-content').hidden = active;
    root.querySelector('#activity').hidden = !active;
    if (active) render();
  }
  root.querySelector('#showMix').addEventListener('click', () => toggle(false));
  root.querySelector('#showDates').addEventListener('click', () => toggle(true));
  series.addEventListener('change', render);
  bars.addEventListener('click', event => {
    const button = event.target.closest('[data-month]');
    if (button) selectMonth(series.value, Number(button.dataset.month));
  });
  return records => {
    data = records;
    const keys = ['followers', 'following', 'pending'];
    series.value = keys.find(key => data[key].some(item => item.timestamp)) ?? keys.find(key => data.loaded.has(key)) ?? keys[0];
    bars.replaceChildren();
    summary.textContent = '';
    toggle(false);
  };
}
