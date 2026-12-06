import { useRouter } from 'next/navigation';

/*
 * Link props that load a page's own content, not just its App Shell, once the visitor shows
 * intent: pointer over the link, keyboard focus or a touch. For a page a transition should find
 * ready. The link keeps its default prefetch: changing its `prefetch` prop would re-attach its
 * ref, and a `motion` link would lose the hover it is in. Asking again for content still cached
 * costs nothing.
 */
export const useIntentPrefetch = (href: string | null) => {
  const router = useRouter();
  const prefetch = () => {
    if (href) router.prefetch(href, { kind: 'full' });
  };

  return { onPointerEnter: prefetch, onFocus: prefetch, onTouchStart: prefetch };
};
