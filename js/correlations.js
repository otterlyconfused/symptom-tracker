import { getAll } from './db.js';
import { el } from './dom.js';
import { notice } from './notice.js';
import { ratingsOf } from './ratings.js';
import { dateValue, minuteOf } from './when.js';

// Groups of two or more symptoms that keep happening within two hours of each other, and groups
// that share a day once the journal is counted, which can include everyday things such as coffee.
// It shows what happens together, never what causes what.

const PERIOD = 30; // days shown, counting today
const WINDOW = 120; // minutes from the first symptom in a group to the last
const MIN_TIMES = 3; // times together before the app says anything
const MIN_SHARE = 0.5; // how much of the time each symptom must come with the whole group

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
    if (!symptoms.has(id)) symptoms.set(id, { id, name: nameOf(id, name), times: [] });
    symptoms.get(id).times.push(minuteOf(entry));
  }
  const all = [...symptoms.values()];
  for (const symptom of all) symptom.times.sort((a, b) => a - b);
  return growGroups(all, (members) => timesTogether(members.map(({ times }) => times)));
}

// The same idea by day, because a note doesn't say what time things happened. It covers what
// was logged and what was noticed in the journal. mentions: [{ date, key, name, isSymptom }]
export function findDayGroups(entries, mentions, nameOf, timedGroups) {
  const items = new Map();
  const add = (id, name, isSymptom, kind, date) => {
    if (!items.has(id)) items.set(id, { id, name, isSymptom, days: new Set(), logged: new Set() });
    items.get(id).days.add(date);
    if (kind === 'logged') items.get(id).logged.add(date);
  };
  for (const entry of entries) {
    for (const { date } of ratingsOf(entry)) add(entry.symptomId, nameOf(entry.symptomId, entry.name), true, 'logged', date);
  }
  for (const { date, key, name, isSymptom } of mentions) add(key, name, isSymptom, 'noticed', date);

  const shared = (members, field) => members.map((item) => item[field]).reduce((a, b) => a.intersection(b)).size;
  return growGroups([...items.values()], (members) => shared(members, 'days'))
    // Only what the journal adds, about at least one symptom, that isn't in the list by time already.
    .filter(({ members, count }) => members.some(({ isSymptom }) => isSymptom)
      && shared(members, 'logged') < count
      && !timedGroups.some((group) => members.every(({ id }) => group.members.some((item) => item.id === id))));
}

// Finds the groups, given a way to count how often some items happened together.
function growGroups(all, countTogether) {
  const totals = new Map(all.map((item) => [item, countTogether([item])]));
  const countOf = (members) => {
    const count = countTogether(members);
    return count >= MIN_TIMES && members.every((item) => count >= totals.get(item) * MIN_SHARE) ? count : 0;
  };

  // Every pair that qualifies grows by the item that fits it best, for as long as one does.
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
    .map(({ members, count }) => ({ members: [...members].sort((a, b) => a.name.localeCompare(b.name)), count }))
    .map((group) => ({ ...group, names: group.members.map(({ name }) => name) }))
    .sort((a, b) => b.count - a.count || a.names.join().localeCompare(b.names.join()));
}

// Entries or notes from the past month. It moves along with today's date.
export function pastMonth(entries, today = new Date()) {
  const first = dateValue(new Date(today.getFullYear(), today.getMonth(), today.getDate() - PERIOD + 1));
  return entries.filter(({ date }) => date >= first);
}

const groupRow = ({ names, count }, unit) => el('li', { class: 'border-b border-line py-4 last:border-0' },
  el('p', { class: 'text-xl leading-snug capitalize wrap-anywhere' }, names.join(' + ')),
  el('p', { class: 'mt-1 text-base text-muted' }, `${count} ${unit}`));

export async function showCorrelations() {
  const [allEntries, symptoms, allNotes] = await Promise.all(['entries', 'symptoms', 'notes'].map(getAll));
  const entries = pastMonth(allEntries);
  // A symptom deleted from the list still counts, under the name kept in its entries.
  const names = new Map(symptoms.map(({ id, name }) => [id, name]));
  const nameOf = (id, kept) => names.get(id) ?? kept;
  const groups = findGroups(entries, nameOf);
  const mentions = pastMonth(allNotes).flatMap((note) => notice(note, symptoms).map((item) => ({ ...item, date: note.date })));
  const dayGroups = findDayGroups(entries, mentions, nameOf, groups);
  document.getElementById('groups').replaceChildren(...(groups.length ? groups.map((group) => groupRow(group, 'times'))
    : [el('li', { class: 'py-4 text-base text-muted' }, 'Nothing found yet. Keep logging.')]));
  document.getElementById('day-groups').replaceChildren(...dayGroups.map((group) => groupRow(group, 'days')));
  document.getElementById('same-day').hidden = dayGroups.length === 0;
}
