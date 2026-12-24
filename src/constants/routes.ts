export const ROUTES = {
  home: '/',
  season: (year: number) => `/races/${year}`,
  race: (year: number, slug: string) => `/races/${year}/${slug}`,
  standings: (year: number) => `/races/${year}/standings`,
  driver: (year: number, code: string) => `/races/${year}/drivers/${code.toLowerCase()}`,
  // The pages of the weekend's other sessions
  racePractice1: (year: number, slug: string) => `/races/${year}/${slug}/practice-1`,
  racePractice2: (year: number, slug: string) => `/races/${year}/${slug}/practice-2`,
  racePractice3: (year: number, slug: string) => `/races/${year}/${slug}/practice-3`,
  raceSprintQualifying: (year: number, slug: string) => `/races/${year}/${slug}/sprint-qualifying`,
  raceQualifying: (year: number, slug: string) => `/races/${year}/${slug}/qualifying`,
  raceSprint: (year: number, slug: string) => `/races/${year}/${slug}/sprint`,
  // The race page's other tabs
  raceLapChart: (year: number, slug: string) => `/races/${year}/${slug}/lap-chart`,
  raceTyres: (year: number, slug: string) => `/races/${year}/${slug}/tyres`,
  raceCompare: (year: number, slug: string) => `/races/${year}/${slug}/compare`,
  raceFastestLaps: (year: number, slug: string) => `/races/${year}/${slug}/fastest-laps`,
  raceChampionship: (year: number, slug: string) => `/races/${year}/${slug}/championship`,
  replay: (year: number, slug: string) => `/races/${year}/${slug}/replay`,
  sprintReplay: (year: number, slug: string) => `/races/${year}/${slug}/sprint/replay`,
  qualifyingReplay: (year: number, slug: string) => `/races/${year}/${slug}/qualifying/replay`,
  sprintQualifyingReplay: (year: number, slug: string) =>
    `/races/${year}/${slug}/sprint-qualifying/replay`,
  // The replay timeline's route handler, fetched by the player
  replayTimeline: (sessionKey: number) => `/api/replays/${sessionKey}`,
  // A driver's quickest lap, fetched by the Compare tab
  telemetry: (sessionKey: number, driverNumber: number) =>
    `/api/telemetry/${sessionKey}/${driverNumber}`
} as const;
