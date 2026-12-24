/* Three sound bars, moving while a clip plays (still with reduced motion). Decorative. */
export const RadioBars = () => (
  <span aria-hidden="true" className="flex size-3 items-end gap-0.5">
    {['0ms', '-300ms', '-600ms'].map(delay => (
      <span
        key={delay}
        style={{ animationDelay: delay }}
        className="h-full flex-1 origin-bottom radio-bar rounded-xs bg-signal"
      />
    ))}
  </span>
);
