'use client';

import { useState } from 'react';
import { cn } from '~/lib/cn';
import { imageSources } from '~/lib/images';

interface DriverPhotoProps {
  driver: { code: string; photo: string | null; teamColour: string };
  // The width it's shown at, for the browser to pick a file: "176px"
  sizes: string;
  // Size it with height and width classes
  className?: string;
}

/*
 * F1's head-and-shoulders photo of a driver, or their code on their team colour when there is none
 * or it won't load. Decorative: the driver's name is always written beside it.
 */
export const DriverPhoto = ({ driver, sizes, className }: DriverPhotoProps) => {
  const { code, photo, teamColour } = driver;
  // The photo that failed, so another driver's gets its own try
  const [broken, setBroken] = useState<string | null>(null);

  return (
    <span aria-hidden="true" className={cn('relative block overflow-hidden', className)}>
      {photo && photo !== broken ? (
        // eslint-disable-next-line @next/next/no-img-element -- see `imageSources`
        <img
          // One that failed before hydration raised its error with nobody listening
          ref={img => {
            if (img?.complete && img.currentSrc && img.naturalWidth === 0) setBroken(photo);
          }}
          {...imageSources(photo)}
          alt=""
          sizes={sizes}
          loading="lazy"
          // After the page's own code: it's decoration
          fetchPriority="low"
          decoding="async"
          onError={() => setBroken(photo)}
          className="absolute inset-0 size-full object-contain object-bottom"
        />
      ) : (
        <span
          className="flex size-full items-center justify-center rounded-lg font-display text-2xl leading-none font-bold italic"
          style={{ backgroundColor: `color-mix(in srgb, ${teamColour} 35%, var(--color-bg))` }}>
          {code}
        </span>
      )}
    </span>
  );
};
