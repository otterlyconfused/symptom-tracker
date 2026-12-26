import { getAll, remove, save } from './db.js';
import { el, toast } from './dom.js';
import { notice } from './notice.js';
import { dateValue, longDate, minuteOf, offsetAt, timeName, timeValue } from './when.js';

// The journal has two pages. New Note is a space to write in. Once saved, the note shows under it
// with what the app noticed, until the page is left. Past Entries lists every note, newest first,
// and tapping one opens it to be read, changed or deleted.

const form = document.getElementById('note-form');
const { text } = form.elements;
const saveButton = form.querySelector('button');
const page = document.getElementById('editor');
const LINK = 'min-h-12 text-lg underline decoration-1 underline-offset-4 active:opacity-50 disabled:opacity-35';

// What is being written is kept on the phone until it is saved, in case iOS closes the app.
const DRAFT = 'journal-draft';
text.value = localStorage.getItem(DRAFT) ?? '';

function keepDraft() {
  saveButton.hidden = !text.value.trim();
  try {
    if (text.value) localStorage.setItem(DRAFT, text.value);
    else localStorage.removeItem(DRAFT);
  } catch (error) {
    console.error(error); // it is still on the page
  }
}
text.addEventListener('input', keepDraft);
keepDraft();

// The note that was just saved.
let postedId;
addEventListener('hashchange', () => { postedId = undefined; });

export async function showNewNote() {
  const [notes, symptoms] = await Promise.all([getAll('notes'), getAll('symptoms')]);
  const note = notes.find(({ id }) => id === postedId);
  document.getElementById('posted').replaceChildren(...(note ? [postedRow(note, symptoms)] : []));
}

export async function showPastEntries() {
  const [notes, symptoms] = await Promise.all([getAll('notes'), getAll('symptoms')]);
  notes.sort((a, b) => minuteOf(b) - minuteOf(a) || b.createdAt.localeCompare(a.createdAt));
  document.getElementById('notes').replaceChildren(...(notes.length ? notes.map((note) => pastRow(note, symptoms))
    : [el('li', { class: 'py-4 text-lg text-muted' }, 'Nothing written yet.')]));
}

// Closing the keyboard lets iOS put in a correction it was still offering for the last word.
async function finishTyping(field) {
  field.blur();
  await new Promise((resolve) => setTimeout(resolve, 60));
  return field.value.trim();
}

const postedOn = ({ date, time }) => `Posted ${longDate(date)} ${timeName(time)}`;

const noteButton = (note, symptoms, onSaved, textClass) => el('button', {
  type: 'button', class: 'block w-full py-1 text-left active:opacity-60', on: { click: () => openNote(note, symptoms, onSaved) },
},
el('span', { class: 'block text-base text-muted' }, postedOn(note)),
el('span', { class: textClass }, note.text));

const pastRow = (note, symptoms) => el('li', { class: 'border-b border-line py-3 last:border-0' },
  noteButton(note, symptoms, showPastEntries, 'mt-1 line-clamp-2 text-lg leading-relaxed wrap-anywhere'));

const postedRow = (note, symptoms) => el('li', { class: 'py-3' },
  noteButton(note, symptoms, showNewNote, 'mt-1 block text-lg leading-relaxed whitespace-pre-wrap wrap-anywhere'),
  noticedLine(notice(note, symptoms), ({ key, name }) => leaveOut(note, key, name)));

// What was noticed in a note. Tapping one leaves it out.
function noticedLine(noticed, onTap) {
  if (noticed.length === 0) return null;
  return el('p', { class: 'flex flex-wrap items-center gap-x-4 text-base text-muted' },
    'Noticed:',
    ...noticed.map((item) => el('button', {
      type: 'button',
      class: 'min-h-11 min-w-11 text-left capitalize underline decoration-1 underline-offset-4 wrap-anywhere active:opacity-50',
      'aria-label': `Leave out ${item.name}`,
      on: { click: () => onTap(item) },
    }, item.name)));
}

async function leaveOut(note, key, name) {
  if (!confirm(`Leave ${name} out of this note? Your words stay the same.`)) return;
  try {
    await save('notes', { ...note, ignored: [...note.ignored, key] });
    await showNewNote();
  } catch (error) {
    failed(error);
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!text.value.trim() || saveButton.disabled) return;
  saveButton.disabled = true;
  const written = await finishTyping(text);
  const now = new Date();
  const date = dateValue(now);
  const time = timeValue(now);
  try {
    const saved = await save('notes', { text: written, date, time, utcOffset: offsetAt(date, time), ignored: [] });
    if (location.hash === '#new-note') postedId = saved.id;
    text.value = '';
    keepDraft();
    await showNewNote();
  } catch (error) {
    failed(error);
  } finally {
    saveButton.disabled = false;
  }
});

// Nothing is stored until Save, including what is left out.
function openNote(note, symptoms, onSaved) {
  let { ignored } = note;
  const field = el('textarea', {
    'aria-label': 'Note', autocorrect: 'on', autocapitalize: 'sentences', spellcheck: 'true', class: 'mt-3 block min-h-44 w-full flex-1 resize-none bg-transparent text-lg leading-relaxed outline-none',
  });
  field.value = note.text;
  const saveChanges = el('button', { type: 'submit', class: LINK }, 'Save');
  const noticed = el('div', { class: 'mt-2' });
  const showNoticed = () => {
    const line = noticedLine(notice({ text: field.value, ignored }, symptoms), ({ key }) => {
      ignored = [...ignored, key];
      showNoticed();
    });
    noticed.replaceChildren(...(line ? [line] : []));
  };
  field.addEventListener('input', () => {
    saveChanges.disabled = !field.value.trim();
    showNoticed();
  });
  showNoticed();

  const finish = async (work, message) => {
    saveChanges.disabled = true;
    try {
      await work();
      page.close();
      toast(message);
      await onSaved();
    } catch (error) {
      failed(error);
      saveChanges.disabled = false;
    }
  };
  const submit = (event) => {
    event.preventDefault();
    if (!saveChanges.disabled) finish(async () => save('notes', { ...note, ignored, text: await finishTyping(field) || note.text }), 'Changes saved');
  };
  const erase = () => {
    if (confirm('Delete this note?')) finish(() => remove('notes', note.id), 'Note deleted');
  };

  page.replaceChildren(el('form', { class: 'flex min-h-full flex-col p-safe', on: { submit } },
    el('h1', { class: 'text-base text-muted', tabindex: '-1', autofocus: true }, postedOn(note)),
    field,
    noticed,
    el('div', { class: 'flex gap-6 pt-3' },
      saveChanges,
      el('button', { type: 'button', class: `${LINK} text-danger`, on: { click: erase } }, 'Delete'),
      el('button', { type: 'button', class: `${LINK} ml-auto`, on: { click: () => page.close() } }, 'Cancel'))));
  page.showModal();
  page.scrollTop = 0;
}

function failed(error) {
  console.error(error);
  alert('That couldn’t be saved. Please try again.');
}
