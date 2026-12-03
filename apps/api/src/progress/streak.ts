/** YYYY-MM-DD of `at` in the given IANA timezone. */
export function localDay(at: Date, timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

const shift = (day: string, delta: number): string => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
};

/** Consecutive-day streak. Still alive if the last active day was yesterday. */
export function computeStreak(days: string[], today: string): number {
  const set = new Set(days);
  let cursor = set.has(today) ? today : shift(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak++;
    cursor = shift(cursor, -1);
  }
  return streak;
}
