/* How a message reads at a glance: a warning, a stop, all clear, a penalty, or just news */
export type FeedTone = 'yellow' | 'red' | 'green' | 'penalty' | 'neutral';

const STEWARDS = /^FIA STEWARDS: /;
/* When the incident happened, which the feed already knows: "(17:04:14)", "15:10:17 (PIT)" */
const TIMESTAMP = /\s*\(?\b\d{2}:\d{2}:\d{2}\b\)?(\s*\(PIT\))?$/;
/* "CAR 12 (ANT)", "CARS 12 (ANT)", "63 (RUS)": the driver's code says it all */
const CAR = /(?:\bCARS? )?\b\d+ \(([A-Z]{3})\)/g;

/* Written in capitals even in a sentence, or with their own capitals */
const PROPER = [
  [/\bvirtual safety car\b/gi, 'Virtual Safety Car'],
  [/\bsafety car\b/gi, 'Safety Car'],
  [/\b(vsc|drs|fia)\b/gi, (word: string) => word.toUpperCase()],
  [/\bp(\d+)\b/g, 'P$1']
] as const;

/*
 * Race control's message as a sentence: "FIA STEWARDS: 5 SECOND TIME PENALTY FOR CAR 18 (STR) -
 * TRACK LIMITS (15:10:17)" is "5 second time penalty for STR: track limits"
 */
export const raceControlText = (message: string) => {
  // The codes wait as placeholders, or lower-casing would take them too
  const codes: string[] = [];
  const plain = message
    .replace(STEWARDS, '')
    .replace(TIMESTAMP, '')
    .replace(CAR, (_match, code: string) => `\u0001${codes.push(code) - 1}\u0002`)
    .toLowerCase()
    .replace(/ (lap \d+)$/, ', $1')
    .replace(' - ', ': ')
    .replaceAll(' - ', ', ');
  const proper = PROPER.reduce(
    // One overload of `replace` for a string, another for a function
    (text, [pattern, to]) =>
      typeof to === 'string' ? text.replace(pattern, to) : text.replace(pattern, to),
    plain
  );
  const sentence = proper.charAt(0).toUpperCase() + proper.slice(1);

  return sentence.replace(/\u0001(\d+)\u0002/g, (_match, index: string) => codes[Number(index)]);
};

const TONES: [RegExp, FeedTone][] = [
  [/^RED FLAG/, 'red'],
  [/PENALTY FOR|DISQUALIFIED|^BLACK( AND (WHITE|ORANGE))? FLAG/, 'penalty'],
  [
    /^(TRACK CLEAR|GREEN|PIT LANE CLEAR|SAFETY CAR IN THIS LAP|(VSC|VIRTUAL SAFETY CAR) ENDING)/,
    'green'
  ],
  [/YELLOW IN|^(VIRTUAL )?SAFETY CAR|^VSC|SLIPPERY/, 'yellow']
];

export const raceControlTone = (message: string): FeedTone =>
  TONES.find(([pattern]) => pattern.test(message))?.[1] ?? 'neutral';

/* Messages that change the race. The rest (a lap time deleted, marshals out) are only in the feed */
const MAJOR =
  /^(RED FLAG|SAFETY CAR (DEPLOYED|IN THIS LAP)|VSC|VIRTUAL SAFETY CAR|RACE WILL RESUME|CHEQUERED FLAG|BLACK)|^(?!.*PENALTY SERVED).*(PENALTY FOR|DISQUALIFIED)/;

export const isMajorMessage = (message: string) => MAJOR.test(message);
