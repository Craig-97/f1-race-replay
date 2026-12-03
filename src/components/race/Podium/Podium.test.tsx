import { render, screen, within } from '@testing-library/react';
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

  it('puts P2, P1, P3 side by side on wider screens, with P1 raised', () => {
    render(<Podium classification={sampleClassification} />);
    const [first, second, third] = screen.getAllByRole('listitem');
    expect(first).toHaveClass('sm:order-2', 'sm:pb-16');
    expect(second).toHaveClass('sm:order-1');
    expect(third).toHaveClass('sm:order-3');
  });
});
