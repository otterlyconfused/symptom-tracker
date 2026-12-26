// Finds symptoms and everyday things in what the person wrote in the journal. It only looks
// for words and phrases, on the phone, so it can be wrong. What it found is always shown with
// the note, where it can be taken out.
//
// The person's own symptoms come first. One that means the same as something below, such as
// Fatigue and Tiredness, is also found by the phrases below, under the person's own name.
// The names below are stored in a note's ignored list, so don't change them.

const NOT = '(?:n\'t|not| not)'; // after could, did, was and so on
const DAY = '(?:(?:nearly|almost|pretty much|basically|for|just about) )*(?:all|most of|half|much of|the whole|the entire|the rest of)(?: of)?(?: the| my)? day(?: long| away)?';
const TIRED = 'tired|tiredness|fatigued?|exhausted|exhaustion|sleepy|drowsy|drained|wiped out|worn out|no energy';

// [name, what to look for]. The first match wins, so the more exact ones come first.
const SYMPTOMS = [
  // Must stay first: notice() uses it.
  ['All-Day Tiredness', `(?:slept|sleeping|asleep|napped|napping|dozed|rested|resting|lay down|lying down|laid down|(?:in|on) (?:the |my )?(?:bed|couch|sofa)|${TIRED}) ${DAY}`
    + `|${DAY} (?:in bed|on the (?:couch|sofa)|sleeping|asleep|napping|resting|lying down)|${DAY} (?:i )?(?:was |felt |just |so )*(?:slept|${TIRED})`
    + `|slept (?:the |my )?(?:whole |entire )?day(?: away)?|all[- ]day (?:${TIRED})|(?:could|can|did)${NOT} (?:even )?(?:get|make it) out of bed|never (?:got out of|left) (?:my )?bed|(?:barely|hardly) (?:got out of|left) (?:my )?bed|bedridden|bedbound`],
  ['Tiredness', `(?:${TIRED}|exhausting|sleepiness|drowsiness|run[- ]down|low energy|zero energy|out of energy|letharg(?:y|ic)|sluggish|weary)(?! of )|(?:could|can)${NOT} (?:stay awake|keep my eyes open)|(?:had|needed) to lie down`],
  ['Sensory Overload', 'sensory (?:overload|issues?)|over ?stimulat(?:ed|ing|ion)|over-stimulat(?:ed|ing|ion)'],
  ['Meltdown', 'melt ?downs?|melted down'],
  ['Shutdown', 'shut[- ]?downs?(?! the )|shutting down(?! the )'],
  ['Burnout', 'burn(?:ed|t)?[- ]?out'],
  ['Masking', 'masking|had to mask|masked (?:all|a lot|at|through)'],
  ['Trouble Starting Tasks', `(?:could|can)${NOT} (?:seem to )?(?:get started|get going|make myself|start (?:anything|tasks?|chores|my tasks))|(?:trouble|hard to|difficulty|struggled to|struggling to) (?:getting started|get started|start|starting)(?: (?:tasks?|anything|things|chores))?|executive dysfunction|task paralysis`],
  ['Trouble Focusing', `(?:could|can)${NOT} (?:really )?(?:concentrate|focus|pay attention)|(?:trouble|hard to|difficulty) (?:concentrate|concentrating|focus|focusing|paying attention|pay attention)|distracted|unfocused|zoned out|zoning out`],
  ['Brain Fog', `brain[- ]?fog(?:gy)?|foggy(?! (?:morning|day|weather|outside))|fuzzy[- ]head(?:ed)?|(?:could|can)${NOT} (?:really )?think(?: straight| clearly)?|(?:trouble|hard to|difficulty) (?:think|thinking)|forgetful|kept forgetting|spaced out|spacey`],
  ['Migraine', 'migraines?'],
  ['Headache', 'head[- ]?aches?|(?:pounding|splitting|throbbing) head|head (?:was |is |kept )?(?:pounding|throbbing|splitting)'],
  ['Light Sensitivity', `(?:light|lights|sun|sunlight|screens?|brightness) (?:was|were|is|are|felt) (?:(?:way|just|far|so|really|a bit) )*(?:too (?:much|bright|harsh)|painful|unbearable)|(?:light|lights|sunlight|brightness|screens?) (?:hurts?|hurting|was hurting|were hurting|bothered|bothers|made it worse)(?: my eyes)?|(?:could|can)${NOT} (?:stand|handle|take|bear|look at) (?:the |any |bright )*(?:light|lights|sunlight|screens?)|dark(?:ened)? room|need(?:ed)? the dark|sensitiv(?:e|ity) to (?:the )?(?:light|lights|sun)|light[- ]sensitiv(?:e|ity)|photophobia`],
  ['Sound Sensitivity', '(?:noise|noises|sounds?|everything) (?:was|were|is|are|felt) (?:(?:way|just|far|so|really|a bit) )*too (?:much|loud)|(?:noise|noises|sounds?) (?:hurts?|bothered|bothers)|sensitiv(?:e|ity) to (?:the )?(?:noise|sound)|(?:sound|noise)[- ]sensitiv(?:e|ity)'],
  ['Vomiting', 'vomit(?:ed|ing)?|threw up|throw(?:ing)? up|puk(?:ed|ing)'],
  ['Nausea', 'nausea|nauseous|nauseated|queas(?:y|iness)|sick to my stomach|(?:felt|feeling|feel) (?:(?:a bit|so|really|very) )*sick'],
  ['Heartburn', 'heartburn|(?:acid )?reflux'],
  ['Upset Stomach', '(?:upset|unsettled|bad|funny) (?:stomach|tummy)|(?:stomach|tummy) (?:was|is|felt|feels) (?:(?:so|really|a bit) )*(?:upset|off|unsettled|bad)|indigestion|(?:stomach|tummy) trouble'],
  ['Bloating', 'bloat(?:ed|ing)?'],
  ['Diarrhea', 'diarrh(?:ea|oea)'],
  ['Constipation', 'constipat(?:ed|ion)'],
  ['Low Appetite', `(?:no|low|poor|little|lost my|loss of) appetite|(?:was|am|is)${NOT} (?:very |really |at all )?hungry|not (?:very |really )?hungry`],
  ['Fainting', 'fainted|passed out|blacked out'],
  ['Dizziness', 'dizz(?:y|iness)|light[- ]?headed(?:ness)?|vertigo|woozy|(?:felt|feeling|feel) faint|room (?:was |is |kept )?spinning|unsteady|off balance'],
  ['Shortness Of Breath', `short(?:ness)? of breath|out of breath|breathless|(?:could|can)${NOT} (?:catch my breath|breathe)|(?:trouble|hard to|difficulty) breath(?:e|ing)|wheez(?:y|ing|ed)`],
  ['Racing Heart', 'heart (?:was |is |kept |felt |started )?(?:racing|pounding|fluttering|beating (?:so |really |too )?fast)|(?:racing|pounding|fast) heart(?:beat)?|palpitations?'],
  ['Fever', 'fever(?:ish)?|high temperature'],
  ['Chills', 'chills|shiver(?:y|ed|ing)'],
  ['Sweating', 'sweat(?:s|y|ed|ing)?|hot flash(?:es)?|hot flush(?:es)?|clammy'],
  ['Numbness', 'numb(?:ness)?|tingl(?:y|ed|ing)|pins and needles'],
  ['Weakness', 'weak(?:ness)?(?! (?:coffee|tea))|shaky|trembl(?:y|ed|ing)'],
  ['Pinched Nerve', '(?:pinched|trapped|compressed) nerves?|sciatica'],
  ['Swelling', 'swollen|swelling|puffy|puffiness'],
  ['Stiffness', 'stiff(?:ness)?'],
  ['PMS', 'pms(?:ing)?|pmdd|pre-?menstrual'],
  ['Period', '(?:got|started|on|having) my period|my period|period (?:started|came|is here|arrived)|menstruat(?:ing|ion)|time of the month|spotting|heavy flow'],
  ['Cravings', 'crav(?:ings?|ed)'],
  ['Cramps', '(?:period )?cramps?|cramping|charley horse'],
  ['Muscle Spasms', 'spasms?|twitch(?:y|es|ed|ing)?'],
  ['Itching', 'itch(?:y|es|ed|ing|iness)?'],
  ['Rash', 'rash(?:es)?|hives'],
  ['Cough', 'cough(?:s|ed|ing)?'],
  ['Congestion', 'congest(?:ed|ion)|(?:stuffy|blocked|runny|stuffed[- ]up) nose|stuffed up'],
  ['Blurry Vision', 'blurr(?:y|ed) vision|vision (?:was |is |went |got )*(?:blurry|blurred)|seeing spots'],
  ['Ringing Ears', 'ringing (?:in my |in the )?ears?|ears? (?:were |was |are |is |kept )?ringing|tinnitus'],
  ['Panic Attack', 'panic attacks?'],
  ['Anxiety', 'anxi(?:ety|ous)|panick(?:y|ed)|on edge'],
  ['Mood Swings', 'mood swings?|moody|mood (?:was |is )?(?:all over the place|up and down)'],
  ['Low Mood', 'depress(?:ed|ion)|(?:felt|feeling|feel) (?:(?:really|so|very|a bit|pretty) )*(?:down|low|sad|hopeless)|low mood|tearful|cried|crying'],
  ['Irritability', 'irritab(?:le|ility)|short[- ]tempered|snappy|cranky|grumpy'],
  ['Crash', 'crash(?:ed)? (?:hard|after|the next day|the day after)|post[- ]?exertional(?: malaise)?|energy crash'],
  ['Flare-Up', 'flar(?:e|es|ed|ing)(?:[- ]?ups?)?'],
  ['Body Aches', 'body (?:aches?|pains?)|(?:everything|whole body|entire body|body) (?:(?:is|was|just|really|still) )*(?:hurts?|hurting|ached|aches|aching|sore|achy)|(?:sore|achy|aching|hurts?|hurting|ached) all over'],
  ['Pain', 'pains?|painful|(?:in )?agony'],
];

