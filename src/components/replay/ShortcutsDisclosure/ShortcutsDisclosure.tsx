const SHORTCUTS = [
  { keys: ['Space'], action: 'Play / pause' },
  { keys: ['←', '→'], action: 'Back / forward 10 s' },
  { keys: ['Shift', '←', '→'], action: 'Previous / next lap' },
  { keys: [',', '.'], action: 'Slower / faster' },
  { keys: ['M'], action: 'Mute / unmute sound' },
  { keys: ['Home', 'End'], action: 'Start / end (on the timeline)' },
  { keys: ['Esc'], action: 'Unpin a car' }
];

/* Said instead of the glyphs and abbreviations */
const SPOKEN: Record<string, string> = { '←': 'Left arrow', '→': 'Right arrow', Esc: 'Escape' };

const KEY_CLASS =
  'inline-flex h-6 min-w-6 items-center justify-center rounded border border-line-strong bg-panel px-1.5 num text-xs text-text';

/* The replay's keyboard shortcuts, folded away under the controls */
export const ShortcutsDisclosure = () => (
  <details className="group text-sm">
    <summary className="inline-flex h-8 cursor-pointer list-none items-center gap-2 rounded-sm text-muted transition-colors hover:text-text max-lg:scroll-mt-40 [&::-webkit-details-marker]:hidden">
      <span
        aria-hidden="true"
        className="inline-block transition-transform duration-150 ease-snap group-open:rotate-90">
        ›
      </span>
      Keyboard shortcuts
    </summary>
    <dl className="flex flex-wrap gap-x-6 gap-y-2 pt-1 pb-1">
      {SHORTCUTS.map(({ keys, action }) => (
        <div key={action} className="flex items-center gap-2">
          <dt className="flex items-center gap-1">
            {keys.map(key => (
              <kbd key={key} className={KEY_CLASS}>
                {SPOKEN[key] ? (
                  <>
                    <span aria-hidden="true">{key}</span>
                    <span className="sr-only">{SPOKEN[key]}</span>
                  </>
                ) : (
                  key
                )}
              </kbd>
            ))}
          </dt>
          <dd className="text-muted">{action}</dd>
        </div>
      ))}
    </dl>
  </details>
);
