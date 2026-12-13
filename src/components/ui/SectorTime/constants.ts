import { TimeMark } from '~/lib/replay';

type Mark = Exclude<TimeMark, null>;

/* Purple for the fastest, green for a personal best, as on live timing */
export const MARK_CLASS: Record<Mark, string> = {
  fastest: 'text-fastest',
  personal: 'text-personal-best'
};

/* Said after a marked time */
export const MARK_SPOKEN: Record<'sector' | 'lap', Record<Mark, string>> = {
  sector: { fastest: ' Fastest sector', personal: ' Personal best' },
  lap: { fastest: ' Fastest lap', personal: ' Personal best' }
};
