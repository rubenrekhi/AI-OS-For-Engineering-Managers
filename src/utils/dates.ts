// Returns the Monday 00:00:00 UTC → Sunday 23:59:59 UTC bounds for the week
// containing the given date.
export function getWeekBounds(date: Date): { start: Date; end: Date } {
  const d = new Date(date);
  const day = d.getUTCDay(); // 0=Sun, 1=Mon ... 6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() + diffToMonday);
  monday.setUTCHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  sunday.setUTCHours(23, 59, 59, 999);
  return { start: monday, end: sunday };
}

// Counts weekdays (Mon–Fri) between two dates, inclusive of partial days.
// Both dates are treated as UTC.
export function countWeekdays(start: Date, end: Date): number {
  let count = 0;
  const d = new Date(start);
  d.setUTCHours(0, 0, 0, 0);
  const endMs = end.getTime();
  while (d.getTime() <= endMs) {
    const day = d.getUTCDay();
    if (day >= 1 && day <= 5) count++;
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return count;
}

// Returns the Mon–Sun bounds for last week (7 days before the current week).
export function getLastWeekBounds(): { start: Date; end: Date } {
  const lastWeek = new Date();
  lastWeek.setUTCDate(lastWeek.getUTCDate() - 7);
  return getWeekBounds(lastWeek);
}

// Returns "YYYY-MM-DD" for a given Date (UTC).
export function toUTCDateString(d: Date): string {
  return d.toISOString().split('T')[0];
}

// Returns midnight-to-23:59:59.999 UTC bounds for the given "YYYY-MM-DD" string.
export function getDayUTCBounds(dateStr: string): { start: Date; end: Date } {
  const start = new Date(`${dateStr}T00:00:00.000Z`);
  const end = new Date(`${dateStr}T23:59:59.999Z`);
  return { start, end };
}

// Returns the date strings to upsert on each 15-min sync.
// - Always includes today.
// - Also includes yesterday on non-Mondays (the 48h data window always covers it),
//   so a day is never stuck at 0 if the first sync ran before engineers worked.
//   Monday is excluded because yesterday would be Sunday (last week).
export function getDaysToUpdate(now: Date): string[] {
  const today = toUTCDateString(now);
  const isMonday = now.getUTCDay() === 1;

  if (!isMonday) {
    const yesterday = new Date(now);
    yesterday.setUTCDate(now.getUTCDate() - 1);
    return [toUTCDateString(yesterday), today];
  }
  return [today];
}

// Returns "YYYY-MM-DD" strings for Mon–Fri of the week containing the given Monday.
export function getWeekdaysUTC(monday: Date): string[] {
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + i);
    return toUTCDateString(d);
  });
}
