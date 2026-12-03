/* Shown for a team OpenF1 has no colour for */
export const FALLBACK_TEAM_COLOUR = '#8A8A93';

// Capitalises the first letter and each letter after a hyphen or apostrophe
const titleCase = (word: string) =>
  word.toLowerCase().replace(/(^|['-])\p{L}/gu, start => start.toUpperCase());

// A word of two or more letters written in capitals: how OpenF1 marks a surname
const isCapitalised = (word: string) =>
  word.length > 1 && word === word.toUpperCase() && word !== word.toLowerCase();

const words = (name: string) => name.trim().split(/\s+/).filter(Boolean);

/*
 * OpenF1 writes surnames in capitals: "Max VERSTAPPEN" → "Max Verstappen", "Nyck DE VRIES" →
 * "Nyck De Vries". Words that aren't all capitals are left alone.
 */
export const driverName = (fullName: string) =>
  words(fullName)
    .map(word => (isCapitalised(word) ? titleCase(word) : word))
    .join(' ');

/*
 * A driver's surname with `driverName`'s casing: OpenF1's last name when it has one, else the
 * capitalised words of the full name ("Nyck DE VRIES" → "De Vries"), else its last word.
 */
export const driverSurname = ({
  fullName,
  lastName
}: {
  fullName: string;
  lastName: string | null;
}) => {
  if (lastName?.trim()) return driverName(lastName);
  const capitalised = words(fullName).filter(isCapitalised);
  if (capitalised.length) return driverName(capitalised.join(' '));
  return driverName(words(fullName).at(-1) ?? fullName);
};
