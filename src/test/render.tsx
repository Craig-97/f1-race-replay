import { ComponentType, ReactNode } from 'react';
// The real Testing Library: `@testing-library/react` itself resolves to this file in tests
import { render as rtlRender, RenderOptions } from '@testing-library/react/dist/index.js';
import { domAnimation, LazyMotion } from 'motion/react';

export * from '@testing-library/react/dist/index.js';

const Passthrough = ({ children }: { children: ReactNode }) => children;

/*
 * Testing Library's `render`, inside the root provider's LazyMotion as every page is: `m` elements
 * need it to animate. Not its MotionConfig: tests choose reduced motion by mocking
 * `useReducedMotion` or wrapping their own MotionConfig.
 */
export const render = (ui: ReactNode, options: RenderOptions = {}) => {
  const Wrapper: ComponentType<{ children: ReactNode }> = options.wrapper ?? Passthrough;
  return rtlRender(ui, {
    ...options,
    wrapper: ({ children }: { children: ReactNode }) => (
      <LazyMotion features={domAnimation} strict>
        <Wrapper>{children}</Wrapper>
      </LazyMotion>
    )
  });
};
