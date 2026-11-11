/** Tunable rules for the "Secret 3" decision session. */
export const decision = {
  /** Each partner secretly picks at most this many places. */
  maxPicks: 3,
  /** A session nobody finishes closes itself after this long. */
  sessionTtlHours: 12,
  /** How many places a session offers to pick from. */
  candidateLimit: 12,
  /** Fewer matches than this and the filters are too tight to start. */
  minCandidates: 3,
  /** Weeks for the one-veto-each rule run Monday to Sunday in this time zone. */
  timeZone: 'Europe/Belgrade',
} as const