// Symptoms that are given one name when a note has all of them. It is a label the person asked
// for, not a diagnosis.
const TOGETHER = [
  { from: ['Headache', 'Light Sensitivity'], to: 'Migraine' },
];

const EVERYDAY = [
  ['Poor Sleep', `slept (?:(?:very|so|really|pretty) )*(?:badly|poorly|terribly|awful|horribly)|(?:poor|bad|terrible|awful|no|little|not much|not enough) sleep|(?:bad|rough|restless|sleepless|terrible|awful) night(?:'s sleep)?|insomnia|(?:trouble|difficulty) (?:sleeping|falling asleep|staying asleep)|(?:could|can|did)${NOT} (?:(?:really|even|get to|get any|fall|get much) )*(?:sleep|asleep)|(?:barely|hardly) (?:slept|any sleep)|up all night|awake (?:all|most of|half)(?: of)?(?: the)? night|toss(?:ed|ing) and turn(?:ed|ing)|kept waking(?: up)?|woke up (?:(?:so|too) )?(?:a lot|many times|several times|every hour)|(?:slept|got) (?:only |maybe |about |like )*(?:one|two|three|four|five|[1-5]) hours?`],
  ['Good Sleep', 'slept (?:(?:very|so|really|pretty) )*(?:well|great|good|soundly)|(?:good|great) sleep|(?:good|great) night\'s sleep|slept through the night'],
  ['Nap', 'naps?|napped'],
  ['Skipped Meals', `(?:skipped|missed) (?:a |my )?(?:meals?|breakfast|lunch|dinner)|(?:did|had)${NOT} (?:really )?(?:eat|eaten)|forgot to eat|(?:barely|hardly) ate`],
  ['Missed Medication', '(?:missed|skipped|forgot|forgot to take|ran out of) (?:a |my |the )?(?:meds|medications?|medicine|pills?|doses?|tablets?)'],
  ['Painkiller', 'pain ?killers?|ibuprofen|advil|motrin|tylenol|acetaminophen|paracetamol|aspirin|naproxen|aleve'],
  ['Overdid It', 'over ?did (?:it|things)|over ?doing it|did (?:way |far )?too much|pushed (?:myself )?too (?:hard|far)|busy day'],
  ['Coffee', 'coffees?|espressos?|lattes?|cappuccinos?'],
  ['Alcohol', 'alcohol|wine|beers?|cocktails?|whiske?y|vodka|hung ?over|hangover'],
  ['Chocolate', 'chocolates?'],
  ['Exercise', 'exercis(?:e|ed|ing)|work(?:ed)? ?outs?|gym|yoga|pilates|jog(?:ged|ging)?|swam|swimming|walked|(?:a|long|short|nice) (?:walk|run|swim|hike|bike ride)'],
  ['Weather', 'storm(?:s|y)?|rain(?:y|ed|ing)?|humid|heat ?wave|weather change[ds]?|pressure (?:change|drop)'],
  ['Time With People', '(?:saw|visited|met up with|time with|dinner with|lunch with) (?:my |some )?(?:friends?|family)'],
  ['Travel', 'travel(?:l?ed|l?ing)?|long drive|flight|flew'],
  ['Stress', 'stress(?:ed|ful|ing)?|overwhelm(?:ed|ing)'],
];

