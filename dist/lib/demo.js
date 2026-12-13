// Self-contained fictional snapshot. Demo accounts intentionally have no URLs.
const profiles = [
  ['Sofia Reyes', 'sofia.frames'], ['Luca Moretti', 'luca.outside'],
  ['Amara Cole', 'by.amara'], ['Kai Tanaka', 'kaitanaka'],
  ['Finn Brooks', 'finn.inmotion'], ['Mina Park', 'minastudio'],
  ['Leo Costa', 'leo.costa'], ['Isla Hayes', 'islaonfilm'],
  ['Eli Woods', 'eliincolor'], ['Clara Vale', 'clara.vale'],
  ['Arlo Rossi', 'arlo.jpeg'], ['Lucia Cruz', 'lucia.travels'],
  ['Emi Wu', 'makingsbyemi'], ['Theo Bell', 'theo.bell'],
  ['Zara King', 'zara.creates'], ['Nico Silva', 'nicosunsets'],
];
const firstNames = 'Avery Bea Clara Drew Evan Flora Gia Henry Iris Jay Kian Lina Miles Noa Oscar Pia Quinn Rio Sam Tali Una Vincent Wren Xavi Yuki Zoe Ada Beau Cora Dylan Elif Fran Gus Han Ines Juno Kris Lee Mira'.split(' ');
const lastNames = 'Lima Reed Klein Kang Lin Jones Gray Okafor Kumar Zhang Lane Foley Bell Young Lake Foster Brown Johnson Tran Olsen Walsh Saito Ortiz Gomez Vega Smith King Russo Davis Scott Yang Shah Khan Morel Kim Hill Vidal Chen'.split(' ');

function person(index) {
  if (index < profiles.length) {
    const [name, username] = profiles[index];
    return { name, username, portrait: index };
  }
  const offset = index - profiles.length;
  const first = firstNames[offset % firstNames.length];
  const last = lastNames[(Math.floor(offset / firstNames.length) + 7 * (offset % firstNames.length)) % lastNames.length];
  return { name: first + ' ' + last, username: (first + '.' + last).toLowerCase() };
}

export function demoData() {
  const followers = [], following = [], contacts = [], pending = [];
  const start = Date.UTC(2026, 10, 18) / 1000;
  let timestamp = start;
  for (let i = 0; i < 1420; i++) {
    const profile = person(i);
    // A permutation distributes the three relationships across the timeline.
    const rank = (i * 439 + 40) % 1420;
    if (i) timestamp -= Math.round(48700 + 31500 * Math.sin(i / 15) + 5300 * Math.sin(i));
    if (rank < 968) following.push({ ...profile, timestamp });
    if (rank < 832 || rank >= 968) followers.push({ ...profile, timestamp: timestamp - (rank % 30) * 3600 });
    if (i < profiles.length) contacts.push({ name: profile.name, portrait: i, phone: '+1 202-555-' + (101 + i).toString().padStart(4, '0') });
  }
  for (let i = 0; i < 24; i++) pending.push({ ...person(1420 + i), timestamp: start - i * 132178 });
  return { followers, following, contacts, pending, loaded: new Set(['followers', 'following', 'pending', 'contacts']) };
}
