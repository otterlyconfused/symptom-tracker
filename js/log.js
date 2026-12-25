import { getAll, recentEntries, remove, save, updateSymptom } from './db.js';
import { el, toast } from './dom.js';
import { findRating, RATINGS, soundsLikePain } from './ratings.js';
import { closeOnSwipeDown } from './swipe.js';
import { dateValue, dayName, readDate, readTime, shortDate, timeName, timeValue } from './when.js';

const RECENT_COUNT = 10;

const openCategories = new Set(); // in the order they were opened
let categories = [];
let uncategorized = []; // symptoms without a category
let allSymptoms = [];

const oldestFirst = (a, b) => a.createdAt.localeCompare(b.createdAt);

export async function showLog() {
  const [allCategories, symptoms] = await Promise.all([getAll('categories'), getAll('symptoms')]);
  allSymptoms = symptoms.sort(oldestFirst);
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

const LINK = 'min-h-12 px-1.5 text-muted underline decoration-1 underline-offset-4 active:opacity-50';

// A symptom's name, which opens the sheet for logging it, and its options at the right. Rename and Edit open in place.
function symptomRow(symptom, category) {
  const link = (text, action) => el('button', {
    type: 'button', class: LINK, 'aria-label': `${text}: ${symptom.name}`, on: { click: action },
  }, text);
  const row = el('div', {},
    el('div', { class: 'flex items-center gap-2' },
      el('button', {
        type: 'button',
        class: 'min-h-12 min-w-0 flex-1 text-left text-lg leading-snug wrap-anywhere active:opacity-50',
        on: { click: () => openEntry({ symptom, category }) },
      }, symptom.name),
      el('div', { class: '-mr-1.5 flex shrink-0 text-sm' },
        link('Rename', () => togglePanel(row, 'rename', () => renamePanel(symptom, category))),
        link('Edit', () => togglePanel(row, 'edit', () => editPanel(symptom, category))),
        link('Delete', () => deleteSymptom(symptom)))));
  return row;
}

// Only one symptom's typing space is open at a time. Tapping its link again closes it.
let openPanel;
function togglePanel(row, kind, build) {
  const wasOpen = openPanel?.isConnected && openPanel.parentElement === row && openPanel.dataset.kind === kind;
  openPanel?.remove();
  openPanel = undefined;
  if (wasOpen) return;
  openPanel = build();
  openPanel.dataset.kind = kind;
  row.append(openPanel);
  openPanel.elements.name?.focus();
}

const PANEL = 'mt-1 mb-3 mr-4 rounded-2xl border border-line bg-panel focus-within:border-muted';
const saveLink = () => el('button', { type: 'submit', class: 'ml-auto min-h-12 shrink-0 px-4 text-lg active:opacity-50' }, 'Save +');

function renamePanel(symptom, category) {
  const input = el('input', {
    name: 'name', required: true, maxlength: 40, value: symptom.name, 'aria-label': 'Symptom name',
    autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'done',
    class: 'block h-14 w-full bg-transparent px-4 text-lg outline-none',
  });
  return el('form', {
    class: PANEL,
    on: {
      submit: (event) => {
        event.preventDefault();
        const name = input.value.trim();
        if (name) changeSymptom(symptom, { ...symptom, name }, category);
      },
    },
  }, input, el('div', { class: 'flex' }, saveLink()));
}

function editPanel(symptom, category) {
  const current = category?.id ?? '';
  const picker = el('select', { class: 'h-12 min-w-0 flex-1 appearance-none truncate bg-transparent text-base underline underline-offset-4' },
    ...[{ id: '', name: 'No category' }, ...categories].map(({ id, name }) => el('option', { value: id, selected: id === current }, name)));
  return el('form', {
    class: `${PANEL} pt-1`,
    on: {
      submit: (event) => {
        event.preventDefault();
        const next = categories.find(({ id }) => id === picker.value);
        changeSymptom(symptom, { ...symptom, categoryId: next?.id ?? null }, next);
      },
    },
  },
  el('label', { class: 'flex min-h-12 items-center gap-4 px-4 text-base' }, el('span', { class: 'shrink-0 text-muted' }, 'Change Category'), picker),
  el('div', { class: 'flex' }, saveLink()));
}

async function changeSymptom(before, after, category) {
  const group = category ? categories.find(({ id }) => id === category.id).symptoms : uncategorized;
  const twin = group.find((item) => item.id !== before.id && sameName(after.name)(item));
  if (twin) {
    alert(`${twin.name} is already in that list.`);
    return;
  }
  try {
    // Renaming must not change whether the symptom counts as pain.
    const pain = after.pain ?? soundsLikePain(before.name);
    await updateSymptom({ ...after, pain }, { name: after.name, category: category?.name ?? null });
    if (category) openCategories.add(category.id);
    toast('Changes saved');
    await showLog();
  } catch (error) {
    failed(error);
  }
}

async function deleteSymptom(symptom) {
  if (!confirm(`Delete ${symptom.name} from your list? Anything you already logged stays.`)) return;
  try {
    await remove('symptoms', symptom.id);
    toast(`${symptom.name} deleted`);
    await showLog();
  } catch (error) {
    failed(error);
  }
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
    const { group, can, distraction } = findRating(entry.rating);
    const details = [
      `${dayName(entry.date)} · ${timeName(entry.time)}`,
      can,
      entry.pain ? distraction : '',
      entry.related?.length ? `With ${entry.related.map(({ name }) => name).join(', ')}` : '',
    ].filter(Boolean);
    return el('li', { class: 'border-b border-line' }, el('button', {
      type: 'button',
      class: 'block min-h-16 w-full py-2 text-left active:opacity-60',
      on: { click: () => openEntry({ entry }) },
    },
    el('span', { class: 'flex justify-between gap-4 text-lg' },
      el('span', { class: 'truncate' }, entry.name),
      el('span', { class: 'shrink-0' }, `${entry.rating} · ${group}`)),
    ...details.map((detail) => el('span', { class: 'block truncate text-sm text-muted' }, detail))));
  }));
}

