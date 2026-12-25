// How much a symptom gets in the way of a normal day, from least to most.
// Entries store the level. The wording can change, but what a level means can't.
export const IMPACTS = [
  { level: 1, name: 'Not At All', meaning: 'I can do everything as usual' },
  { level: 2, name: 'A Little', meaning: 'I notice it, but it doesn’t slow me down' },
  { level: 3, name: 'Somewhat', meaning: 'Some things are harder or take longer' },
  { level: 4, name: 'A Lot', meaning: 'I can only do what I have to' },
  { level: 5, name: 'Completely', meaning: 'I can’t do my normal activities' },
];

export const impactName = (level) => IMPACTS.find((impact) => impact.level === level)?.name ?? '';
