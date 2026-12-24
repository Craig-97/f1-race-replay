import { fireEvent, render, screen } from '@testing-library/react';
import { PlacesChange } from '../PlacesChange';
import { DriverPhoto } from './DriverPhoto';

const driver = { code: 'VER', teamColour: '#4781D7', photo: 'https://media.formula1.com/ver.png' };

describe('DriverPhoto', () => {
  it('shows the code when there is no photo', () => {
    render(<DriverPhoto driver={{ ...driver, photo: null }} sizes="100px" />);
    expect(screen.getByText('VER')).toBeInTheDocument();
  });

  it('falls back to the code when the photo won’t load, and tries another driver’s', () => {
    const { container, rerender } = render(<DriverPhoto driver={driver} sizes="100px" />);
    expect(screen.queryByText('VER')).not.toBeInTheDocument();
    fireEvent.error(container.querySelector('img')!);
    expect(screen.getByText('VER')).toBeInTheDocument();

    const photo = 'https://media.formula1.com/had.png';
    rerender(<DriverPhoto driver={{ ...driver, code: 'HAD', photo }} sizes="100px" />);
    expect(container.querySelector('img')).toBeInTheDocument();
  });
});

describe('PlacesChange', () => {
  it.each([
    [3, 'Up 3 places'],
    [-1, 'Down 1 place'],
    [0, 'No change']
  ])('says %i in words', (places, words) => {
    render(<PlacesChange places={places} />);
    expect(screen.getByRole('img', { name: words })).toBeInTheDocument();
  });
});
