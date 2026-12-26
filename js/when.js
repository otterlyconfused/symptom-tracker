// Dates and times: how they are stored, shown, and read back when typed.
// Stored as 'YYYY-MM-DD' and 'HH:MM', on the local clock.

const pad = (number) => String(number).padStart(2, '0');
export const dateValue = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const timeValue = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

export function dayName(value) {
  return new Date(`${value}T12:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

export function longDate(value) {
  return new Date(`${value}T12:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function shortDate(value) {
  return new Date(`${value}T12:00`).toLocaleDateString(undefined, { month: 'numeric', day: 'numeric', year: 'numeric' });
}

export function monthDay(value) {
  return new Date(`${value}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function timeName(value) {
  return new Date(`2000-01-01T${value}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

// Reads a date typed in the phone's own order, such as 12/24/2026, 12/24/26 or 12/24.
// Without a year, it is the most recent one. Returns null if it isn't a real date.
export function readDate(text) {
  const numbers = text.trim().split(/[^\d]+/).filter(Boolean).map(Number);
  const order = new Intl.DateTimeFormat(undefined, { month: 'numeric', day: 'numeric', year: 'numeric' })
    .formatToParts().map(({ type }) => type).filter((type) => ['day', 'month', 'year'].includes(type));
  const parts = numbers.length === 2 ? order.filter((type) => type !== 'year') : order;
  if (/[^\d\s/.,-]/.test(text) || numbers.length !== parts.length) return null;
  const { day, month, year } = Object.fromEntries(parts.map((type, i) => [type, numbers[i]]));
  const make = (fullYear) => {
    const date = new Date(fullYear, month - 1, day, 12);
    const isReal = fullYear >= 1900 && fullYear <= 9999 && date.getMonth() === month - 1 && date.getDate() === day;
    return isReal ? dateValue(date) : null;
  };
  if (year !== undefined) return make(year < 100 ? 2000 + year : year);
  const thisYear = new Date().getFullYear();
  const guess = make(thisYear);
  return guess && guess <= dateValue(new Date()) ? guess : make(thisYear - 1);
}

// Reads a time such as 10:19 PM, 1019pm, 9 am or 22:19. Without AM or PM, it keeps
// the half of the day it had before. Returns null if it isn't a real time.
export function readTime(text, before) {
  const match = text.trim().match(/^(\d{1,2})(?:\s*[:.]?\s*(\d{2}))?\s*(?:([ap])\.?(?:m\.?)?)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  const half = match[3]?.toLowerCase();
  if (hour > 23 || minute > 59 || (half && (hour < 1 || hour > 12))) return null;
  const uses12Hours = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12;
  if (half || (uses12Hours && hour >= 1 && hour <= 12)) {
    const isAfternoon = half ? half === 'p' : Number(before.slice(0, 2)) >= 12;
    hour = (hour % 12) + (isAfternoon ? 12 : 0);
  }
  return `${pad(hour)}:${pad(minute)}`;
}

// Whether a symptom is still happening. Entries from before this was recorded don't say, and count as over.
export const isActive = (entry) => entry.active === true;

// Minutes between the local clock and worldwide time, at a local date and time.
export const offsetAt = (date, time) => -new Date(`${date}T${time}`).getTimezoneOffset();

// Minutes on one worldwide clock, so midnight, travel and clock changes don't matter.
export const minuteOf = ({ date, time, utcOffset }) => Date.parse(`${date}T${time}Z`) / 60000 - (utcOffset ?? 0);

// The date and time are typed over. What was understood is kept in data-value. Clearing one
// puts back what was there, and one that can't be read turns red until it is fixed.
export function setWhen(field, value) {
  field.dataset.value = value;
  field.value = field.name === 'date' ? shortDate(value) : timeName(value);
  field.removeAttribute('aria-invalid');
}

export function readWhen(field) {
  const before = field.dataset.value;
  const shown = field.name === 'date' ? shortDate(before) : timeName(before);
  const isSame = field.value === shown || !field.value.trim();
  const value = isSame ? before : field.name === 'date' ? readDate(field.value) : readTime(field.value, before);
  if (value) setWhen(field, value);
  else field.setAttribute('aria-invalid', 'true');
  return value;
}

export function typeOver(field) {
  field.addEventListener('focus', () => field.select());
  field.addEventListener('blur', () => readWhen(field));
  field.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault(); // Done closes the keyboard, and doesn't save yet
    field.blur();
  });
}

// The day and time of a minute, on the same clock as "like". An entry made in another time zone
// keeps that zone's clock. Otherwise it is this phone's, including any clock change since.
export function placeAt(minute, like) {
  const isHere = offsetAt(like.date, like.time) === like.utcOffset;
  const utcOffset = isHere ? -new Date(minute * 60000).getTimezoneOffset() : like.utcOffset ?? 0;
  const [date, time] = new Date((minute + utcOffset) * 60000).toISOString().split('T');
  return { date, time: time.slice(0, 5), utcOffset };
}

// The other way around: a typed day and time, on the same clock as "like".
export const onClockOf = ({ date, time }, like) => ({
  date, time, utcOffset: offsetAt(like.date, like.time) === like.utcOffset ? offsetAt(date, time) : like.utcOffset ?? 0,
});
