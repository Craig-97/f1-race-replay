'use client';

/*
 * A script that runs as the browser parses the server's HTML, before it paints what follows. When
 * React renders it in the browser (arriving by a link) it is inert text, which React doesn't warn
 * about. The pattern from Next's "preventing flash before hydration" guide.
 */
export const InlineScript = ({ html }: { html: string }) => (
  <script
    type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
    suppressHydrationWarning
    dangerouslySetInnerHTML={{ __html: html }}
  />
);
