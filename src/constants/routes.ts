export const ROUTES = {
  home: '/',
  season: (year: number) => `/races/${year}`,
  race: (year: number, slug: string) => `/races/${year}/${slug}`,
  standings: (year: number) => `/races/${year}/standings`,
  driver: (year: number, code: string) => `/races/${year}/drivers/${code.toLowerCase()}`,
  // The race page's other tabs
  raceQualifying: (year: number, slug: string) => `/races/${year}/${slug}/qualifying`,
  raceLapChart: (year: number, slug: string) => `/races/${year}/${slug}/lap-chart`,
  raceTyres: (year: number, slug: string) => `/races/${year}/${slug}/tyres`,
  raceCompare: (year: number, slug: string) => `/races/${year}/${slug}/compare`,
  raceSprint: (year: number, slug: string) => `/races/${year}/${slug}/sprint`,
  raceFastestLaps: (year: number, slug: string) => `/races/${year}/${slug}/fastest-laps`,
  raceChampionship: (year: number, slug: string) => `/races/${year}/${slug}/championship`,
  replay: (year: number, slug: string) => `/races/${year}/${slug}/replay`,
  sprintReplay: (year: number, slug: string) => `/races/${year}/${slug}/sprint/replay`,
  // The replay timeline's route handler, fetched by the player
  replayTimeline: (sessionKey: number) => `/api/replays/${sessionKey}`,
  // A driver's quickest lap, fetched by the Compare tab
  telemetry: (sessionKey: number, driverNumber: number) =>
    `/api/telemetry/${sessionKey}/${driverNumber}`
} as const;
