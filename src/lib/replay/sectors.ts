/* The sum of a lap's three sector times, or null when one is missing */
export const sectorSum = (sectors: (number | null)[]) =>
  sectors.reduce<number | null>(
    (total, sector) => (total === null || sector === null ? null : total + sector),
    0
  );
