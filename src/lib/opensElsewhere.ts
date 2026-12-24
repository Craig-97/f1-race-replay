import { MouseEvent } from 'react';

/* A click on a link that opens a new tab or window, so doesn't navigate this one */
export const opensElsewhere = (event: MouseEvent) =>
  event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
