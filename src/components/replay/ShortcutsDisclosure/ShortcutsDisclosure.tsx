import { ShortcutList } from '../ShortcutList';

/* The replay's keyboard shortcuts, folded away under the controls (phones and up to `lg`) */
export const ShortcutsDisclosure = ({ qualifying }: { qualifying?: boolean }) => (
  <details className="group text-sm">
    <summary className="inline-flex h-8 cursor-pointer list-none items-center gap-2 rounded-sm text-muted transition-colors hover:text-text max-lg:scroll-mt-40 [&::-webkit-details-marker]:hidden">
      <span
        aria-hidden="true"
        className="inline-block transition-transform duration-150 ease-snap group-open:rotate-90">
        ›
      </span>
      Keyboard shortcuts
    </summary>
    <ShortcutList className="flex-wrap pt-1 pb-1" qualifying={qualifying} />
  </details>
);
