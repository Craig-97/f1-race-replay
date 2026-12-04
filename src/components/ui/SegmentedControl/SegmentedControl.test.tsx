import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SegmentedControl } from './SegmentedControl';

type GapMode = 'interval' | 'leader';

const OPTIONS = [
  { value: 'interval' as const, label: 'Interval' },
  { value: 'leader' as const, label: 'Leader' }
];

const GapToggle = ({ onChange }: { onChange?: (mode: GapMode) => void }) => {
  const [mode, setMode] = useState<GapMode>('interval');
  return (
    <SegmentedControl
      aria-label="Gap shown"
      value={mode}
      onValueChange={next => {
        setMode(next);
        onChange?.(next);
      }}
      options={OPTIONS}
    />
  );
};

describe('SegmentedControl', () => {
  it('is a labelled radio group with the value checked', () => {
    render(<GapToggle />);
    expect(screen.getByRole('radiogroup', { name: 'Gap shown' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Interval' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Leader' })).not.toBeChecked();
  });

  it('picks an option on click', async () => {
    const onChange = vi.fn();
    render(<GapToggle onChange={onChange} />);
    await userEvent.click(screen.getByText('Leader'));
    expect(onChange).toHaveBeenCalledWith('leader');
    expect(screen.getByRole('radio', { name: 'Leader' })).toBeChecked();
  });

  it('moves the choice with the arrow keys', async () => {
    const onChange = vi.fn();
    render(<GapToggle onChange={onChange} />);
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: 'Interval' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenCalledWith('leader');
    expect(screen.getByRole('radio', { name: 'Leader' })).toBeChecked();
  });

  it('puts the pill behind the chosen option', async () => {
    render(<GapToggle />);
    const pill = screen.getByRole('radiogroup').querySelector(':scope > [aria-hidden="true"]');
    expect(pill).toHaveStyle({ gridColumn: '1' });
    await userEvent.click(screen.getByText('Leader'));
    // The same element, moved: swapping one for another would measure the page as it unmounted
    expect(screen.getByRole('radiogroup').querySelector(':scope > [aria-hidden="true"]')).toBe(
      pill
    );
    expect(pill).toHaveStyle({ gridColumn: '2' });
  });

  it('keeps separate groups apart', async () => {
    render(
      <>
        <GapToggle />
        <GapToggle />
      </>
    );
    const [, secondLeader] = screen.getAllByRole('radio', { name: 'Leader' });
    await userEvent.click(secondLeader);
    const [firstInterval, secondInterval] = screen.getAllByRole('radio', { name: 'Interval' });
    expect(firstInterval).toBeChecked();
    expect(secondInterval).not.toBeChecked();
  });
});
