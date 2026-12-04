import { Activity } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useFadingSwitch } from './useFadingSwitch';

const Switch = () => {
  const { selected, entering, select } = useFadingSwitch<'drivers' | 'teams'>('drivers');
  return (
    <button type="button" onClick={() => select('teams')}>
      {selected} / {entering ?? 'nothing'}
    </button>
  );
};

const page = (mode: 'visible' | 'hidden') => (
  <Activity mode={mode}>
    <Switch />
  </Activity>
);

describe('useFadingSwitch', () => {
  it('fades in only what has just been picked', async () => {
    render(page('visible'));
    expect(screen.getByRole('button')).toHaveTextContent('drivers / nothing');
    await userEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button')).toHaveTextContent('teams / teams');
  });

  // Next.js hides a page it navigates away from (Activity) and shows it again on the way back
  it('keeps the choice but has nothing to fade after its page was hidden', async () => {
    const { rerender } = render(page('visible'));
    await userEvent.click(screen.getByRole('button'));
    rerender(page('hidden'));
    rerender(page('visible'));
    expect(screen.getByRole('button')).toHaveTextContent('teams / nothing');
  });
});
