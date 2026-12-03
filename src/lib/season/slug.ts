/* Lower-case kebab-case without accents: "São Paulo" → "sao-paulo" */
export const slugify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

interface SlugInput {
  name: string;
  location: string;
  isCancelled: boolean;
}

/*
 * One slug per race, in the same order: the Grand Prix name without "Grand Prix". When two races
 * of the year that weren't cancelled share it, both get their location appended
 * ("bahrain-sakhir", "bahrain-kuala-lumpur"). Cancelled races get null.
 */
export const assignSlugs = (races: SlugInput[]) => {
  const bases = races.map(race =>
    race.isCancelled ? null : slugify(race.name.replace(/grand prix/i, ''))
  );
  const counts = new Map<string, number>();
  bases.forEach(base => base && counts.set(base, (counts.get(base) ?? 0) + 1));
  return bases.map((base, index) => {
    if (!base) return null;
    return counts.get(base)! > 1 ? `${base}-${slugify(races[index].location)}` : base;
  });
};
