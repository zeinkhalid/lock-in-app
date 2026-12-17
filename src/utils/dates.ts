import { SplitType } from '../types';

/**
 * Returns local YYYY-MM-DD string for a given Date.
 */
export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses a local YYYY-MM-DD string into a Date at local noon (safe from DST shifts).
 */
export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

/**
 * Shifts a YYYY-MM-DD key by `deltaDays`.
 */
export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return toDateKey(dt);
}

/**
 * Weekly split auto-loader:
 * Mon Upper A, Tue Lower A, Wed Rest, Thu Upper B, Fri Lower B, Sat Rest, Sun Rest
 */
export function getDefaultSplitForDate(dateKey: string): SplitType {
  const day = parseDateKey(dateKey).getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  switch (day) {
    case 1:
      return 'Upper A';
    case 2:
      return 'Lower A';
    case 4:
      return 'Upper B';
    case 5:
      return 'Lower B';
    default:
      return 'Rest';
  }
}

export function formatReadableDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function getWeekdayLabel(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString('en-US', { weekday: 'long' });
}

/**
 * Returns the Monday YYYY-MM-DD of the week containing `dateKey`.
 */
export function getMondayOfWeek(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  const jsDay = dt.getDay(); // 0=Sun..6=Sat
  const daysFromMonday = (jsDay + 6) % 7;
  dt.setDate(dt.getDate() - daysFromMonday);
  return toDateKey(dt);
}

/**
 * Returns all 7 YYYY-MM-DD dates (Mon..Sun) starting from `mondayKey`.
 */
export function getWeekDates(mondayKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => shiftDateKey(mondayKey, i));
}

/**
 * Generates an array of week columns (each 7 days, Mon..Sun) ending on the week containing `todayKey`.
 */
export function generateHeatmapWeeks(todayKey: string, numWeeks = 26): string[][] {
  const today = parseDateKey(todayKey);
  // Find Sunday of the current week (Mon=0 .. Sun=6)
  const jsDay = today.getDay(); // 0=Sun..6=Sat
  const daysFromMonday = (jsDay + 6) % 7;
  const currentWeekMonday = new Date(today);
  currentWeekMonday.setDate(today.getDate() - daysFromMonday);

  const startMonday = new Date(currentWeekMonday);
  startMonday.setDate(currentWeekMonday.getDate() - (numWeeks - 1) * 7);

  const weeks: string[][] = [];
  const cursor = new Date(startMonday);
  for (let w = 0; w < numWeeks; w++) {
    const col: string[] = [];
    for (let d = 0; d < 7; d++) {
      col.push(toDateKey(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(col);
  }
  return weeks;
}
