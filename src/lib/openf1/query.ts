type Scalar = string | number | boolean | Date;

/* A range filter: `{ lte: 3 }` becomes `position<=3`, `{ gt: date }` becomes `date>…` */
export interface Comparison {
  gt?: Scalar;
  gte?: Scalar;
  lt?: Scalar;
  lte?: Scalar;
}

/* A plain value, a list (repeated key, which OpenF1 reads as OR) or a comparison */
export type QueryValue = Scalar | Scalar[] | Comparison;

export type QueryParams = Record<string, QueryValue | undefined>;

// OpenF1 reads `key<=3` as the key "key<" with the value "3", and `key>3` with no `=` at all
const OPERATORS: Record<keyof Comparison, string> = {
  gt: '%3E',
  gte: '%3E=',
  lt: '%3C',
  lte: '%3C='
};

const encodeScalar = (value: Scalar) =>
  encodeURIComponent(value instanceof Date ? value.toISOString() : String(value));

const isComparison = (value: QueryValue): value is Comparison =>
  typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date);

/* Builds an OpenF1 query string (without the `?`); undefined values are skipped */
export const buildQuery = (params: QueryParams) =>
  Object.entries(params)
    .flatMap(([name, value]) => {
      if (value === undefined) return [];
      const key = encodeURIComponent(name);
      if (Array.isArray(value)) return value.map(item => `${key}=${encodeScalar(item)}`);
      if (isComparison(value)) {
        return (Object.keys(OPERATORS) as (keyof Comparison)[])
          .filter(operator => value[operator] !== undefined)
          .map(operator => `${key}${OPERATORS[operator]}${encodeScalar(value[operator]!)}`);
      }
      return [`${key}=${encodeScalar(value)}`];
    })
    .join('&');
