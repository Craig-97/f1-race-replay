const SHORTCUTS = [
  { keys: ['Space'], action: 'Play / pause' },
  { keys: ['←', '→'], action: 'Back / forward 10 s' },
  { keys: ['Shift', '←', '→'], action: 'Previous / next lap' },
  { keys: [',', '.'], action: 'Slower / faster' },
  { keys: ['Home', 'End'], action: 'Start / end (on the timeline)' }
];

/* Said instead of the arrow glyphs */
const SPOKEN: Record<string, string> = { '←': 'Left arrow', '→': 'Right arrow' };

const Key = ({ name }: { name: string }) => (
  <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-line-strong bg-panel px-1.5 num text-xs text-text">
    {SPOKEN[name] ? (
      <>
        <span aria-hidden="true">{name}</span>
        <span className="sr-only">{SPOKEN[name]}</span>
      </>
    ) : (
      name
    )}
  </kbd>
);

/* The replay's keyboard shortcuts, folded away under the controls */
export const ShortcutsDisclosure = () => (
  <details className="group text-sm">
    <summary className="inline-flex h-8 cursor-pointer list-none items-center gap-2 rounded-sm text-muted transition-colors hover:text-text [&::-webkit-details-marker]:hidden">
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
              <Key key={key} name={key} />
            ))}
          </dt>
          <dd className="text-muted">{action}</dd>
        </div>
      ))}
    </dl>
  </details>
);
