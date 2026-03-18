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
