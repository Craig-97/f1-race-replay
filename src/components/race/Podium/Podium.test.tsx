import { fireEvent, render, screen, within } from '@testing-library/react';
import { Podium } from './Podium';
import { sampleClassification } from '~/test/races';

describe('Podium', () => {
  it('lists the top three in finishing order with race time or gap', () => {
    render(<Podium classification={sampleClassification} />);
    const places = within(screen.getByRole('region', { name: 'Podium' })).getAllByRole('listitem');
    expect(places).toHaveLength(3);
    expect(places[0]).toHaveTextContent('Position P1');
    expect(places[0]).toHaveTextContent('Max Verstappen');
    expect(places[0]).toHaveTextContent('Red Bull Racing');
    expect(places[0]).toHaveTextContent('1:26:07.469');
    expect(places[1]).toHaveTextContent('Oscar Piastri');
    expect(places[1]).toHaveTextContent('+12.594s');
    expect(places[2]).toHaveTextContent('Lando Norris');
    expect(places[2]).toHaveTextContent('+16.572s');
  });

  it('puts P2, P1, P3 side by side on wider screens, with P1 the tallest', () => {
    render(<Podium classification={sampleClassification} />);
    const [first, second, third] = screen.getAllByRole('listitem');
    expect(first).toHaveClass('sm:order-2');
    expect(second).toHaveClass('sm:order-1');
    expect(third).toHaveClass('sm:order-3');
    expect(first.querySelector('.lg\\:h-72')).toBeInTheDocument();
  });

  it('shows each photo, or the code for a driver without one', () => {
    const photo = 'https://media.formula1.com/ver.png';
    const { container } = render(
      <Podium
        classification={sampleClassification.map((row, i) => (i ? row : { ...row, photo }))}
      />
    );
    const image = container.querySelector('img')!;
    expect(image.src).toContain(encodeURIComponent(photo));
    // Decorative: the name is beside it
    expect(image).toHaveAttribute('alt', '');
    expect(screen.getByText('PIA')).toBeInTheDocument();

    // One that won't load gives way to the code too
    fireEvent.error(image);
    expect(container.querySelector('img')).not.toBeInTheDocument();
    expect(screen.getByText('VER')).toBeInTheDocument();
  });

  it('says where each started and the places made up', () => {
    const grids = [8, 1, null];
    render(
      <Podium
        classification={sampleClassification.map((row, i) => ({ ...row, grid: grids[i] ?? null }))}
      />
    );
    const [first, second, third] = screen.getAllByRole('listitem');
    expect(first).toHaveTextContent('Started P8');
    expect(within(first).getByRole('img', { name: 'Up 7 places' })).toHaveTextContent('7');
    expect(within(second).getByRole('img', { name: 'Down 1 place' })).toHaveTextContent('1');
    expect(third).toHaveTextContent('Start place unknown');
  });
});
