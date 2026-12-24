import { renderToString } from 'react-dom/server';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PlacesChange } from '../PlacesChange';
import { DriverPhoto } from './DriverPhoto';

const driver = { code: 'VER', teamColour: '#4781D7', photo: 'https://media.formula1.com/ver.png' };

describe('DriverPhoto', () => {
  it('shows the code when there is no photo', () => {
    render(<DriverPhoto driver={{ ...driver, photo: null }} sizes="100px" />);
    expect(screen.getByText('VER')).toBeInTheDocument();
  });

  it('falls back when the photo failed before the page hydrated', async () => {
    const photo = <DriverPhoto driver={driver} sizes="100px" />;
    const container = document.createElement('div');
    container.innerHTML = renderToString(photo);
    const img = container.querySelector('img')!;
    // As the browser leaves an image that failed
    Object.defineProperties(img, {
      complete: { value: true },
      currentSrc: { value: img.src },
      naturalWidth: { value: 0 }
    });
    render(photo, { container, hydrate: true });
    await waitFor(() => expect(container).toHaveTextContent('VER'));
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
