import { getAll } from './db.js';
import { el } from './dom.js';

// Two graphs of symptom pairs. The first counts the links the person made with Correlate
// With. The second is found by the app, from which symptoms were logged on the same day.
// They show what happens together, never what causes what.

const MIN_DAYS = 3; // days together before the app says anything
const MAX_CHANCE = 0.01; // how likely the overlap may be as plain coincidence
const LONG_GAP = 7; // days without any entry, after which the app assumes logging had stopped

const pairKey = (a, b) => [a, b].sort().join(' ');
const mostFirst = (a, b) => b.count - a.count || a.names.join().localeCompare(b.names.join());

// How many entries link each pair, whichever of the two was being logged.
export function linkedPairs(entries, nameOf) {
  const pairs = new Map();
  for (const entry of entries) {
    for (const { symptomId, name } of entry.related ?? []) {
      const key = pairKey(entry.symptomId, symptomId);
      const pair = pairs.get(key) ?? { names: [nameOf(entry.symptomId, entry.name), nameOf(symptomId, name)], count: 0 };
      pair.count += 1;
      pairs.set(key, pair);
    }
  }
  return [...pairs.values()].sort(mostFirst);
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
  const symptoms = new Map();
  for (const { symptomId, name, date } of entries) {
    if (!symptoms.has(symptomId)) symptoms.set(symptomId, { name: nameOf(symptomId, name), days: new Set() });
    symptoms.get(symptomId).days.add(date);
  }
  const list = [...symptoms.values()];
  const found = [];
  list.forEach((a, i) => {
    for (const b of list.slice(i + 1)) {
      const count = [...a.days].filter((day) => b.days.has(day)).length;
      if (count >= MIN_DAYS && chanceOfOverlap(total, a.days.size, b.days.size, count) <= MAX_CHANCE) {
        found.push({ names: [a.name, b.name], count });
      }
    }
  });
  return found.sort(mostFirst);
}

// One bar for each pair, with its count at the end.
function drawGraph(id, pairs, unit, nothing) {
  const most = Math.max(...pairs.map(({ count }) => count));
  document.getElementById(id).replaceChildren(...(pairs.length ? pairs.map(({ names, count }) => {
    const bar = el('span', { class: 'h-3.5 rounded-r bg-muted' });
    bar.style.width = `${(count / most) * 88}%`;
    return el('li', { class: 'mt-5' },
      el('p', { class: 'text-lg leading-snug wrap-anywhere' }, names.join(' + ')),
      el('p', { class: 'mt-1.5 flex items-center gap-2.5 text-lg leading-none' }, bar, String(count),
        el('span', { class: 'sr-only' }, count === 1 ? unit : `${unit}s`)));
  }) : [el('li', { class: 'mt-3 text-base text-muted' }, nothing)]));
}

export async function showCorrelations() {
  const [entries, symptoms] = await Promise.all([getAll('entries'), getAll('symptoms')]);
  // A symptom deleted from the list still counts, under the name kept in its entries.
  const names = new Map(symptoms.map(({ id, name }) => [id, name]));
  const nameOf = (id, kept) => names.get(id) ?? kept;
  drawGraph('linked-graph', linkedPairs(entries, nameOf), 'time', 'Nothing linked yet.');
  drawGraph('found-graph', foundPairs(entries, nameOf), 'day', 'Nothing found yet. Keep logging.');
}
