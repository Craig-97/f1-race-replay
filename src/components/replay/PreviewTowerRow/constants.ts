import { INSTANT } from '~/constants';

export const ROW_CLASS =
  'relative grid h-9 grid-cols-[1.75rem_0.625rem_minmax(0,1fr)_1.75rem] items-center gap-2 rounded-md bg-row pr-2 pl-0';

/* A car coming into the top five rises in; one leaving fades, or goes at once after a jump */
export const ROW_VARIANTS = {
  entering: { y: 12, opacity: 0 },
  shown: { y: 0, opacity: 1 },
  gone: (animate: boolean) => ({
    opacity: 0,
    transition: animate ? ({ duration: 0.15, ease: 'easeOut' } as const) : INSTANT
  })
};
