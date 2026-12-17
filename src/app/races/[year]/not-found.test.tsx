import { readFileSync } from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import SeasonNotFound from './not-found';

vi.mock('next/navigation', () => ({ useParams: () => ({ year: '2024', slug: 'not-a-race' }) }));

describe('SeasonNotFound', () => {
  it('says the page is missing and links back to the season', () => {
    render(<SeasonNotFound />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Off the racing line');
    expect(screen.getByRole('link', { name: 'All 2024 races' })).toHaveAttribute(
      'href',
      '/races/2024'
    );
  });

  // Next renders it into every page under /races/[year]: loading data here would cost each of
  // them OpenF1 requests and cap their lifetime
  it('loads no data', () => {
    expect(SeasonNotFound.constructor.name).toBe('Function');
    const source = readFileSync(path.join(import.meta.dirname, 'not-found.tsx'), 'utf8');
    expect(source).not.toMatch(/~\/lib\/data/);
  });
});
