import { getAll } from './db.js';
import { el } from './dom.js';
import { openEntry } from './editor.js';
import { findRating, ratingsOf } from './ratings.js';
import { dayName, isActive, minuteOf, monthDay, timeName } from './when.js';

// Every entry, newest first, under the day it started. Tapping one opens it to be changed.
export async function showHistory() {
  const entries = (await getAll('entries')).sort((a, b) => (
    b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || minuteOf(b) - minuteOf(a)));
  const days = Map.groupBy(entries, ({ date }) => date);
  document.getElementById('history-list').replaceChildren(...(entries.length ? [...days].map(([date, items]) => (
    el('section', { class: 'mt-6' },
      el('h2', { class: 'text-base text-muted' }, dayName(date)),
      el('ul', {}, ...items.map(historyRow)))
  )) : [el('p', { class: 'mt-4 text-lg text-muted' }, 'Nothing logged yet.')]));
}

function timesOf(entry) {
  const start = timeName(entry.time);
  if (isActive(entry)) return `${start} · Active`;
  if (!entry.endDate) return start;
  return `${start} to ${entry.endDate === entry.date ? '' : `${monthDay(entry.endDate)}, `}${timeName(entry.endTime)}`;
}

function historyRow(entry) {
  const worst = Math.max(...ratingsOf(entry).map(({ rating }) => rating));
  return el('li', { class: 'border-b border-line' }, el('button', {
    type: 'button',
    class: 'flex min-h-17 w-full items-center gap-5 py-2 text-left active:opacity-60',
    on: { click: () => openEntry(entry, showHistory) },
  },
  el('span', { class: 'min-w-0 flex-1' },
    el('span', { class: 'block text-xl leading-snug wrap-anywhere capitalize' }, entry.name),
    el('span', { class: 'block text-base text-muted' }, timesOf(entry))),
  el('span', { class: 'shrink-0 text-base' }, `${worst} · ${findRating(worst).group}`)));
}
