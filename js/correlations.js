import { getAll } from './db.js';
import { el } from './dom.js';
import { dateValue } from './when.js';

// Groups of two or more symptoms that keep happening within two hours of each other.
// It shows what happens together, never what causes what.

const PERIOD = 30; // days shown, counting today
const WINDOW = 120; // minutes from the first symptom in a group to the last
const MIN_TIMES = 3; // times together before the app says anything
const MIN_SHARE = 0.5; // how much of the time each symptom must come with the whole group

// Minutes on one worldwide clock, so midnight, travel and clock changes don't matter.
const minuteOf = ({ date, time, utcOffset }) => Date.parse(`${date}T${time}Z`) / 60000 - (utcOffset ?? 0);

// How often all of these symptoms happened within the window. Each list holds one symptom's
// times, in order. Logging a symptom again within the window counts as the same time.
function timesTogether(lists) {
  let count = 0;
  let from = -Infinity;
  for (const start of lists.flat().sort((a, b) => a - b)) {
    if (start > from && lists.every((times) => times.some((time) => time >= start && time <= start + WINDOW))) {
      count += 1;
      from = start + WINDOW;
    }
  }
  return count;
}

export function findGroups(entries, nameOf) {
  const symptoms = new Map();
  for (const entry of entries) {
    const { symptomId: id, name } = entry;
    if (!symptoms.has(id)) symptoms.set(id, { name: nameOf(id, name), times: [] });
    symptoms.get(id).times.push(minuteOf(entry));
  }
  const all = [...symptoms.values()];
  for (const symptom of all) {
    symptom.times.sort((a, b) => a - b);
    symptom.total = timesTogether([symptom.times]);
  }

  const countOf = (members) => {
    const count = timesTogether(members.map(({ times }) => times));
    return count >= MIN_TIMES && members.every(({ total }) => count >= total * MIN_SHARE) ? count : 0;
  };

  // Every pair that qualifies grows by the symptom that fits it best, for as long as one does.
  const groups = [];
  all.forEach((a, i) => {
    for (const b of all.slice(i + 1)) {
      let members = [a, b];
      let count = countOf(members);
      while (count) {
        const options = all.filter((item) => !members.includes(item))
          .map((item) => ({ members: [...members, item], count: countOf([...members, item]) }));
        const best = options.reduce((top, option) => (option.count > top.count ? option : top), { count: 0 });
        if (!best.count) break;
        ({ members, count } = best);
      }
      if (count) groups.push({ members: new Set(members), count });
    }
  });

  // A group that is part of a larger one isn't shown again.
  return groups
    .filter(({ members }, i) => !groups.some((other, j) => i !== j && members.isSubsetOf(other.members)
      && (other.members.size > members.size || j < i)))
    .map(({ members, count }) => ({ names: [...members].map(({ name }) => name).sort((a, b) => a.localeCompare(b)), count }))
    .sort((a, b) => b.count - a.count || a.names.join().localeCompare(b.names.join()));
}

// Entries from the past month. It moves along with today's date.
export function pastMonth(entries, today = new Date()) {
  const first = dateValue(new Date(today.getFullYear(), today.getMonth(), today.getDate() - PERIOD + 1));
  return entries.filter(({ date }) => date >= first);
}

export async function showCorrelations() {
  const [entries, symptoms] = await Promise.all([getAll('entries'), getAll('symptoms')]);
  // A symptom deleted from the list still counts, under the name kept in its entries.
  const names = new Map(symptoms.map(({ id, name }) => [id, name]));
  const groups = findGroups(pastMonth(entries), (id, kept) => names.get(id) ?? kept);
  document.getElementById('groups').replaceChildren(...(groups.length ? groups.map(({ names: members, count }) => (
    el('li', { class: 'border-b border-line py-4 last:border-0' },
      el('p', { class: 'text-xl leading-snug wrap-anywhere' }, members.join(' + ')),
      el('p', { class: 'mt-1 text-base text-muted' }, `${count} times`))
  )) : [el('li', { class: 'py-4 text-base text-muted' }, 'Nothing found yet. Keep logging.')]));
}
