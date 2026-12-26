import { remove, save } from './db.js';
import { arrow, el, toast } from './dom.js';
import { ratingGraph } from './graph.js';
import { ratingsOf } from './ratings.js';
import { isActive, minuteOf, onClockOf, placeAt, readWhen, setWhen, typeOver } from './when.js';

// The full-screen page for ending a symptom, and for changing one from the history. The graph
// of its ratings stays closed until it is tapped. Nothing is stored until Save.

const page = document.getElementById('editor');
const LINK = 'min-h-12 text-lg underline decoration-1 underline-offset-4 active:opacity-50 disabled:opacity-35';

export const openEnd = (entry, onSaved) => open(entry, onSaved, true);
export const openEntry = (entry, onSaved) => open(entry, onSaved, false);

// A day and a time that are typed over. get() gives null if either can't be read.
function whenFields(label, when, onChange) {
  const field = (name, size) => el('input', {
    name, size, 'aria-label': `${label}: ${name === 'date' ? 'day' : 'time'}`, autocomplete: 'off', autocorrect: 'off', enterkeyhint: 'done',
    class: 'plain-field min-h-12 text-xl text-ink',
  });
  const date = field('date', 10);
  const time = field('time', 9);
  setWhen(date, when.date);
  setWhen(time, when.time);
  const get = () => {
    const typed = { date: readWhen(date), time: readWhen(time) };
    if (!typed.date || !typed.time) return null;
    return typed.date === when.date && typed.time === when.time ? when : onClockOf(typed, when);
  };
  for (const input of [date, time]) {
    typeOver(input);
    input.addEventListener('blur', () => {
      const typed = get();
      if (typed) onChange(typed);
    });
  }
  return { get, node: el('div', {}, el('p', { class: 'mt-5 text-lg text-muted' }, label), el('div', { class: 'flex flex-wrap gap-x-7' }, date, time)) };
}

function open(entry, onSaved, isEnding) {
  const points = ratingsOf(entry).map((point) => ({ ...point }));
  const now = Math.floor(Date.now() / 60000);
  const isStillActive = isActive(entry) && !isEnding;
  // When it ended. Undefined for older entries, which don't say.
  let end;
  if (isEnding) end = placeAt(now, entry);
  else if (entry.endDate) end = { date: entry.endDate, time: entry.endTime, utcOffset: entry.endUtcOffset };

  const problem = el('p', { class: 'mt-2 text-base text-danger', role: 'status' });
  const saveButton = el('button', { type: 'submit', class: LINK }, 'Save');
  const redraw = () => { if (!graphBox.hidden) graph.draw(); };

  const start = isEnding ? null : whenFields('Started', { ...points[0] }, (when) => {
    Object.assign(points[0], { date: when.date, time: when.time, utcOffset: when.utcOffset });
    redraw();
  });
  let stop;
  const makeStop = () => whenFields(isEnding ? 'When did it end?' : 'Ended', end, (when) => {
    end = when;
    redraw();
  });
  let stopNode;
  if (end) {
    stop = makeStop();
    stopNode = stop.node;
  } else {
    stopNode = el('div', {},
      el('p', { class: 'mt-5 text-lg text-muted' }, 'Ended'),
      el('div', { class: 'flex min-h-12 items-center gap-7 text-xl' }, isStillActive ? 'Still active' : 'Not recorded',
        isStillActive ? null : el('button', { type: 'button', class: LINK, on: { click: () => {
          end = placeAt(minuteOf(points.at(-1)), points.at(-1));
          stop = makeStop();
          stopNode.replaceWith(stop.node);
          redraw();
        } } }, 'Add')));
  }

  const graph = ratingGraph(points, { getEnd: () => (isStillActive ? now : end && minuteOf(end)), isNow: isStillActive });
  const graphBox = el('div', { hidden: true }, graph.node);
  const toggle = el('button', {
    type: 'button',
    'aria-expanded': 'false',
    class: 'group mt-5 flex min-h-12 items-center gap-3 self-start text-[1.375rem] active:opacity-50',
    on: { click: () => {
      graphBox.hidden = !graphBox.hidden;
      toggle.setAttribute('aria-expanded', String(!graphBox.hidden));
      redraw();
      if (!graphBox.hidden) graphBox.scrollIntoView({ block: 'nearest' });
    } },
  }, 'Intensity Over Time', arrow());

  function findProblem() {
    if ((start && !start.get()) || (stop && !stop.get())) return 'Check the day and time.';
    if (stop) end = stop.get();
    const minutes = points.map(minuteOf);
    const ended = end && minuteOf(end);
    if (ended !== undefined && ended < minutes[0]) return 'That’s before it started.';
    if (Math.max(ended ?? 0, ...minutes) > Date.now() / 60000) return 'That hasn’t happened yet.';
    if (minutes.some((minute, i) => minute < minutes[i - 1] || minute > (ended ?? Infinity))) {
      return 'Some of the ratings are outside these times. Change the times, or the dots under Intensity Over Time.';
    }
    return '';
  }

  const submit = async (event) => {
    event.preventDefault();
    if (saveButton.disabled) return;
    problem.textContent = findProblem();
    if (problem.textContent) {
      problem.scrollIntoView({ block: 'nearest' });
      return;
    }
    const { date, time, utcOffset } = points[0];
    saveButton.disabled = true;
    try {
      await save('entries', {
        ...entry,
        date,
        time,
        utcOffset,
        rating: points.at(-1).rating,
        ratings: points,
        ...(end && { active: false, endDate: end.date, endTime: end.time, endUtcOffset: end.utcOffset }),
      });
      page.close();
      toast(isEnding ? `${entry.name} ended` : 'Changes saved');
      await onSaved();
    } catch (error) {
      failed(error);
      saveButton.disabled = false;
    }
  };

  const erase = async () => {
    if (!confirm(`Delete this ${entry.name} entry?`)) return;
    try {
      await remove('entries', entry.id);
      page.close();
      toast('Entry deleted');
      await onSaved();
    } catch (error) {
      failed(error);
    }
  };

  page.replaceChildren(el('form', { class: 'flex min-h-full flex-col p-safe', on: { submit } },
    el('h1', { class: 'text-3xl capitalize wrap-anywhere', tabindex: '-1', autofocus: true }, `${isEnding ? 'End ' : ''}${entry.name}`),
    start?.node,
    stopNode,
    problem,
    toggle,
    graphBox,
    el('div', { class: 'mt-auto flex gap-6 pt-5' },
      saveButton,
      isEnding ? null : el('button', { type: 'button', class: `${LINK} text-danger`, on: { click: erase } }, 'Delete'),
      el('button', { type: 'button', class: `${LINK} ml-auto`, on: { click: () => page.close() } }, 'Cancel'))));
  page.showModal();
  page.scrollTop = 0;
}

function failed(error) {
  console.error(error);
  alert('That couldn’t be saved. Please try again.');
}
