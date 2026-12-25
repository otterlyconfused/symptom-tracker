import { dateValue, minuteOf, monthDay, offsetAt, timeName, timeValue } from './when.js';

// One 1 to 10 rating that ties each number to daily function. Entries store the
// number. The wording can be polished, but what a number means can't change.
//
// The steps and the mild, moderate and severe groups are informed by published
// scales: the Defense and Veterans Pain Rating Scale (function and distraction),
// research on pain cut points (1-4, 5-6, 7-10), and the Bell disability scale
// (rest and activity in chronic illness). The wording is our own, so never call
// this by the name of a published scale.
//
// "can" is what the person could do. "distraction" is how hard it was to ignore.
// Both are shown for every symptom, so neither should mention pain.
const level = (rating, group, can, distraction) => ({ rating, group, can, distraction });

export const RATINGS = [
  level(1, 'Mild', 'I can do everything as usual', 'I barely notice it'),
  level(2, 'Mild', 'I can do everything, but I notice it', 'I forget about it when I focus on something else'),
  level(3, 'Mild', 'I can do everything with extra effort', 'It distracts me sometimes'),
  level(4, 'Mild', 'I can do my usual activities, but slower', 'It distracts me often, and it takes effort to ignore it'),
  level(5, 'Moderate', 'I have to stop or skip some activities', 'I can only ignore it by fixating on something else'),
  level(6, 'Moderate', 'I avoid most of my usual activities', 'It’s hard to ignore, whatever I do'),
  level(7, 'Severe', 'I can only do basics, like eating', 'It has most of my attention'),
  level(8, 'Severe', 'Even basics are hard, and I mostly rest', 'I can only be distracted for moments'),
  level(9, 'Severe', 'I need help or can’t get out of bed', 'Nothing distracts me from it'),
  level(10, 'Severe', 'I can’t do anything at all', 'I can’t think about anything else'),
];

export const findRating = (rating) => RATINGS.find((item) => item.rating === rating);

// Every rating an entry has had, oldest first, each with when it began. The first began when
// the symptom did. Entries from before changes were kept have only one.
export const ratingsOf = ({ ratings, rating, date, time, utcOffset }) => ratings ?? [{ rating, date, time, utcOffset }];

const CORRECTION = 5; // minutes in which a new rating fixes the last one instead of following it

// The ratings after a new one is picked now. Once a symptom has ended, it only fixes the last one.
export function withRating(entry, rating) {
  const ratings = ratingsOf(entry);
  const last = ratings.at(-1);
  if (rating === last.rating) return ratings;
  const now = new Date();
  const date = dateValue(now);
  const time = timeValue(now);
  const change = { rating, date, time, utcOffset: offsetAt(date, time) };
  // For a symptom's first rating, what counts is when it was logged, not when it started.
  const since = ratings.length > 1 ? minuteOf(last) : Math.max(minuteOf(last), Date.parse(entry.createdAt) / 60000);
  if (!entry.active || minuteOf(change) - since < CORRECTION) return [...ratings.slice(0, -1), { ...last, rating }];
  return [...ratings, change];
}

// Such as "3 at 9:40 AM → 7 at 1:15 PM". Empty if the rating never changed.
export function ratingChanges(entry) {
  const ratings = ratingsOf(entry);
  if (ratings.length < 2) return '';
  return ratings.map(({ rating, date, time }) => (
    `${rating} at ${date === entry.date ? '' : `${monthDay(date)}, `}${timeName(time)}`)).join(' → ');
}
