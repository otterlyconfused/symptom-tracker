import { getAll, merge, STORES } from './db.js';
import { toast } from './dom.js';
import { findRating, ratingChanges } from './ratings.js';

const FORMAT = 1;

export async function showData() {
  const count = (await getAll('entries')).length;
  document.getElementById('entry-count').textContent = count === 1 ? '1 entry on this phone' : `${count} entries on this phone`;
}

export async function makeBackup() {
  const stores = await Promise.all(STORES.map(getAll));
  return {
    app: 'symptom-tracker',
    format: FORMAT,
    exportedAt: new Date().toISOString(),
    ...Object.fromEntries(STORES.map((name, i) => [name, stores[i]])),
  };
}

// Checks a whole backup before anything is stored. Throws if it isn't usable.
export function readBackup(text) {
  const data = JSON.parse(text);
  if (data?.app !== 'symptom-tracker' || !(data.format >= 1 && data.format <= FORMAT)) throw new Error('Not a backup');
  const isText = (value) => typeof value === 'string' && value !== '';
  const isTextOrNull = (value) => value === null || isText(value);
  const isRecord = (record) => record && isText(record.id) && isText(record.name) && isText(record.createdAt) && isText(record.updatedAt);
  const checks = {
    entries: (record) => /^\d{4}-\d\d-\d\d$/.test(record.date) && /^\d\d:\d\d$/.test(record.time)
      && isTextOrNull(record.category) && findRating(record.rating)
      // Backups made before active symptoms existed don't have these.
      && [undefined, true, false].includes(record.active)
      && (record.endDate === undefined ? record.endTime === undefined
        : /^\d{4}-\d\d-\d\d$/.test(record.endDate) && /^\d\d:\d\d$/.test(record.endTime))
      // Nor these, from before rating changes were kept.
      && (record.ratings === undefined || (Array.isArray(record.ratings) && record.ratings.length > 0
        && record.ratings.every((item) => item && findRating(item.rating)
          && /^\d{4}-\d\d-\d\d$/.test(item.date) && /^\d\d:\d\d$/.test(item.time)))),
    categories: () => true,
    symptoms: (record) => isTextOrNull(record.categoryId),
  };
  for (const name of STORES) {
    if (!Array.isArray(data[name]) || !data[name].every((record) => isRecord(record) && checks[name](record))) {
      throw new Error(`Damaged backup: ${name}`);
    }
  }
  return data;
}

// One row per entry, for reading in a spreadsheet. It can't be imported again.
export function makeSpreadsheet(entries) {
  const cell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const rows = [...entries]
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .map((entry) => {
      const { group, can, distraction } = findRating(entry.rating);
      return [entry.date, entry.time, entry.active ? 'Active' : entry.endDate, entry.endTime, entry.category, entry.name, entry.rating, group, can, distraction, ratingChanges(entry)];
    });
  // The mark at the start makes Excel read accents correctly.
  return `\uFEFF${[['Date', 'Time', 'End Date', 'End Time', 'Category', 'Symptom', 'Rating (1-10)', 'Level', 'What I Could Do', 'How Distracting', 'Rating Changes'], ...rows].map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}

// Opens the share sheet, where the file can be saved or sent.
async function shareFile(text, kind, extension, type) {
  const day = new Date();
  const stamp = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
  const file = new File([text], `symptom-tracker-${kind}-${stamp}.${extension}`, { type });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] });
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

function onTap(id, action) {
  document.getElementById(id).addEventListener('click', async () => {
    try {
      await action();
    } catch (error) {
      if (error.name === 'AbortError') return; // the share sheet was closed
      console.error(error);
      alert('The file couldn’t be made. Please try again.');
    }
  });
}

onTap('backup-save', async () => {
  await shareFile(JSON.stringify(await makeBackup(), null, 2), 'backup', 'json', 'application/json');
});

onTap('export-save', async () => {
  const entries = await getAll('entries');
  if (entries.length === 0) toast('Nothing to export yet');
  else await shareFile(makeSpreadsheet(entries), 'export', 'csv', 'text/csv');
});

document.getElementById('import-file').addEventListener('change', async (event) => {
  const input = event.target;
  const [file] = input.files;
  if (!file) return;
  try {
    const { entries, other } = await merge(readBackup(await file.text()));
    if (entries) toast(`Imported ${entries} ${entries === 1 ? 'entry' : 'entries'}`);
    else toast(other ? 'Import finished' : 'Everything was already here');
    await showData();
  } catch (error) {
    console.error(error);
    alert('That file couldn’t be imported. Nothing on your phone was changed.');
  } finally {
    input.value = '';
  }
});
