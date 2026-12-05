import { ViewTransitionProps } from 'react';

/* The props each mocked `<ViewTransition>` last rendered with, by name */
export const transitions = new Map<string, ViewTransitionProps>();

/*
 * jsdom has no view transitions, so a `<ViewTransition>` leaves no trace. For
 * `vi.mock('react', ...)`: React with one that marks its place and records its props.
 */
export const withMarkedTransitions = (react: object) => ({
  ...react,
  ViewTransition: (props: ViewTransitionProps) => {
    transitions.set(String(props.name), props);
    return <div data-transition={props.name}>{props.children}</div>;
  }
});
