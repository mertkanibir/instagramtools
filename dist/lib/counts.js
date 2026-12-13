const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 3 });

// Keep the precise totals in the tabs, file summary and native tooltips.
export function shortCount(value) {
  return value >= 10000 ? compact.format(value) : value.toLocaleString();
}
