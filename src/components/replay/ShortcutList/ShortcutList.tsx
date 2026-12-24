import { cn } from '~/lib/cn';
import { KEY_CLASS, shortcutsFor, SPOKEN } from './constants';

interface ShortcutListProps {
  className?: string;
  /* The replay of a qualifying session, not a race */
  qualifying?: boolean;
}

/* The replay's keyboard shortcuts as a description list; the caller lays it out */
export const ShortcutList = ({ className, qualifying = false }: ShortcutListProps) => (
  <dl className={cn('flex gap-x-6 gap-y-2', className)}>
    {shortcutsFor(qualifying).map(({ keys, action }) => (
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
