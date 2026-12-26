import { getAll } from './db.js';
import { el } from './dom.js';
import { openEnd } from './editor.js';
import { openUpdate } from './log.js';
import { findRating } from './ratings.js';
import { dateValue, isActive, minuteOf, monthDay, timeName } from './when.js';

// The symptoms happening now, on the home page. Logging one makes it active. Update adds a
// rating at a new time, in the same sheet as logging, and keeps the earlier ones. End opens
// a page for when it ended, and then it is part of the history.

const section = document.getElementById('active-section');
const list = document.getElementById('active-list');
const LINK = 'min-h-12 text-lg underline decoration-1 underline-offset-4 active:opacity-50';

export async function showActive() {
  const entries = (await getAll('entries')).filter(isActive).sort((a, b) => minuteOf(b) - minuteOf(a));
  section.hidden = entries.length === 0;
  list.replaceChildren(...entries.map(activeRow));
}

function activeRow(entry) {
  const day = entry.date === dateValue(new Date()) ? '' : `${monthDay(entry.date)}, `;
  const row = el('li', { class: 'border-b border-line last:border-0' },
    // With large text, the buttons go under the name.
    el('div', { class: 'flex min-h-17 flex-wrap items-center gap-x-5 py-2' },
      el('div', { class: 'min-w-0 flex-[1_1_8rem]' },
        el('p', { class: 'text-xl leading-snug wrap-anywhere capitalize' }, entry.name),
        el('p', { class: 'text-base' }, `${entry.rating} · ${findRating(entry.rating).group}`),
        el('p', { class: 'text-base text-muted' }, `Started ${day}${timeName(entry.time)}`)),
      el('div', { class: 'ml-auto flex shrink-0 gap-5' },
        el('button', {
          type: 'button', class: LINK, 'aria-label': `Update: ${entry.name}`, on: { click: () => openUpdate(entry, showActive) },
        }, 'Update'),
        el('button', {
          type: 'button',
          class: `${LINK} min-w-11 text-right`,
          'aria-label': `End: ${entry.name}`,
          on: { click: () => openEnd(entry, showActive) },
        }, 'End'))));
  return row;
}
