import { el } from './dom.js';
import { RATINGS } from './ratings.js';

// The rating scale, as a key for reading the numbers.
const cell = 'py-2.5 align-top text-sm leading-snug';
document.getElementById('rating-table').append(
  el('thead', {}, el('tr', { class: 'border-b border-line text-left text-sm text-muted' },
    el('th', { scope: 'col', class: 'w-9 py-2 font-[inherit]' }, el('span', { class: 'sr-only' }, 'Rating')),
    el('th', { scope: 'col', class: 'py-2 pr-4 font-[inherit]' }, 'What I Can Do'),
    el('th', { scope: 'col', class: 'py-2 font-[inherit]' }, 'How Distracting'))),
  ...[...new Set(RATINGS.map((item) => item.group))].map((group) => el('tbody', {},
    el('tr', {}, el('th', { scope: 'rowgroup', colspan: 3, class: 'pt-5 pb-1 text-left text-lg font-[inherit]' }, group)),
    ...RATINGS.filter((item) => item.group === group).map(({ rating, can, distraction }) => el('tr', { class: 'border-b border-line' },
      el('th', { scope: 'row', class: 'py-2 text-left align-top text-xl leading-snug font-[inherit]' }, String(rating)),
      el('td', { class: `${cell} pr-4` }, can),
      el('td', { class: `${cell} text-muted` }, distraction))))),
);
