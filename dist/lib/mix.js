import { shortCount } from './counts.js';

const labels = { mutual: 'Mutuals', notback: 'Don’t follow back', notfollowing: 'You don’t follow back' };
const keys = Object.keys(labels);
const tau = 2 * Math.PI;

function point(angle, radius) {
  return [90 + radius * Math.sin(angle), 90 - radius * Math.cos(angle)].map(value => value.toFixed(3)).join(' ');
}

// Round each corner individually to keep neighboring segments legible at
// small values. Shrink the gap and radius for very thin slices.
function segment(start, sweep) {
  const gap = Math.min(0.029, sweep * 0.16);
  const from = start + gap;
  const to = start + sweep - gap;
  const r = Math.min(4, (to - from) * 14);
  const outer = 87, inner = 62;
  const a = r / outer, b = r / inner;
  return [
    'M', point(from + a, outer),
    'A', outer, outer, 0, Number(to - from - 2 * a > Math.PI), 1, point(to - a, outer),
    'Q', point(to, outer), point(to, outer - r),
    'L', point(to, inner + r),
    'Q', point(to, inner), point(to - b, inner),
    'A', inner, inner, 0, Number(to - from - 2 * b > Math.PI), 0, point(from + b, inner),
    'Q', point(from, inner), point(from, inner + r),
    'L', point(from, outer - r),
    'Q', point(from, outer), point(from + a, outer), 'Z',
  ].join(' ');
}

export function createMix(root, selectList) {
  const chart = root.querySelector('#segments');
  const legend = root.querySelector('#legend');
  const value = root.querySelector('#total');
  const caption = root.querySelector('#totalLabel');
  let breakdown, count;

  function highlight(key) {
    const selected = !!breakdown && !!key && !!count;
    for (const target of root.querySelectorAll('[data-list]')) {
      target.classList.toggle('faded', selected && target.dataset.list !== key);
      target.classList.toggle('highlight', selected && target.dataset.list === key);
    }
    value.textContent = selected ? (breakdown[key].length / count * 100).toFixed(1).replace(/\.0$/, '') + '%'
      : breakdown ? shortCount(count) : '—';
    value.title = breakdown ? count.toLocaleString() : 'Import followers and following';
    caption.textContent = selected ? labels[key] : 'Accounts';
  }

  for (const type of ['pointerover', 'focusin']) root.addEventListener(type, event => highlight(event.target.closest('[data-list]')?.dataset.list));
  root.addEventListener('pointerleave', () => highlight());
  root.addEventListener('focusout', () => highlight());
  root.addEventListener('click', event => {
    const item = event.target.closest('[data-list]');
    if (item) {
      highlight();
      selectList(item.dataset.list);
    }
  });

  return (lists, comparable) => {
    breakdown = comparable ? lists : null;
    count = lists.all.length;
    let start = 0;
    let content = '';
    for (const key of keys) {
      const size = lists[key].length;
      const total = legend.querySelector(`[data-list="${key}"] strong`);
      total.textContent = comparable ? shortCount(size) : '—';
      total.title = comparable ? size.toLocaleString() : 'Import followers and following';
      if (!comparable || !size) continue;
      const sweep = tau * size / count;
      content += size === count
        ? `<circle class="full-ring" data-list="${key}" cx="90" cy="90" r="74.5"/>`
        : `<path data-list="${key}" d="${segment(start, sweep)}"/>`;
      start += sweep;
    }
    chart.innerHTML = content || '<circle class="full-ring" cx="90" cy="90" r="74.5"/>';
    highlight();
  };
}
