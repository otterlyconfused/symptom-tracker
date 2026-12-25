import { getAll, recentEntries, remove, save } from './db.js';
import { el, toast } from './dom.js';
import { DIFFICULTY, DISTRACTION, ratingName, soundsLikePain } from './ratings.js';

const RECENT_COUNT = 10;

const openCategories = new Set(); // in the order they were opened
let categories = [];
let uncategorized = []; // symptoms without a category

const oldestFirst = (a, b) => a.createdAt.localeCompare(b.createdAt);

export async function showLog() {
  const [allCategories, symptoms] = await Promise.all([getAll('categories'), getAll('symptoms')]);
  symptoms.sort(oldestFirst);
  categories = allCategories.sort(oldestFirst).map((category) => ({
    ...category,
    symptoms: symptoms.filter((symptom) => symptom.categoryId === category.id),
  }));
  uncategorized = symptoms.filter((symptom) => !categories.some(({ id }) => id === symptom.categoryId));
  document.getElementById('categories').replaceChildren(...categories.map(categoryRow));
  document.getElementById('category-section').hidden = categories.length === 0;
  // Every symptom is listed here, including those that are also in a category.
  document.getElementById('symptoms').replaceChildren(...symptoms.map((symptom) => (
    symptomRow(symptom, categories.find(({ id }) => id === symptom.categoryId)))));
  document.getElementById('symptom-section').hidden = symptoms.length === 0;
  document.getElementById('nothing-yet').hidden = symptoms.length > 0;
  await showRecent();
}

// The Categories and Symptoms buttons open and close the lists under them.
function setSection(button, isOpen) {
  button.setAttribute('aria-expanded', String(isOpen));
  document.getElementById(button.getAttribute('aria-controls')).hidden = !isOpen;
}
for (const button of document.querySelectorAll('[data-toggle]')) {
  button.addEventListener('click', () => setSection(button, button.getAttribute('aria-expanded') !== 'true'));
}
const openSection = (listId) => setSection(document.querySelector(`[data-toggle][aria-controls="${listId}"]`), true);

function symptomRow(symptom, category) {
  return el('button', { type: 'button', class: 'block min-h-12 w-full text-left text-lg wrap-anywhere active:opacity-50', on: { click: () => openEntry({ symptom, category }) } }, symptom.name);
}

// The arrow is two sides of a turned square. It points down, and up when open.
function categoryRow(category) {
  const isOpen = openCategories.has(category.id);
  const list = el('div', { id: `symptoms-${category.id}`, class: 'pb-3 pl-4', hidden: !isOpen },
    ...category.symptoms.map((symptom) => symptomRow(symptom, category)),
    ...(category.symptoms.length ? [] : [
      el('p', { class: 'flex min-h-12 items-center text-base text-muted' }, 'No symptoms yet'),
      el('button', { type: 'button', class: 'min-h-12 text-base text-muted underline underline-offset-4', on: { click: () => removeCategory(category) } }, 'Remove category'),
    ]),
  );
  const button = el('button', {
    type: 'button',
    class: 'group flex min-h-16 w-full items-center justify-between text-left text-xl capitalize',
    'aria-expanded': String(isOpen),
    'aria-controls': list.id,
    on: {
      click: () => {
        list.hidden = !list.hidden;
        button.setAttribute('aria-expanded', String(!list.hidden));
        if (list.hidden) openCategories.delete(category.id);
        else openCategories.add(category.id);
      },
    },
  }, category.name, el('span', { class: 'mr-1 size-3 shrink-0 rotate-45 border-r-2 border-b-2 border-muted transition-transform group-aria-expanded:-rotate-135', 'aria-hidden': 'true' }));
  return el('li', { class: 'border-b border-line' }, button, list);
}

// Recently logged

async function showRecent() {
  const entries = await recentEntries(RECENT_COUNT);
  document.getElementById('recent').hidden = entries.length === 0;
  document.getElementById('recent-list').replaceChildren(...entries.map((entry) => {
    const details = [
      `${dayName(entry.date)} · ${timeName(entry.time)}`,
      `Normal activities: ${ratingName(DIFFICULTY, entry.difficulty)}`,
      entry.distraction ? `Distraction from pain: ${ratingName(DISTRACTION, entry.distraction)}` : '',
      entry.note,
    ].filter(Boolean);
    return el('li', { class: 'border-b border-line' }, el('button', {
      type: 'button',
      class: 'block min-h-16 w-full py-2 text-left active:opacity-60',
      on: { click: () => openEntry({ entry }) },
    },
    el('span', { class: 'block truncate text-lg' }, entry.name),
    ...details.map((detail) => el('span', { class: 'block truncate text-sm text-muted' }, detail))));
  }));
}

