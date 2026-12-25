import { LOOPS, swirlPath } from './swirl.js';

// Daily affirmations, each split over two lines. The first letter has to be one
// of the letters in CURLS, because the swirl grows out of its curl.
export const MESSAGES = [
  ['You are', 'enough'],
  ['Enjoy', 'the journey'],
  ['You are', 'capable'],
  ['Don’t forget', 'to breathe'],
  ['You’ve', 'got this'],
  ['Believe', 'in yourself'],
  ['All seasons', 'change'],
];

// Where the swirl joins each letter: its offset from the swirl's own start, and
// the thickness of the letter there. Measured from the font. "tip" is the left,
// top and bottom of the box that hides the end of the letter's own curl.
const CURLS = {
  A: { x: 221.6, y: -53, width: 5.4, loops: LOOPS.hook, tip: [138, 90, 106.5], mirror: '-1 1' },
  B: { x: -7.2, y: -27.6, width: 5.2, loops: LOOPS.short, tip: [130, 105, 121] },
  D: { x: -3.5, y: -27.6, width: 4.9, loops: LOOPS.short, tip: [130, 105, 121] },
  E: { x: 79.6, y: 149, width: 12, loops: LOOPS.wide, tip: [98, 70, 106.5], mirror: '1 -1' },
  M: { x: 2.8, y: 1, width: 6.4 },
  N: { x: 1.8, y: -1, width: 7.6 },
  R: { x: -4.6, y: -27.6, width: 3.7, loops: LOOPS.short, tip: [130, 105, 121] },
  U: { x: 3.2, y: -11, width: 5.7 },
  V: { x: 7.2, y: -6, width: 8.8 },
  W: { x: 0.2, y: 0, width: 10.1 },
  Y: { x: 8.3, y: -10, width: 7.5 },
};

const FIRST_LINE_START = 60;
const SWIRL_START = -25;
const SECOND_LINE_INDENT = 150;
const EDGE_GAP = 18;
const LAST_LETTER_TAIL = 22; // how far a final stroke reaches past its letter

// Draws a message into the welcome SVG. The font must be loaded, because the
// lines are placed by their width.
export function drawMessage(svg, [first, second]) {
  const [top, bottom] = svg.querySelectorAll('text');
  top.textContent = first;
  bottom.textContent = second;
  const { x, y, width: curlWidth, loops = LOOPS.full, tip = [104, 78, 106.5], mirror = '1 1' } = CURLS[first[0]];
  svg.querySelector('#swirl').setAttribute('d', swirlPath(curlWidth, loops));
  svg.querySelector('#tip-box').setAttribute('d', `M${tip[0]} ${tip[1]}H157V${tip[2]}H${tip[0]}Z`);
  for (const part of svg.querySelectorAll('.curl')) {
    part.setAttribute('transform', `translate(${x} ${y}) scale(${mirror})`);
  }
  // A long second line is indented less, so it still fits.
  const viewWidth = svg.viewBox.baseVal.width;
  const longest = viewWidth - 2 * EDGE_GAP + SWIRL_START - LAST_LETTER_TAIL - FIRST_LINE_START;
  const secondLength = bottom.getComputedTextLength();
  const indent = Math.min(SECOND_LINE_INDENT, longest - secondLength);
  const end = FIRST_LINE_START + Math.max(top.getComputedTextLength(), secondLength + indent);
  bottom.setAttribute('x', end);
  const width = end + LAST_LETTER_TAIL - SWIRL_START;
  const left = (viewWidth - width) / 2 - SWIRL_START;
  svg.querySelector('g').setAttribute('transform', `translate(${left})`);
  svg.setAttribute('aria-label', `${first} ${second}`);
}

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
