/* The winner's team colour lighting a race hero's circuit from behind */
export const TeamGlow = ({ colour = 'transparent' }: { colour?: string }) => (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute inset-0"
    style={{
      background: `radial-gradient(55% 75% at 78% 45%, color-mix(in srgb, ${colour} 16%, transparent), transparent 70%)`
    }}
  />
);
