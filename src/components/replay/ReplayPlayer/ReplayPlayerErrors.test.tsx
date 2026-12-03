import { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { REPLAY_VERSION } from '~/lib/replay';
import { ReplayPlayer } from './ReplayPlayer';
import { sampleTimeline } from '~/test/fixtures/replayTimeline';

const fetchMock = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('ReplayPlayer failures', () => {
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

  it('explains a 409 without retrying it, and keeps the page frame', async () => {
    fetchMock.mockImplementation(async () => json({ error: 'incomplete' }, 409));
    const { container } = renderPlayer();
    // The placeholders shimmer only while the timeline may still arrive
    expect(container.querySelector('[data-still]')).toBeNull();

    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load this replay.');
    expect(container.querySelector('[data-still]')).not.toBeNull();
    expect(screen.getByText(/isn’t complete enough to replay yet/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Header' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('says it is retrying a failed build, with no Try again until it gives up', async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 500 }));
    renderPlayer();

    expect(await screen.findByText(/Lots of people are building replays right now/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('says it can’t reach the server when the connection drops', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    renderPlayer();

    expect(await screen.findByText(/Can’t reach the server. Retrying/)).toBeVisible();
  });

  it('asks for a reload on a payload of another version, without retrying', async () => {
    fetchMock.mockImplementation(async () =>
      json({ ...sampleTimeline, version: REPLAY_VERSION + 1 })
    );
    renderPlayer();

    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load this replay.');
    expect(screen.getByText(/Reload it/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
