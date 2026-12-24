import { render, screen, within } from '@testing-library/react';
import { Classification } from './Classification';
import { sampleClassification } from '~/test/races';

describe('Classification', () => {
  it('has a row per car with the columns from the spec', () => {
    render(<Classification classification={sampleClassification} year={2025} />);
    const table = within(screen.getByRole('region', { name: 'Classification' })).getByRole('table');
    const headers = within(table)
      .getAllByRole('columnheader')
      .map(header => header.textContent);
    expect(headers).toEqual(['Pos', 'Driver', 'Team', 'Grid', 'Laps', 'Time/Gap', 'PtsPoints']);
    // A header row plus one per car
    expect(within(table).getAllByRole('row')).toHaveLength(sampleClassification.length + 1);
  });

  it('shows time, gap, laps down and why a car did not finish', () => {
    render(<Classification classification={sampleClassification} year={2025} />);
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
    render(<Classification classification={sampleClassification} year={2025} />);
    const row = screen.getByRole('rowheader', { name: /^VER ?Max Verstappen/ });
    expect(within(row).getByText('Verstappen')).toHaveAttribute('aria-hidden', 'true');
    expect(within(row).getByText('Max Verstappen')).toHaveClass('max-sm:sr-only');
    expect(within(row).getByRole('link', { name: 'Max Verstappen' })).toHaveAttribute(
      'href',
      '/races/2025/drivers/ver'
    );
  });

  it('shows the grid place and the places made up, for those who finished', () => {
    const [first, second, , , dnf] = sampleClassification;
    render(
      <Classification
        classification={[
          { ...first, grid: 8 },
          { ...second, grid: null },
          { ...dnf, grid: 5 }
        ]}
        year={2025}
      />
    );
    const grid = (code: string) =>
      screen.getByRole('rowheader', { name: new RegExp(code) }).closest('tr')!.cells[3];
    expect(grid('VER')).toHaveTextContent('8');
    expect(within(grid('VER')).getByRole('img', { name: 'Up 7 places' })).toHaveTextContent('7');
    expect(grid('PIA').textContent).toBe('–');
    expect(grid('ALB').textContent).toBe('5');
  });
});
