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

// Every rating an entry has had, in order of time. The first is from when the symptom
// started, and Update adds the rest. One that was never updated may have no list.
export const ratingsOf = ({ ratings, rating, date, time, utcOffset }) => ratings ?? [{ rating, date, time, utcOffset }];
