// Small date helpers. Times are local wall-clock strings "YYYY-MM-DDTHH:mm" and are treated as UTC
// for arithmetic, so the demo behaves the same in every browser time zone.

const H = 3_600_000;

export function toMs(s: string): number {
  const norm = s.length === 10 ? `${s}T00:00` : s.slice(0, 16);
  return Date.parse(`${norm}:00Z`);
}

export function fromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 16);
}

export function addHours(s: string, h: number): string {
  return fromMs(toMs(s) + h * H);
}

export function addDays(s: string, d: number): string {
  return addHours(s, d * 24);
}

export function hoursBetween(from: string, to: string): number {
  return (toMs(to) - toMs(from)) / H;
}

export function dateOnly(s: string): string {
  return s.slice(0, 10);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function fmtDate(s: string): string {
  const d = new Date(toMs(s));
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function fmtShort(s: string): string {
  const d = new Date(toMs(s));
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function fmtTime(s: string): string {
  return s.slice(11, 16);
}

export function fmtDateTime(s: string): string {
  return `${fmtShort(s)}, ${fmtTime(s)}`;
}

export function weekday(s: string): number {
  return new Date(toMs(s)).getUTCDay();
}

/** "in 3 days", "in 5 h", "2 days ago" */
export function fmtRelative(now: string, target: string): string {
  const h = hoursBetween(now, target);
  const abs = Math.abs(h);
  const txt = abs >= 48 ? `${Math.round(abs / 24)} days` : `${Math.round(abs)} h`;
  return h >= 0 ? `in ${txt}` : `${txt} ago`;
}
