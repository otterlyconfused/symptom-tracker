import { getAll, save } from './db.js';
import { el, toast } from './dom.js';
import { openUpdate } from './log.js';
import { findRating, ratingsOf } from './ratings.js';
import { dateValue, isActive, minuteOf, monthDay, offsetAt, readWhen, setWhen, timeName, timeValue, typeOver } from './when.js';

// The symptoms happening now, on the home page. Logging one makes it active. Update adds a
// rating at a new time, in the same sheet as logging, and keeps the earlier ones. End asks when
// it ended, on the page, and then it is part of the history.

const section = document.getElementById('active-section');
const list = document.getElementById('active-list');
const LINK = 'min-h-12 text-lg underline decoration-1 underline-offset-4 active:opacity-50 disabled:opacity-35';

let openPanel; // the space for typing when one ended. Only one is open at a time.
function closePanel() {
  openPanel?.remove();
  openPanel = undefined;
}

export async function showActive() {
  if (openPanel) return; // coming back to the app must not wipe what is being typed
  const entries = (await getAll('entries')).filter(isActive).sort((a, b) => minuteOf(b) - minuteOf(a));
  if (openPanel) return;
  section.hidden = entries.length === 0;
  list.replaceChildren(...entries.map(activeRow));
}

function activeRow(entry) {
  const day = entry.date === dateValue(new Date()) ? '' : `${monthDay(entry.date)}, `;
  const row = el('li', { class: 'border-b border-line last:border-0' },
    el('div', { class: 'flex min-h-17 items-center gap-5 py-2' },
      el('div', { class: 'min-w-0 flex-1' },
        el('p', { class: 'text-xl leading-snug wrap-anywhere capitalize' }, entry.name),
        el('p', { class: 'text-base' }, `${entry.rating} · ${findRating(entry.rating).group}`),
        el('p', { class: 'text-base text-muted' }, `Since ${day}${timeName(entry.time)}`)),
      el('button', {
        type: 'button', class: LINK, 'aria-label': `Update: ${entry.name}`, on: { click: () => openUpdate(entry, showActive) },
      }, 'Update'),
      el('button', {
        type: 'button',
        class: `${LINK} min-w-11 text-right`,
        'aria-label': `End: ${entry.name}`,
        on: { click: () => {
          const wasOpen = openPanel?.parentElement === row;
          closePanel();
          if (wasOpen) return;
          openPanel = endPanel(entry);
          row.append(openPanel);
          openPanel.scrollIntoView({ block: 'nearest' });
        } },
      }, 'End')));
  return row;
}

function endPanel(entry) {
  const question = el('p', { class: 'text-base text-muted', role: 'status' }, 'When did it end?');
  const field = (name, label, size) => el('input', {
    name, size, 'aria-label': label, autocomplete: 'off', autocorrect: 'off', enterkeyhint: 'done', class: 'plain-field',
  });
  const date = field('date', 'Day it ended', 10);
  const time = field('time', 'Time it ended', 9);
  const now = new Date();
  setWhen(date, dateValue(now));
  setWhen(time, timeValue(now));
  typeOver(date);
  typeOver(time);
  const button = el('button', { type: 'submit', class: LINK }, 'Save');

  const submit = async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    const endDate = readWhen(date);
    const endTime = readWhen(time);
    if (!endDate || !endTime) {
      question.textContent = `Check the ${endDate ? 'time' : 'day'}. When did it end?`;
      return;
    }
    const endUtcOffset = offsetAt(endDate, endTime);
    const end = minuteOf({ date: endDate, time: endTime, utcOffset: endUtcOffset });
    const problem = end < minuteOf(entry) ? 'That’s before it started. When did it end?'
      : end < minuteOf(ratingsOf(entry).at(-1)) ? 'That’s before your last update. When did it end?'
      : end > Date.now() / 60000 ? 'That hasn’t happened yet. When did it end?' : '';
    if (problem) {
      question.textContent = problem;
      return;
    }
    button.disabled = true;
    try {
      await save('entries', { ...entry, active: false, endDate, endTime, endUtcOffset });
      closePanel();
      toast(`${entry.name} ended`);
      await showActive();
    } catch (error) {
      console.error(error);
      button.disabled = false;
      alert('That couldn’t be saved. Please try again.');
    }
  };
  return el('form', { class: 'pb-2 pl-4', on: { submit } },
    question,
    el('div', { class: 'flex gap-6' }, date, time),
    el('div', { class: 'flex justify-between' }, button,
      el('button', { type: 'button', class: LINK, on: { click: closePanel } }, 'Cancel')));
}

// Tapping anywhere outside the open space closes it. End has already opened or closed one by then.
let openBefore;
const page = document.querySelector('main');
page.addEventListener('click', () => { openBefore = openPanel; }, true);
page.addEventListener('click', ({ target }) => {
  if (openPanel && openPanel === openBefore && !openPanel.contains(target)) closePanel();
});
addEventListener('hashchange', closePanel);
