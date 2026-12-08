import { cn } from '~/lib/cn';
import { KEY_CLASS, SHORTCUTS, SPOKEN } from './constants';

/* The replay's keyboard shortcuts as a description list; the caller lays it out */
export const ShortcutList = ({ className }: { className?: string }) => (
  <dl className={cn('flex gap-x-6 gap-y-2', className)}>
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
);
