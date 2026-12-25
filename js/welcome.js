// Each message finishes the word "Welcome" above it.
export const MESSAGES = [
  'back',
  'to a brand new day',
  'to a fresh start',
  'to your quiet corner',
  'in, take a breath',
  'to a gentle day',
  'just as you are',
];

// Every week uses all the messages once, in an order that looks random but is
// worked out from the date, so a day keeps its message and nothing is stored.
export function messageFor(date) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  const week = Math.floor(day / 7);
  const order = shuffled(week);
  // Don't start a week with the message that ended the one before.
  if (order[0] === shuffled(week - 1).at(-1)) {
    [order[0], order[1]] = [order[1], order[0]];
  }
  return order[day - week * 7];
}

function shuffled(seed) {
  const random = randomFrom(seed);
  const list = [...MESSAGES];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Small seeded random number generator (mulberry32).
function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
