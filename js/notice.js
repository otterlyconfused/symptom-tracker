// Finds the person's symptoms, and a few everyday things, in what they wrote in the journal.
// It only looks for words, on the phone, so it can be wrong. What it found is always shown
// with the note, where it can be taken out.

// Kept short on purpose. The names are stored in a note's ignored list, so don't change them.
const EVERYDAY = [
  ['Poor Sleep', 'slept (?:very |so |really )?(?:badly|poorly|terribly)|(?:poor|bad|terrible|no|little|not much) sleep|(?:bad|rough|restless|sleepless) night|insomnia|trouble sleeping|(?:could|did)(?:n\'t| not) (?:really )?sleep|(?:barely|hardly) slept|up all night'],
  ['Good Sleep', 'slept (?:very |so |really )?(?:well|great|good)|(?:good|great) sleep|good night\'s sleep'],
  ['Nap', 'naps?|napped'],
  ['Skipped Meals', '(?:skipped|missed) (?:a |my )?(?:meals?|breakfast|lunch|dinner)|(?:did|had)(?:n\'t| not) (?:eat|eaten)|forgot to eat'],
  ['Coffee', 'coffees?|espressos?|lattes?|cappuccinos?'],
  ['Alcohol', 'alcohol|wine|beers?|cocktails?|whiske?y|vodka'],
  ['Chocolate', 'chocolates?'],
  ['Exercise', 'exercis(?:e|ed|ing)|work(?:ed)? ?outs?|gym|yoga|jog(?:ged|ging)?|swam|swimming|walked|(?:a|long|short) (?:walk|run|swim|hike|bike ride)'],
  ['Stress', 'stress(?:ed|ful)?'],
];

const NEGATORS = /(?:^|[^\p{L}'])(?:no|not|without|never|zero|avoided|\p{L}+n't)(?![\p{L}'])/u;
const CLAUSE = /[.,;:!?\n]|(?<!\p{L})(?:but|and|then|because|although|though|except|until|after|before)(?!\p{L})/u;

const plain = (text) => text.toLowerCase().replaceAll('’', '\'');
const wholeWords = (pattern) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${pattern})(?![\\p{L}\\p{N}])`, 'gu');
// A name as typed, with any spacing or hyphens between its words, and a plural.
const namePattern = (name) => `${plain(name).trim().split(/[\s-]+/).map((word) => word.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')).join('[\\s-]+')}(?:s|es)?`;

// "No headache", "didn't have a headache" and "headache-free" don't count.
function isDenied(text, start, end) {
  const clause = text.slice(0, start).split(CLAUSE).at(-1);
  return NEGATORS.test(clause.trim().split(/\s+/).slice(-4).join(' ')) || /^[\s-]free(?!\p{L})/u.test(text.slice(end));
}

// Returns [{ key, name, isSymptom }], without what the person took out.
export function notice({ text, ignored }, symptoms) {
  const words = plain(text);
  const taken = [];
  const found = [];
  const look = (key, name, isSymptom, pattern) => {
    let isThere = false;
    for (const { 0: match, index } of words.matchAll(wholeWords(pattern))) {
      const end = index + match.length;
      // Each word counts once, so "back pain" isn't also "pain".
      if (taken.some((span) => index < span.end && end > span.start)) continue;
      taken.push({ start: index, end });
      if (!isDenied(words, index, end)) isThere = true;
    }
    if (isThere && !ignored.includes(key)) found.push({ key, name, isSymptom });
  };
  // The person's own names come first, longest first.
  for (const { id, name } of symptoms.toSorted((a, b) => b.name.length - a.name.length)) look(id, name, true, namePattern(name));
  for (const [name, pattern] of EVERYDAY) look(name, name, false, pattern);
  return found;
}
