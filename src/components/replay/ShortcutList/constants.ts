/* What Shift + arrows step by, and the feed's name, depend on the kind of session */
export const shortcutsFor = (isQualifying: boolean) => [
  { keys: ['Space'], action: 'Play / pause' },
  { keys: ['←', '→'], action: 'Back / forward 10 s' },
  {
    keys: ['Shift', '←', '→'],
    action: isQualifying ? 'Previous / next part' : 'Previous / next lap'
  },
  { keys: ['P', 'N'], action: 'Previous / next moment' },
  { keys: ['↑', '↓'], action: 'Car ahead / behind (driver selected)' },
  { keys: [',', '.'], action: 'Slower / faster' },
  { keys: ['F'], action: `Open / close the ${isQualifying ? 'session' : 'race'} feed` },
  { keys: ['M'], action: 'Mute / unmute sound' },
  { keys: ['Home', 'End'], action: 'Start / end (on the timeline)' },
  { keys: ['Esc'], action: 'Close the open panel' }
];

/* Said instead of the glyphs and abbreviations */
export const SPOKEN: Record<string, string> = {
  '←': 'Left arrow',
  '→': 'Right arrow',
  '↑': 'Up arrow',
  '↓': 'Down arrow',
  Esc: 'Escape'
};

export const KEY_CLASS =
  'inline-flex h-6 min-w-6 items-center justify-center rounded border border-line-strong bg-panel px-1.5 num text-xs text-text';
