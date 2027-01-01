import { differenceInCalendarDays, parseISO } from 'date-fns';
import { storage } from './storage';
import { getToday } from './utils-habit';

export const BACKUP_INTERVAL = 'trackr-backup-interval';
const LAST_EXPORT = 'trackr-last-export';
const SNOOZE = 'trackr-backup-snooze';
const START = 'trackr-backup-start';
// A conservative warning threshold. Browser quotas and accounting vary.
export const WARNING_BYTES = 4 * 1024 * 1024;

export function backupStatus(today: string) {
  let bytes = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith('habit-tracker-') || key?.startsWith('trackr-')) {
      bytes += 2 * (key.length + (localStorage.getItem(key)?.length ?? 0));
    }
  }
  const last = localStorage.getItem(LAST_EXPORT);
  const interval = Number(localStorage.getItem(BACKUP_INTERVAL) ?? '7');
  const snooze = localStorage.getItem(SNOOZE);
  const hasData = ['habits', 'entries', 'planned-tasks', 'day-notes', 'recurring-task-skips']
    .some(name => (localStorage.getItem('habit-tracker-' + name)?.length ?? 0) > 2);
  let start = localStorage.getItem(START);
  if (!start && hasData && !last) {
    start = today;
    const backup = storage.exportData();
    for (const item of [...backup.habits, ...backup.plannedTasks, ...backup.dayNotes]) {
      const created = item.createdAt?.slice(0, 10);
      if (created && created < start) start = created;
    }
    try { localStorage.setItem(START, start); } catch { /* The warning still works when full. */ }
  }
  const age = differenceInCalendarDays(parseISO(today), parseISO(last ?? start ?? today));
  const due = hasData && interval > 0 && age >= interval && (!snooze || snooze < today);
  return { bytes, due, interval, last, high: bytes >= WARNING_BYTES };
}

export function setBackupInterval(value: string) {
  localStorage.setItem(BACKUP_INTERVAL, value);
  window.dispatchEvent(new Event('trackr-write'));
}

export function snoozeBackup() {
  localStorage.setItem(SNOOZE, getToday());
  window.dispatchEvent(new Event('trackr-write'));
}

export function downloadBackup() {
  const blob = new Blob([JSON.stringify(storage.exportData(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'habit-tracker-backup-' + getToday() + '.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  try { localStorage.setItem(LAST_EXPORT, getToday()); } catch { /* Keep export available at quota. */ }
  window.dispatchEvent(new Event('trackr-write'));
}