const pad = (number) => String(number).padStart(2, '0');
const dateValue = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const timeValue = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

function dayName(value) {
  return new Date(`${value}T12:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function timeName(value) {
  return new Date(`2000-01-01T${value}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

// The sheet for adding or changing one entry

const sheet = document.getElementById('entry-sheet');
const form = document.getElementById('entry-form');
let editing;

function ratingRows(field, choices) {
  return choices.map(({ level, name, meaning }) => el('label', {
    class: 'group flex min-h-14 items-center justify-between gap-4 border-b border-line py-1.5 last:border-0 has-focus-visible:outline-2',
  },
  el('span', {},
    el('span', { class: 'block text-lg leading-snug underline-offset-4 group-has-checked:underline group-has-checked:decoration-1' }, name),
    el('span', { class: 'block text-sm text-muted group-has-checked:text-ink' }, meaning)),
  el('input', { type: 'radio', name: field, value: level, class: 'peer sr-only' }),
  el('span', { class: 'invisible text-xl peer-checked:visible', 'aria-hidden': 'true' }, '✓')));
}
document.getElementById('difficulty-list').append(...ratingRows('difficulty', DIFFICULTY));
document.getElementById('distraction-list').append(...ratingRows('distraction', DISTRACTION));

// Pain gets the second rating. The choice is remembered for the symptom.
const painSection = document.getElementById('distraction');
const painToggle = document.getElementById('pain-toggle');
function setPain(isPain) {
  painSection.hidden = !isPain;
  painToggle.textContent = isPain ? 'This isn’t pain' : 'This is pain';
  updateSaveButton();
}
painToggle.addEventListener('click', () => setPain(painSection.hidden));

function openEntry({ symptom, category, entry }) {
  const now = new Date();
  editing = { symptom, category, entry, openedAt: now };
  form.reset();
  form.elements.date.value = entry?.date ?? dateValue(now);
  form.elements.time.value = entry?.time ?? timeValue(now);
  form.elements.note.value = entry?.note ?? '';
  if (entry) form.elements.difficulty.value = String(entry.difficulty);
  if (entry?.distraction) form.elements.distraction.value = String(entry.distraction);
  document.getElementById('entry-category').textContent = (entry ? entry.category : category?.name) ?? '';
  document.getElementById('entry-name').textContent = entry?.name ?? symptom.name;
  document.getElementById('entry-delete').hidden = !entry;
  document.getElementById('symptom-remove').hidden = !symptom;
  setPain(entry ? Boolean(entry.distraction) : symptom.pain ?? soundsLikePain(symptom.name));
  sheet.showModal();
  sheet.scrollTop = 0;
}

function updateSaveButton() {
  document.getElementById('entry-save').disabled = !form.elements.difficulty.value
    || (!painSection.hidden && !form.elements.distraction.value);
}

form.addEventListener('change', updateSaveButton);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = document.getElementById('entry-save');
  if (button.disabled) return;
  button.disabled = true;
  const { symptom, category, entry, openedAt } = editing;
  const { date, time, difficulty, distraction, note } = form.elements;
  const isPain = !painSection.hidden;
  // A new entry gets the moment it is saved, unless another day or time was picked.
  if (!entry && date.value === dateValue(openedAt) && time.value === timeValue(openedAt)) {
    const now = new Date();
    date.value = dateValue(now);
    time.value = timeValue(now);
  }
  try {
    if (symptom && isPain !== (symptom.pain ?? soundsLikePain(symptom.name))) {
      await save('symptoms', { ...symptom, pain: isPain });
    }
    await save('entries', {
      ...(entry ?? { type: 'symptom', symptomId: symptom.id, name: symptom.name, category: category?.name ?? null }),
      difficulty: Number(difficulty.value),
      distraction: isPain ? Number(distraction.value) : null,
      note: note.value.trim(),
      date: date.value,
      time: time.value,
      utcOffset: entry && entry.date === date.value && entry.time === time.value
        ? entry.utcOffset
        : -new Date(`${date.value}T${time.value}`).getTimezoneOffset(),
    });
    sheet.close();
    toast(entry ? 'Changes saved' : `${symptom.name} saved`);
    await showLog();
  } catch (error) {
    failed(error);
    updateSaveButton();
  }
});