// The sheet for adding or changing one entry

const sheet = document.getElementById('entry-sheet');
const form = document.getElementById('entry-form');
let editing;

const ratingList = document.getElementById('rating-list');
for (const group of new Set(RATINGS.map((item) => item.group))) {
  ratingList.append(
    el('p', { class: 'mt-4 text-base text-muted group-data-folded/list:hidden' }, group),
    ...RATINGS.filter((item) => item.group === group).map(({ rating, can, distraction }) => el('label', {
      class: 'group flex min-h-12 items-center gap-3 border-b border-line py-2 has-focus-visible:outline-2 group-data-folded/list:not-has-checked:hidden',
    },
    el('span', { class: 'w-8 shrink-0 text-2xl' }, String(rating)),
    el('span', { class: 'min-w-0 flex-1' },
      el('span', { class: 'block text-base leading-snug underline-offset-4 group-has-checked:underline group-has-checked:decoration-1 group-data-folded/list:no-underline' }, can),
      el('span', { class: 'hidden text-sm text-muted group-has-checked:text-ink group-data-pain/list:block' }, distraction)),
    el('input', { type: 'radio', name: 'rating', value: rating, class: 'peer sr-only' }),
    el('span', { class: 'invisible text-xl peer-checked:visible group-data-folded/list:hidden', 'aria-hidden': 'true' }, '✓'),
    el('span', { class: 'hidden shrink-0 text-base text-muted underline decoration-1 underline-offset-4 group-data-folded/list:block' }, 'Change'))),
  );
}

// For pain, each number also says what it takes to be distracted from it.
// Whether a symptom is pain is guessed from its name, unless it was set before.
const isPain = () => 'pain' in ratingList.dataset;
const setPain = (pain) => ratingList.toggleAttribute('data-pain', pain);

// Picking a number folds the other ratings away, and Correlate With takes their place: the other
// symptoms, where any number can be checked. The list stays closed until its name is tapped. The
// checked ones are saved with the entry. Tapping the picked rating brings the full list back.
const related = document.getElementById('related');
const relatedList = document.getElementById('related-list');
const relatedToggle = document.getElementById('related-toggle');

function fillRelated(ownId, linked) {
  const others = allSymptoms.filter(({ id }) => id !== ownId).map(({ id, name }) => ({ symptomId: id, name }));
  // A linked symptom that was later deleted from the list still shows, so its link isn't lost.
  const deleted = linked.filter((item) => !others.some(({ symptomId }) => symptomId === item.symptomId));
  const choices = [...others, ...deleted];
  relatedList.replaceChildren(...choices.map(({ symptomId, name }) => el('label', {
    class: 'flex min-h-12 items-center gap-4 border-b border-line text-lg last:border-0',
  },
  el('input', {
    type: 'checkbox', value: symptomId, 'data-name': name, class: 'size-5 shrink-0 accent-muted',
    checked: linked.some((item) => item.symptomId === symptomId),
  }),
  el('span', { class: 'min-w-0 wrap-anywhere' }, name))));
  showRelated(false);
  countRelated();
}

const checkedRelated = () => [...relatedList.querySelectorAll('input:checked')].map((box) => ({ symptomId: box.value, name: box.dataset.name }));

