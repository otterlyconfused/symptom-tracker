// The two ways an entry is rated, each from least (1) to most (5). Entries store
// the level. The wording can change, but what a level means can't.
const scale = (...choices) => choices.map(([name, meaning], i) => ({ level: i + 1, name, meaning }));

// Every symptom: how difficult was it to do normal activities?
export const DIFFICULTY = scale(
  ['Not Difficult', 'I did everything as usual'],
  ['A Little Difficult', 'I did everything, with some extra effort'],
  ['Somewhat Difficult', 'Some things took longer or needed breaks'],
  ['Very Difficult', 'I only did what I had to'],
  ['Not Possible', 'I couldn’t do my normal activities'],
);

// Pain only: what did it take to be distracted from it?
export const DISTRACTION = scale(
  ['Very Little', 'I mostly forgot it was there'],
  ['Everyday Things', 'Chores, work or talking took my mind off it'],
  ['Something Absorbing', 'It took a good show, a book or company'],
  ['A Lot Of Effort', 'I had to work at it, and it didn’t last'],
  ['Nothing Worked', 'I couldn’t think about anything else'],
);

export const ratingName = (choices, level) => choices.find((choice) => choice.level === level)?.name ?? '';

// A first guess from the name. After that, the app remembers the person's choice.
export const soundsLikePain = (name) => /pain|ache|cramp|sore|migraine/i.test(name);