document.getElementById('entry-cancel').addEventListener('click', () => sheet.close());

document.getElementById('entry-delete').addEventListener('click', async () => {
  if (!confirm(`Delete this ${editing.entry.name} entry?`)) return;
  try {
    await remove('entries', editing.entry.id);
    sheet.close();
    toast('Entry deleted');
    await showRecent();
  } catch (error) {
    failed(error);
  }
});

document.getElementById('symptom-remove').addEventListener('click', async () => {
  const { symptom } = editing;
  if (!confirm(`Remove ${symptom.name} from your list? Entries you already logged stay.`)) return;
  try {
    await remove('symptoms', symptom.id);
    sheet.close();
    await showLog();
  } catch (error) {
    failed(error);
  }
});

// Adding symptoms and categories

const nameForm = document.getElementById('name-form');
let onName;
let nameOpener;

function closeName() {
  nameForm.hidden = true;
  nameOpener?.setAttribute('aria-expanded', 'false');
  nameOpener = undefined;
  onName = undefined;
}
addEventListener('hashchange', closeName);

// Opens the typing space under the links, or closes it if this link opened it.
// For a symptom, it also offers the categories, if there are any.
function askName(opener, { placeholder, pickFrom = [], picked, action }) {
  const wasOpen = nameOpener === opener;
  closeName();
  if (wasOpen) return;
  nameForm.reset();
  const { name: input, category: picker } = nameForm.elements;
  input.placeholder = placeholder;
  input.setAttribute('aria-label', placeholder);
  picker.replaceChildren(
    el('option', { value: '' }, 'No category'),
    ...pickFrom.map(({ id, name }) => el('option', { value: id, selected: id === picked }, name)),
  );
  picker.hidden = pickFrom.length === 0;
  onName = action;
  nameOpener = opener;
  opener.setAttribute('aria-expanded', 'true');
  nameForm.hidden = false;
  input.focus();
}

nameForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const { name: input, category: picker } = nameForm.elements;
  const name = input.value.trim();
  if (!name || !onName) return;
  const action = onName;
  const opener = nameOpener;
  onName = undefined; // a second tap must not add it twice
  try {
    await action(name, picker.value || null);
    // Stay open, ready for the next one.
    if (nameOpener === opener && input.value.trim() === name) input.value = '';
  } catch (error) {
    failed(error);
  }
  if (nameOpener === opener) {
    onName = action;
    input.focus();
  }
});

// Tapping Save keeps the typing space focused, so the keyboard stays up.
nameForm.querySelector('button').addEventListener('mousedown', (event) => event.preventDefault());

const sameName = (name) => (item) => item.name.toLowerCase() === name.toLowerCase();

function showCategory(id) {
  openCategories.delete(id);
  openCategories.add(id);
  return showLog();
}

document.getElementById('add-category').addEventListener('click', (event) => askName(event.currentTarget, {
  placeholder: 'Category name',
  action: async (name) => {
    const existing = categories.find(sameName(name));
    const category = existing ?? await save('categories', { name });
    openSection('categories');
    await showCategory(category.id);
    toast(existing ? `${category.name} is already there` : `${category.name} added`);
  },
}));

document.getElementById('add-symptom').addEventListener('click', (event) => askName(event.currentTarget, {
  placeholder: 'Symptom name',
  pickFrom: categories,
  picked: [...openCategories].at(-1), // most likely the one being filled
  action: async (name, categoryId) => {
    const group = categoryId ? categories.find(({ id }) => id === categoryId).symptoms : uncategorized;
    const existing = group.find(sameName(name));
    if (!existing) await save('symptoms', { name, categoryId });
    openSection('symptoms');
    await (categoryId ? showCategory(categoryId) : showLog());
    toast(existing ? `${existing.name} is already there` : `${name} added`);
  },
}));

async function removeCategory(category) {
  if (!confirm(`Remove the ${category.name} category?`)) return;
  try {
    await remove('categories', category.id);
    openCategories.delete(category.id);
    await showLog();
  } catch (error) {
    failed(error);
  }
}

function failed(error) {
  console.error(error);
  alert('That couldn’t be saved. Please try again.');
}
