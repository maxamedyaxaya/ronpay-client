const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', opts);
const dayMonth = fmt({ day: 'numeric', month: 'short' });
const dayMonthYear = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
const time = fmt({ hour: '2-digit', minute: '2-digit' });

export const shortDate = (iso: string) => dayMonth.format(new Date(iso));
export const longDate = (iso: string) => dayMonthYear.format(new Date(iso));
export const timeOf = (iso: string) => time.format(new Date(iso));
export const dateTime = (iso: string) => `${dayMonthYear.format(new Date(iso))}, ${time.format(new Date(iso))}`;

/** "6 min", "2 h 05 min", "3 days" since the time. */
export function waited(iso: string, now = Date.now()) {
  const min = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (min < 60) return `${min} min`;
  if (min < 60 * 24) return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
  const d = Math.floor(min / 1440);
  return `${d} day${d === 1 ? '' : 's'}`;
}

/** "Today 14:30", "Yesterday 21:47", "3 Nov 09:40". */
export function when(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(today.getTime() - 86_400_000);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const label = same(d, today) ? 'Today' : same(d, y) ? 'Yesterday' : dayMonth.format(d);
  return `${label} ${time.format(d)}`;
}
