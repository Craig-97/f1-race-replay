import { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReplayPlayer } from './ReplayPlayer';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const fetchMock = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('ReplayPlayer', () => {
  let client: QueryClient;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    client = new QueryClient();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
  });

  const renderPlayer = () =>
    render(<ReplayPlayer sessionKey={42} raceName="Test Grand Prix" header={<h1>Header</h1>} />, {
      wrapper
    });

  it('starts the timeline download with the server’s HTML', () => {
    const html = renderToString(
      <QueryClientProvider client={client}>
        <ReplayPlayer sessionKey={43} raceName="Test Grand Prix" header={<h1>Header</h1>} />
      </QueryClientProvider>
    );
    const container = document.createElement('div');
    container.innerHTML = html;

    const link = container.querySelector('link[rel="preload"]');
    expect(link).toHaveAttribute('href', '/api/replays/43');
    expect(link).toHaveAttribute('as', 'fetch');
    // Anonymous, as React writes it: the mode of the query's fetch
    expect(link).toHaveAttribute('crossorigin', '');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows the loader, then the map, paused, once the timeline arrives', async () => {
    fetchMock.mockImplementation(async () => json(sampleTimeline));
    renderPlayer();

    expect(screen.getByRole('heading', { name: 'Header' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading replay…');
    expect(await screen.findByRole('img', { name: /Track map/ })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/replays/42');
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });

  it('keeps the header and shortcuts mounted, focused and open, as the replay arrives', async () => {
    const { promise, resolve: arrive } = Promise.withResolvers<Response>();
    fetchMock.mockReturnValue(promise);
    render(
      <ReplayPlayer sessionKey={42} raceName="Test Grand Prix" header={<a href="#back">Back</a>} />,
      { wrapper }
    );
    const back = screen.getByRole('link', { name: 'Back' });
    const summary = screen.getByText('Keyboard shortcuts', { selector: 'summary' });
    await userEvent.click(summary);
    back.focus();

    arrive(json(sampleTimeline));
    await screen.findByRole('img', { name: /Track map/ });

    expect(screen.getByRole('link', { name: 'Back' })).toBe(back);
    expect(back).toHaveFocus();
    expect(screen.getByText('Keyboard shortcuts', { selector: 'summary' })).toBe(summary);
    expect(summary.closest('details')).toHaveAttribute('open');
  });

  it('plays and pauses', async () => {
    fetchMock.mockImplementation(async () => json(sampleTimeline));
    renderPlayer();

    await userEvent.click(await screen.findByRole('button', { name: 'Play' }));

    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('offers Try again after a failure, and loads on it', async () => {
    fetchMock.mockImplementationOnce(async () => json({}, 404));
    renderPlayer();

    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load this replay.');
    fetchMock.mockImplementation(async () => json(sampleTimeline));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('img', { name: /Track map/ })).toBeInTheDocument();
  });

  it('notes approximate positions', async () => {
    fetchMock.mockImplementation(async () =>
      json({ ...sampleTimeline, positionQuality: 'approximate' })
    );
    renderPlayer();

    expect(
      await screen.findByText(/Approximate positions: this race’s tracking data is limited./)
    ).toBeInTheDocument();
  });
});
