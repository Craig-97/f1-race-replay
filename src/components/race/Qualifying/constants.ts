import { cn } from '~/lib/cn';
import { CELL } from '../Classification/constants';

/* A lap time's cell */
export const TIME_CELL = cn(CELL, 'text-right num whitespace-nowrap');

// "No time", across the time columns
export const NO_TIME = cn(CELL, 'text-right text-faint');

// "Out in Q2", over the drivers it knocked out
export const DIVIDER = 'bg-panel-hover px-4 py-2 eyebrow text-faint sm:px-5';
