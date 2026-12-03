import { render, screen, within } from '@testing-library/react';
import { Classification } from './Classification';
import { sampleClassification } from '~/test/races';

describe('Classification', () => {
  it('has a row per car with the columns from the spec', () => {
    render(<Classification classification={sampleClassification} />);
    const table = within(screen.getByRole('region', { name: 'Classification' })).getByRole('table');
    const headers = within(table)
      .getAllByRole('columnheader')
      .map(header => header.textContent);
    expect(headers).toEqual(['Pos', 'Driver', 'Team', 'Laps', 'Time/Gap', 'PtsPoints']);
    // A header row plus one per car
    expect(within(table).getAllByRole('row')).toHaveLength(sampleClassification.length + 1);
  });

  it('shows time, gap, laps down and why a car did not finish', () => {
    render(<Classification classification={sampleClassification} />);
    const row = (code: string) => screen.getByRole('rowheader', { name: new RegExp(code) });
    const cells = (code: string) => row(code).closest('tr')!.textContent;
    expect(cells('VER')).toContain('1:26:07.469');
    expect(cells('PIA')).toContain('+12.594s');
    expect(cells('GAS')).toContain('+1 Lap');
    expect(cells('ALB')).toContain('DNF');
    expect(cells('STR')).toContain('DNS');
    expect(cells('HUL')).toContain('DSQ');
    // Unclassified cars have no position
    expect(cells('ALB')).toMatch(/^—/);
  });

  it('shows the surname at 375px and keeps the full name for screen readers', () => {
    render(<Classification classification={sampleClassification} />);
    const row = screen.getByRole('rowheader', { name: /^VER ?Max Verstappen$/ });
    expect(within(row).getByText('Verstappen')).toHaveAttribute('aria-hidden', 'true');
    expect(within(row).getByText('Max Verstappen')).toHaveClass('max-sm:sr-only');
  });
});
