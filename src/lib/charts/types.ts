/* One line of a chart: a value at each step along the x axis, null where there is none */
export interface ChartSeries {
  id: string;
  /* "VER": on its button and at its line's end */
  label: string;
  /* "Max Verstappen", for screen readers */
  name: string;
  colour: string;
  /* A teammate's line, as the two share a colour */
  dashed: boolean;
  values: (number | null)[];
}

export interface ChartDomain {
  min: number;
  max: number;
  /* Smaller values at the top, for positions */
  inverted?: boolean;
}

/* A mark on an axis: at a value (y), or at a step (x) */
export interface ChartTick {
  at: number;
  label: string;
}
