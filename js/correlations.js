import { getAll } from './db.js';
import { el } from './dom.js';
import { dateValue } from './when.js';

// A graph of symptom pairs, found from which symptoms were logged on the same day. It shows
// what happens together, never what causes what.
//
// The percentage is: of the days with either symptom, how many had both.

const PERIOD = 30; // days shown, counting today
const MIN_DAYS = 3; // days together before the app says anything
const MAX_CHANCE = 0.05; // how likely the overlap may be as plain coincidence
const LONG_GAP = 7; // days without any entry, after which the app assumes logging had stopped

const mostFirst = (a, b) => b.count - a.count || a.names.join().localeCompare(b.names.join());

function daysBySymptom(entries) {
  const days = new Map();
  for (const { symptomId, date } of entries) {
    if (!days.has(symptomId)) days.set(symptomId, new Set());
    days.get(symptomId).add(date);
  }
  return days;
}

const dayNumber = (date) => Date.parse(`${date}T00:00Z`) / 86400000;

// The days being tracked: every day from the first entry to the last, except long gaps.
function countTrackedDays(entries) {
  const days = [...new Set(entries.map(({ date }) => dayNumber(date)))].sort((a, b) => a - b);
  return days.reduce((total, day, i) => {
    const step = i ? day - days[i - 1] : 1;
    return total + (step > LONG_GAP ? 1 : step);
  }, 0);
}

// The chance that two unrelated symptoms, on `a` and `b` of `total` days, would share at
// least `both` days (Fisher's exact test, one-sided).
export function chanceOfOverlap(total, a, b, both) {
  const logFactorial = [0];
  for (let i = 1; i <= total; i += 1) logFactorial.push(logFactorial[i - 1] + Math.log(i));
  const logChoose = (n, k) => logFactorial[n] - logFactorial[k] - logFactorial[n - k];
  let chance = 0;
  for (let k = Math.max(both, a + b - total); k <= Math.min(a, b); k += 1) {
    chance += Math.exp(logChoose(a, k) + logChoose(total - a, b - k) - logChoose(total, b));
  }
  return chance;
}

// Pairs logged on the same day too often to be likely coincidence.
export function foundPairs(entries, nameOf) {
  const total = countTrackedDays(entries);
  const names = new Map(entries.map(({ symptomId, name }) => [symptomId, nameOf(symptomId, name)]));
  const list = [...daysBySymptom(entries)].map(([id, days]) => ({ name: names.get(id), days }));
  const found = [];
  list.forEach((a, i) => {
    for (const b of list.slice(i + 1)) {
      const count = a.days.intersection(b.days).size;
      if (count >= MIN_DAYS && chanceOfOverlap(total, a.days.size, b.days.size, count) <= MAX_CHANCE) {
        found.push({ names: [a.name, b.name], count, percent: Math.round((count / a.days.union(b.days).size) * 100) });
      }
    }
  });
  return found.sort(mostFirst);
}

// One bar for each pair, with its count and percentage at the end.
function drawGraph(pairs) {
  const most = Math.max(...pairs.map(({ count }) => count));
  document.getElementById('found-graph').replaceChildren(...(pairs.length ? pairs.map(({ names, count, percent }) => {
    const bar = el('span', { class: 'h-3.5 rounded-r bg-muted' });
    bar.style.width = `${(count / most) * 74}%`;
    return el('li', { class: 'mt-5' },
      el('p', { class: 'text-lg leading-snug wrap-anywhere' }, names.join(' + ')),
      el('p', { class: 'mt-1.5 flex items-center gap-2.5 text-lg leading-none' }, bar, String(count),
        el('span', { class: 'sr-only' }, 'days'),
        el('span', { class: 'text-base text-muted' }, `${percent}%`)));
  }) : [el('li', { class: 'mt-3 text-base text-muted' }, 'Nothing found yet. Keep logging.')]));
}

// Entries from the past month. It moves along with today's date.
export function pastMonth(entries, today = new Date()) {
  const first = dateValue(new Date(today.getFullYear(), today.getMonth(), today.getDate() - PERIOD + 1));
  return entries.filter(({ date }) => date >= first);
}

export async function showCorrelations() {
  const [allEntries, symptoms] = await Promise.all([getAll('entries'), getAll('symptoms')]);
  const entries = pastMonth(allEntries);
  // A symptom deleted from the list still counts, under the name kept in its entries.
  const names = new Map(symptoms.map(({ id, name }) => [id, name]));
  const nameOf = (id, kept) => names.get(id) ?? kept;
  drawGraph(foundPairs(entries, nameOf));
}
