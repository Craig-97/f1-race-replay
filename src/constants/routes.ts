export const ROUTES = {
  home: '/',
  season: (year: number) => `/races/${year}`,
  race: (year: number, slug: string) => `/races/${year}/${slug}`,
  replay: (year: number, slug: string) => `/races/${year}/${slug}/replay`,
  // The replay timeline's route handler, fetched by the player
  replayTimeline: (sessionKey: number) => `/api/replays/${sessionKey}`
} as const;
