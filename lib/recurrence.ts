import { addDays, format, parseISO } from 'date-fns';
import { PRIORITY_VALUES, type PlannedTask } from './types';

export const WEEKDAYS = [1, 2, 3, 4, 5];
export const WEEKENDS = [6, 0];
export const DAYS = [...WEEKDAYS, ...WEEKENDS];
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function repeatLabel(days?: number[]) {
  if (!days?.length || days.length === 7) return 'Daily';
  if (days.length === 5 && WEEKDAYS.every(d => days.includes(d))) return 'Weekdays';
  if (days.length === 2 && WEEKENDS.every(d => days.includes(d))) return 'Weekends';
  return DAYS.filter(d => days.includes(d)).map(d => DAY_NAMES[d]).join(', ');
}

export function scheduledOn(date: string, days?: number[]) {
  return !days?.length || days.includes(parseISO(date).getDay());
}

export function firstOccurrence(date: string, days?: number[]) {
  for (let i = 0; i < 7; i++) {
    if (scheduledOn(date, days)) return date;
    date = format(addDays(parseISO(date), 1), 'yyyy-MM-dd');
  }
  throw new Error('Select at least one valid day.');
}

export interface RecurringTaskSkip {
  date: string;
  identity: string;
  allFuture?: boolean;
  template?: PlannedTask;
  // Records without a kind are existing one-day skips or permanent stops.
  kind?: 'pause' | 'rule';
  until?: string; // Exclusive end of a pause
}

function savedTitle(task: PlannedTask & { name?: unknown }) {
  if (typeof task.title === 'string' && task.title.trim()) return task.title;
  return typeof task.name === 'string' ? task.name.trim() : '';
}

export function seriesKey(task: PlannedTask): string {
  if (task.seriesId) return task.seriesId;
  const title = savedTitle(task);
  // A display placeholder is not a shared identity for unrelated repeats.
  if (!title) return 'untitled:' + task.id;
  // Preserve matching with older tasks and their existing skips.
  const description = typeof task.description === 'string' ? task.description : '';
  return [task.habitId ?? 'standalone', title.trim().toLowerCase(), description.trim().toLowerCase()].join('::');
}

// Browser storage predates the current task schema. Repair in memory on read,
// keeping metadata and IDs intact so users can rename the task normally.
export function normalizeTask(task: PlannedTask, templateIdentity?: string): PlannedTask {
  const title = savedTitle(task);
  const description = typeof task.description === 'string' ? task.description : undefined;
  const priority = Object.prototype.hasOwnProperty.call(PRIORITY_VALUES, task.priority) ? task.priority : 'medium';
  if (title && title === task.title && description === task.description && priority === task.priority) return task;
  const normalized = { ...task, title: title || 'Untitled task', priority };
  if (description === undefined) delete normalized.description;
  if (task.recurring && !task.seriesId && (!title || templateIdentity)) {
    normalized.seriesId = templateIdentity || seriesKey(task);
  }
  return normalized;
}

export function blocksDate(record: RecurringTaskSkip, date: string) {
  if (record.kind === 'rule') return false;
  if (record.kind === 'pause') return record.date <= date && (!record.until || record.until > date);
  return record.allFuture ? record.date <= date : record.date === date;
}

export interface Schedule {
  id: string;
  task: PlannedTask;
  start: string;
  end?: string;
  paused: boolean;
}

export function listSchedules(tasks: PlannedTask[], records: RecurringTaskSkip[], date: string) {
  const schedules = new Map<string, Schedule>();
  function visit(raw: PlannedTask, templateIdentity?: string) {
    if (!raw.recurring) return;
    const task = normalizeTask(raw, templateIdentity);
    const id = seriesKey(task);
    const row = schedules.get(id);
    if (!row) {
      schedules.set(id, { id, task, start: task.date, paused: false });
      return;
    }
    if (task.date < row.start) row.start = task.date;
    // Prefer the current version or the first upcoming version.
    if (row.task.date > date ? task.date < row.task.date : task.date <= date && task.date > row.task.date) {
      row.task = task;
    }
  }
  for (const task of tasks) visit(task);
  for (const record of records) if (record.template) visit(record.template, record.identity);
  for (const record of records) {
    const row = schedules.get(record.identity);
    if (!row) continue;
    if (record.allFuture) row.end = record.date;
    if (record.kind === 'pause' && blocksDate(record, date)) row.paused = true;
  }
  return [...schedules.values()].filter(row => !row.end || row.end > date)
    .sort((a, b) => Number(a.paused) - Number(b.paused) || a.task.title.localeCompare(b.task.title));
}

// Jump over paused ranges instead of scanning every date of a long pause.
export function occurrencePreview(start: string, days: number[], records: RecurringTaskSkip[] = [], count = 5) {
  const dates: string[] = [];
  let cursor = start;
  while (dates.length < count) {
    const date = firstOccurrence(cursor, days);
    if (date.length !== 10) break;
    const exception = records.find(record => blocksDate(record, date));
    if (exception?.allFuture || (exception?.kind === 'pause' && !exception.until)) break;
    if (!exception) dates.push(date);
    cursor = exception?.until && exception.until > date ? exception.until : format(addDays(parseISO(date), 1), 'yyyy-MM-dd');
    if (cursor.length !== 10) break;
  }
  return dates;
}