// Anything that hurts, by where it is: "sore muscles", "my neck and shoulders ached", "pain in both knees".
const PARTS = [
  ['Headache', 'head'], ['Sore Throat', 'throat'], ['Sore Muscles', 'muscles?'], ['Sore Joints', 'joints?'],
  ['Back Pain', '(?<!(?:came|come|comes|coming|went|go|going|got|get|be|was|is|way|right|then) )(?:back|spine)'],
  ['Neck Pain', 'neck'], ['Shoulder Pain', 'shoulders?'], ['Chest Pain', 'chest'], ['Rib Pain', 'ribs?'], ['Breast Tenderness', 'breasts?|boobs?|nipples?'],
  ['Stomach Pain', 'stomach|tummy|belly|abdomen|abdominal'], ['Hip Pain', 'hips?'], ['Knee Pain', 'knees?'],
  ['Leg Pain', 'legs?|calf|calves|thighs?|shins?'], ['Foot Pain', 'foot|feet|ankles?|toes?|heels?'],
  ['Arm Pain', 'arms?|elbows?'], ['Hand Pain', 'hands?|fingers?|thumbs?|wrists?'],
  ['Jaw Pain', 'jaw'], ['Toothache', 'tooth|teeth'], ['Eye Pain', 'eyes?'], ['Ear Pain', 'ears?'],
];
const PART = `(?:${PARTS.map(([, pattern]) => pattern).join('|')})`;
const PART_LIST = `${PART}(?:(?:, and|,| and| or) (?:(?:my|the|both|lower|upper) )*${PART})*`;
const SORE = '(?:sore|painful|achy|aching|tender|hurting|throbbing)';
const WHERE = '(?:(?:my|the|both|all|of|lower|upper|left|right|really|very) )*';
const LINK = '(?:(?:was|were|is|are|felt|feels?|got|been|has|have|had|still|so|very|really|pretty|quite|super|extra|a bit|a little|all|both|just|also|kind of) )';
const HURTING = [
  `${SORE} ${WHERE}${PART_LIST}`,
  `(?:(?:pains?|aches?|aching|soreness) in|hurt) ${WHERE}${PART_LIST}`,
  `${PART_LIST}[- ]?(?:pains?|aches?|soreness|tenderness)`,
  `${PART_LIST} ${LINK}*(?:hurts?|hurting|ached|aching|killing me)`,
  `${PART_LIST} ${LINK}+${SORE}`,
  `${PART_LIST} ${LINK}*(?:causing|giving me|in)(?: (?:me|a lot of|lots of|some|so much|bad|constant|more|terrible))* (?:pains?|agony)`,
].join('|');

