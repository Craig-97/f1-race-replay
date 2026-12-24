/* Of Next's default `images.imageSizes` and `deviceSizes`: others are refused with a 400 */
const WIDTHS = [48, 64, 96, 128, 256, 384, 640];
const QUALITY = 75;

const optimised = (src: string, width: number) =>
  `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${QUALITY}`;

/*
 * A remote image through Next's optimiser, as `src` and `srcSet`. `next/image` gives the same, but
 * its client code (~5 KB) would load on every page.
 */
export const imageSources = (src: string) => ({
  src: optimised(src, 640),
  srcSet: WIDTHS.map(width => `${optimised(src, width)} ${width}w`).join(', ')
});
