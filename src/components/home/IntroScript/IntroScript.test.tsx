import { renderToString } from 'react-dom/server';
import { IntroScript } from './IntroScript';
import { INTRO_SCRIPT } from './script';

const run = ({ reduce = false } = {}) => {
  vi.stubGlobal('matchMedia', () => ({ matches: reduce }));
  new Function(INTRO_SCRIPT)();
  return document.documentElement.dataset.intro;
};

describe('IntroScript', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    sessionStorage.clear();
    delete document.documentElement.dataset.intro;
  });

  it('puts the script in the server’s HTML', () => {
    expect(renderToString(<IntroScript />)).toContain(INTRO_SCRIPT);
  });

  it('starts the intro once per tab session', () => {
    expect(run()).toBe('play');

    delete document.documentElement.dataset.intro;
    expect(run()).toBeUndefined();
  });

  it('does nothing with reduced motion', () => {
    expect(run({ reduce: true })).toBeUndefined();
    expect(sessionStorage.getItem('intro-played')).toBeNull();
  });

  it.each(['getItem', 'setItem'] as const)('skips the intro quietly when %s throws', method => {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    expect(run()).toBeUndefined();
  });
});