const wholeWords = (pattern) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${pattern})(?![\\p{L}\\p{N}])`, 'gu');
const HURTING_WORDS = wholeWords(HURTING);
const PART_WORDS = PARTS.map(([name, pattern]) => [name, new RegExp(`(?<!\\p{L})(?:${pattern})(?=aches?(?!\\p{L})|(?!\\p{L}))`, 'gu')]);
const TOPICS = [
  ...SYMPTOMS.map(([name, pattern]) => ({ name, isSymptom: true, words: wholeWords(pattern) })),
  ...EVERYDAY.map(([name, pattern]) => ({ name, isSymptom: false, words: wholeWords(pattern) })),
];

const plain = (text) => text.toLowerCase().replaceAll('’', '\'').replace(/[^\S\n]+/g, ' ');
// A name as typed, with any spacing or hyphens between its words, and a plural.
const namePattern = (name) => `${plain(name).trim().split(/[\s-]+/).map((word) => word.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')).join('[\\s-]+')}(?:s|es)?`;

// Finds everything above. Each word counts once, so taken holds the parts already used.
function findTopics(words, taken) {
  const hits = [];
  const isTaken = (start, end) => taken.some((span) => start < span.end && end > span.start);
  const look = ({ name, isSymptom, words: pattern }) => {
    for (const { 0: match, index: start } of words.matchAll(pattern)) {
      const end = start + match.length;
      if (isTaken(start, end)) continue;
      taken.push({ start, end });
      hits.push({ name, isSymptom, start, end });
    }
  };
  // Before anything that hurts, so "the lights hurt my eyes" is about the light.
  TOPICS.filter(({ name }) => name.endsWith(' Sensitivity')).forEach(look);
  const phrases = [...words.matchAll(HURTING_WORDS)].map(({ 0: match, index }) => ({ start: index, end: index + match.length, match }));
  for (const { start, end, match } of phrases) {
    for (const [name, part] of PART_WORDS) {
      const isHere = [...match.matchAll(part)].some((place) => !isTaken(start + place.index, start + place.index + place[0].length));
      if (isHere) hits.push({ name, isSymptom: true, start, end });
    }
  }
  taken.push(...phrases);
  TOPICS.forEach(look);
  return hits;
}

// The topic that means the same as a symptom's name, if there is one.
const meanings = new Map();
function meaningOf(name) {
  const words = plain(name).trim();
  if (!meanings.has(words)) meanings.set(words, findTopics(words, []).find(({ start, end }) => start === 0 && end === words.length)?.name);
  return meanings.get(words);
}

const NEGATORS = /(?:^|[^\p{L}'])(?:no|not|without|never|zero|avoided|\p{L}+n't|cannot)(?![\p{L}'])/u;
const CLAUSE = /[.,;:!?\n\u2013\u2014\u2026]|(?<!\p{L})(?:but|and|then|because|although|though|except|until|after|before|from|due|since|which|when|while)(?!\p{L})/u;
// These sound like a denial, but aren't: "never been so tired", "couldn't shake the headache".
const NOT_DENIALS = /never (?:felt|been|had) (?:so|this|such|more|worse)|n't (?:stop|shake|get rid of|get over|handle|stand|take)|not only|no (?:relief|break|escape|end)/gu;

// "No headache", "didn't have a headache" and "headache-free" don't count.
function isDenied(words, { start, end }) {
  const clause = words.slice(0, start).replace(NOT_DENIALS, '~').split(CLAUSE).at(-1);
  return NEGATORS.test(clause.trim().split(/\s+/).slice(-4).join(' ')) || /^[\s-]free(?!\p{L})/u.test(words.slice(end));
}

// Returns [{ key, name, isSymptom }] in the order they were written, without what the person took out.
export function notice({ text, ignored }, symptoms) {
  const words = plain(text);
  const taken = [];
  const hits = [];
  // The person's symptoms by what they mean.
  const own = new Map(symptoms.toReversed().map((symptom) => [meaningOf(symptom.name), symptom]));
  // "Tiredness all day" is more than Tiredness, so it is looked for before the person's names.
  const allDay = TOPICS[0];
  const ownAllDay = own.get(allDay.name);
  for (const { 0: match, index: start } of words.matchAll(allDay.words)) {
    const end = start + match.length;
    taken.push({ start, end });
    hits.push({ key: ownAllDay?.id ?? allDay.name, name: ownAllDay?.name ?? allDay.name, topic: allDay.name, isSymptom: true, start, end });
  }
  // Then the person's own names, longest first.
  for (const { id, name } of symptoms.toSorted((a, b) => b.name.length - a.name.length)) {
    for (const { 0: match, index: start } of words.matchAll(wholeWords(namePattern(name)))) {
      const end = start + match.length;
      if (taken.some((span) => start < span.end && end > span.start)) continue;
      taken.push({ start, end });
      hits.push({ key: id, name, topic: meaningOf(name), isSymptom: true, start, end });
    }
  }
  for (const hit of findTopics(words, taken)) {
    const symptom = own.get(hit.name);
    if (ignored.includes(hit.name)) continue;
    hits.push({ ...hit, topic: hit.name, ...(symptom ? { key: symptom.id, name: symptom.name, isSymptom: true } : { key: hit.name }) });
  }

  // A "no" that belongs to something found, as in "no energy", says nothing about what follows it.
  let rest = words;
  for (const { start, end } of taken) rest = rest.slice(0, start) + words.slice(start, end).replace(/[^ ]/g, '~') + rest.slice(end);
  let said = hits.sort((a, b) => a.start - b.start).filter((hit) => !isDenied(rest, hit));
  for (const { from, to } of TOGETHER) {
    const symptom = own.get(to);
    const key = symptom?.id ?? to;
    // Taking it out of a note, or writing "not a migraine", leaves what it was made from.
    if (ignored.includes(key) || ignored.includes(to) || (hits.some(({ topic }) => topic === to) && !said.some(({ topic }) => topic === to))) continue;
    if (!from.every((topic) => said.some((hit) => hit.topic === topic && !ignored.includes(hit.key)))) continue;
    const first = said.findIndex(({ topic }) => from.includes(topic));
    said[first] = { key, name: symptom?.name ?? to, topic: to, isSymptom: true };
    said = said.filter(({ topic }) => !from.includes(topic));
  }
  const found = new Map();
  for (const { key, name, isSymptom } of said) {
    if (!found.has(key) && !ignored.includes(key)) found.set(key, { key, name, isSymptom });
  }
  return [...found.values()];
}
