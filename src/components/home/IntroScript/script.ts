import { INTRO_STORAGE_KEY } from '~/constants';

/*
 * Starts the intro on the first visit of a tab session, unless motion is reduced. The flag is
 * stored first: with storage blocked it throws, and there is no intro rather than one every time.
 */
export const INTRO_SCRIPT = `try{if(!sessionStorage.getItem('${INTRO_STORAGE_KEY}')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){sessionStorage.setItem('${INTRO_STORAGE_KEY}','1');document.documentElement.dataset.intro='play'}}catch(e){}`;