function showRelated(isOpen) {
  relatedList.hidden = !isOpen;
  relatedToggle.setAttribute('aria-expanded', String(isOpen));
}

function countRelated() {
  const count = checkedRelated().length;
  relatedToggle.textContent = count ? `Correlate With (${count})` : 'Correlate With';
}

relatedToggle.addEventListener('click', () => showRelated(relatedList.hidden));
relatedList.addEventListener('change', countRelated);

const isFolded = () => 'folded' in ratingList.dataset;
function setFolded(folded) {
  ratingList.toggleAttribute('data-folded', folded);
  related.hidden = !folded || relatedList.childElementCount === 0;
  sheet.scrollTop = 0;
}
ratingList.addEventListener('click', (event) => {
  // Tapping a row also clicks the choice inside it. Only that second click counts.
  if (event.target.matches('input')) setFolded(!isFolded());
});

function openEntry({ symptom, category, entry }) {
  const now = new Date();
  editing = { symptom, category, entry, openedAt: now };
  form.reset();
  setWhen(form.elements.date, entry?.date ?? dateValue(now));
  setWhen(form.elements.time, entry?.time ?? timeValue(now));
  if (entry) form.elements.rating.value = String(entry.rating);
  document.getElementById('entry-category').textContent = (entry ? entry.category : category?.name) ?? '';
  document.getElementById('entry-name').textContent = entry?.name ?? symptom.name;
  document.getElementById('entry-delete').hidden = !entry;
  fillRelated(entry?.symptomId ?? symptom.id, entry?.related ?? []);
  updateSaveButton();
  setPain(entry ? entry.pain : symptom.pain ?? soundsLikePain(symptom.name));
  sheet.showModal();
  setFolded(Boolean(entry));
}

// The date and time are typed over. What was understood is kept in data-value. Clearing one
// puts back what was there, and one that can't be read turns red until it is fixed.
function setWhen(field, value) {
  field.dataset.value = value;
  field.value = field.name === 'date' ? shortDate(value) : timeName(value);
  field.removeAttribute('aria-invalid');
}

function readWhen(field) {
  const before = field.dataset.value;
  const shown = field.name === 'date' ? shortDate(before) : timeName(before);
  const isSame = field.value === shown || !field.value.trim();
  const value = isSame ? before : field.name === 'date' ? readDate(field.value) : readTime(field.value, before);
  if (value) setWhen(field, value);
  else field.setAttribute('aria-invalid', 'true');
  return value;
}

for (const field of [form.elements.date, form.elements.time]) {
  field.addEventListener('focus', () => field.select());
  field.addEventListener('blur', () => readWhen(field));
  field.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault(); // Done closes the keyboard, and doesn't save yet
    field.blur();
  });
}

function updateSaveButton() {
  document.getElementById('entry-save').disabled = !form.elements.rating.value;
}

form.addEventListener('change', updateSaveButton);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = document.getElementById('entry-save');
  if (button.disabled) return;
  const { rating } = form.elements;
  let date = readWhen(form.elements.date);
  let time = readWhen(form.elements.time);
  if (!date || !time) {
    form.elements[date ? 'time' : 'date'].focus();
    return;
  }
  button.disabled = true;
  const { symptom, category, entry, openedAt } = editing;
  // A new entry gets the moment it is saved, unless another day or time was typed.
  if (!entry && date === dateValue(openedAt) && time === timeValue(openedAt)) {
    const now = new Date();
    date = dateValue(now);
    time = timeValue(now);
  }
  try {
    await save('entries', {
      ...(entry ?? { type: 'symptom', symptomId: symptom.id, name: symptom.name, category: category?.name ?? null }),
      rating: Number(rating.value),
      pain: isPain(),
      related: checkedRelated(),
      date,
      time,
      utcOffset: entry && entry.date === date && entry.time === time
        ? entry.utcOffset
        : -new Date(`${date}T${time}`).getTimezoneOffset(),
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
closeOnSwipeDown(sheet);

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

// Tapping anywhere outside an open box closes it. A link that opens or closes a box has
// already done so by then, so this only closes one that was open before the tap and still is.
// The listeners are on <main> because iOS ignores taps on plain areas of the whole page.
const page = document.querySelector('main');
let openBefore = {};
page.addEventListener('click', () => { openBefore = { panel: openPanel, opener: nameOpener }; }, true);
page.addEventListener('click', ({ target }) => {
  if (openPanel && openPanel === openBefore.panel && !openPanel.contains(target)) {
    openPanel.remove();
    openPanel = undefined;
  }
  if (nameOpener && nameOpener === openBefore.opener && !nameForm.contains(target)) closeName();
});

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
