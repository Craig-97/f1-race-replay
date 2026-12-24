/* A driver to compare: their row's names and colours */
export interface CompareDriver {
  driverNumber: number;
  code: string;
  name: string;
  team: string;
  teamColour: string;
  photo: string | null;
}

export const COMPARE_PICKERS = 'grid grid-cols-2 gap-3 sm:gap-4';
