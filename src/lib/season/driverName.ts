/* Shown for a team OpenF1 has no colour for */
export const FALLBACK_TEAM_COLOUR = '#8A8A93';

// Capitalises the first letter and each letter after a hyphen or apostrophe
const titleCase = (word: string) =>
  word.toLowerCase().replace(/(^|['-])\p{L}/gu, start => start.toUpperCase());

/*
 * OpenF1 writes surnames in capitals: "Max VERSTAPPEN" → "Max Verstappen", "Nyck DE VRIES" →
 * "Nyck De Vries". Words that aren't all capitals are left alone.
 */
export const driverName = (fullName: string) =>
  fullName
    .trim()
    .split(/\s+/)
    .map(word => (word.length > 1 && word === word.toUpperCase() ? titleCase(word) : word))
    .join(' ');
