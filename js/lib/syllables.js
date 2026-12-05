// Spoken syllables for every word on a study screen: weekly spelling, ELA vocabulary and Math vocabulary.
// One reviewed array per word, kept here so a grown-up can check the whole list in one place.
// Rules (redesign handoff, 2026-11-28):
//  - Split by how the word is SAID, not by prefix or suffix. "rushed" is one syllable (never rush·ed);
//    -ed adds a syllable only after t or d (blast·ed, land·ed).
//  - The pieces, joined, must spell the word exactly (case is ignored); tests/unit/syllables.test.js checks this
//    for every word in every published week.
//  - Phrases ("Square Unit") are split word by word; each word keeps its own syllables.
//  - Boundaries follow Merriam-Webster's syllable division wherever its spoken syllables agree.
// Syllables are a study help: they are never shown in a scored spelling test (CLAUDE.md: hints only in learn/practice).

const S = (text) => text.split('·');

export const SYLLABLES = {
  // Oct 12–16: -ed
  rushed: S('rushed'), blasted: S('blast·ed'), washed: S('washed'), winked: S('winked'), opened: S('o·pened'),
  buzzed: S('buzzed'), asked: S('asked'), called: S('called'), lifted: S('lift·ed'), landed: S('land·ed'),
  hunted: S('hunt·ed'), screamed: S('screamed'), stepped: S('stepped'), handed: S('hand·ed'), crashed: S('crashed'),
  // Oct 19–23: -ing
  heating: S('heat·ing'), thinking: S('think·ing'), asking: S('ask·ing'), rushing: S('rush·ing'), opening: S('o·pen·ing'),
  jumping: S('jump·ing'), skipping: S('skip·ping'), landing: S('land·ing'), winking: S('wink·ing'), crashing: S('crash·ing'),
  flying: S('fly·ing'), dancing: S('danc·ing'), lifting: S('lift·ing'), amazing: S('a·maz·ing'), stepping: S('step·ping'),
  // Oct 26–30: -er / -or
  pitcher: S('pitch·er'), helper: S('help·er'), boxer: S('box·er'), runner: S('run·ner'), swimmer: S('swim·mer'),
  actor: S('ac·tor'), tractor: S('trac·tor'), shipper: S('ship·per'), doctor: S('doc·tor'), bigger: S('big·ger'),
  bolder: S('bold·er'), conductor: S('con·duc·tor'), talker: S('talk·er'), teacher: S('teach·er'), walker: S('walk·er'),
  // Nov 2–6: rupt
  corrupt: S('cor·rupt'), disrupt: S('dis·rupt'), abrupt: S('ab·rupt'), bankruptcy: S('bank·rupt·cy'), rupture: S('rup·ture'),
  disruptions: S('dis·rup·tions'), interrupt: S('in·ter·rupt'), erupt: S('e·rupt'), bankrupt: S('bank·rupt'), eruption: S('e·rup·tion'),
  // Nov 9–13: tract / form
  extract: S('ex·tract'), attract: S('at·tract'), retract: S('re·tract'), distract: S('dis·tract'), formed: S('formed'),
  inform: S('in·form'), formal: S('for·mal'), uniform: S('u·ni·form'), misinform: S('mis·in·form'), traction: S('trac·tion'),
  uninformed: S('un·in·formed'),
  // Nov 16–20: review
  appoint: S('ap·point'), crawl: S('crawl'), buzzes: S('buzz·es'), thanks: S('thanks'),
  // Nov 30–Dec 4: port (the same splits as the stand-alone flash cards, flashcards/2026-11-30)
  report: S('re·port'), support: S('sup·port'), important: S('im·por·tant'), passport: S('pass·port'), carport: S('car·port'),
  export: S('ex·port'), airport: S('air·port'), reporter: S('re·port·er'), portal: S('por·tal'), seaport: S('sea·port'),
  porter: S('por·ter'), portable: S('por·ta·ble'),

  // ELA vocabulary (Oct 12 – Nov 20 list)
  produce: S('pro·duce'), exception: S('ex·cep·tion'), installment: S('in·stall·ment'), peculiar: S('pe·cu·liar'),
  employee: S('em·ploy·ee'), fortunate: S('for·tu·nate'), ignorant: S('ig·no·rant'), melancholy: S('mel·an·chol·y'),
  trustworthy: S('trust·wor·thy'), constellations: S('con·stel·la·tions'), irritating: S('ir·ri·tat·ing'), distracted: S('dis·tract·ed'),
  // ELA vocabulary (Nov 30 – Dec 4)
  demolition: S('dem·o·li·tion'), projects: S('proj·ects'), precious: S('pre·cious'), assigned: S('as·signed'),
  mosaics: S('mo·sa·ics'), retains: S('re·tains'),

  // Dec 7–11: reviewed spelling and ELA vocabulary
  longest: S('long·est'),
  smoothest: S('smooth·est'),
  coldest: S('cold·est'),
  clearest: S('clear·est'),
  tallest: S('tall·est'),
  happiest: S('hap·pi·est'),
  oldest: S('old·est'),
  smallest: S('small·est'),
  fastest: S('fast·est'),
  shiniest: S('shin·i·est'),
  boldest: S('bold·est'),
  loudest: S('loud·est'),
  apprehensive: S('ap·pre·hen·sive'),
  block: S('block'),
  spacious: S('spa·cious'),
  cherished: S('cher·ished'),
  satisfied: S('sat·is·fied'),
  essential: S('es·sen·tial'),

  // Math vocabulary (Chapter 5 properties, Chapter 6 area words), split word by word
  identity: S('i·den·ti·ty'), zero: S('ze·ro'), commutative: S('com·mu·ta·tive'), associative: S('as·so·ci·a·tive'),
  distributive: S('dis·trib·u·tive'), property: S('prop·er·ty'), area: S('ar·e·a'), square: S('square'), unit: S('u·nit'),
  units: S('u·nits'), multiply: S('mul·ti·ply'), decompose: S('de·com·pose'), composite: S('com·pos·ite'), figure: S('fig·ure'),
  multiplication: S('mul·ti·pli·ca·tion'),
};

/**
 * The syllables of one word, in the word's own letters and case ("Peculiar" -> ["Pe", "cu", "liar"]),
 * or null when the word has no reviewed entry (nothing is guessed).
 */
export function syllablesOf(word) {
  const w = String(word || '');
  const list = SYLLABLES[w.toLowerCase()];
  if (!list || list.join('') !== w.toLowerCase()) return null;
  let at = 0;
  return list.map((s) => w.slice(at, (at += s.length)));
}

/** A phrase split word by word: "Square Unit" -> [["Square"], ["U", "nit"]]. Null when any word is missing. */
export function phraseSyllables(phrase) {
  const words = String(phrase || '').trim().split(/\s+/).filter(Boolean);
  const parts = words.map(syllablesOf);
  return words.length && parts.every(Boolean) ? parts : null;
}

/** "con · duc · tor" (words of a phrase are separated by a wider gap). */
export const syllableText = (phrase) => (phraseSyllables(phrase) || []).map((p) => p.join(' · ')).join('   ');

/** The number of spoken syllables, from the arrays (never typed by hand). */
export const syllableCount = (phrase) => (phraseSyllables(phrase) || []).reduce((n, p) => n + p.length, 0);
