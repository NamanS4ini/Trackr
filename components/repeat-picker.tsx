'use client';

import { addDays, format, parseISO } from 'date-fns';
import { DAYS, DAY_NAMES, occurrencePreview, seriesKey, repeatLabel, WEEKDAYS, WEEKENDS } from '@/lib/recurrence';
import type { PlannedTask } from '@/lib/types';
import { storage } from '@/lib/storage';
import { useHabits } from './habit-provider';
import { cn } from '@/lib/utils';

interface Props {
  date: string;
  task?: PlannedTask;
  days: number[];
  onChange: (days: number[]) => void;
}

export function RepeatPicker({ date, task, days, onChange }: Props) {
  const exceptions = task?.recurring ? storage.getRecurringTaskSkips().filter(r => r.identity === seriesKey(task)) : [];
  const { vacations } = useHabits();
  for (const vacation of vacations) {
    exceptions.push({ identity: '', kind: 'pause', date: vacation.start,
      until: format(addDays(parseISO(vacation.end), 1), 'yyyy-MM-dd') });
  }
  const upcoming = occurrencePreview(date, days, exceptions);
  return (
    <fieldset className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-900/60 p-3">
      <legend className="px-1 text-xs text-zinc-400">Repeat on</legend>
      <div className="flex flex-wrap gap-1.5">
        {[DAYS, WEEKDAYS, WEEKENDS].map(preset => {
          const label = repeatLabel(preset);
          const active = label === repeatLabel(days);
          return (
            <button key={label} type="button" aria-pressed={active} onClick={() => onChange(preset)}
              className={cn('rounded-md px-2.5 py-1.5 text-xs font-medium', active ? 'bg-blue-500/20 text-blue-300' : 'text-zinc-400 hover:bg-zinc-800')}>
              {label}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {DAYS.map(day => {
          const selected = days.includes(day);
          return (
            <button key={day} type="button" aria-pressed={selected} disabled={selected && days.length === 1}
              onClick={() => onChange(selected ? days.filter(d => d !== day) : [...days, day])}
              className={cn('min-h-9 rounded-md border text-xs font-medium', selected ? 'border-blue-500/50 bg-blue-600 text-white' : 'border-zinc-700 text-zinc-400 hover:border-zinc-400')}>
              {DAY_NAMES[day]}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        <p className="mb-2 text-xs font-medium">Next occurrences</p>
        {vacations.some(v => v.end >= date) && <p className="mb-2 text-xs text-muted-foreground">Vacation days are excluded.</p>}
        <div className="flex flex-wrap gap-1.5 text-xs">
          {upcoming.map(d => (
            <time dateTime={d} key={d} className="rounded-md bg-secondary px-2 py-1.5 text-secondary-foreground">
              {format(parseISO(d), 'EEE, MMM d')}
            </time>
          ))}
          {!upcoming.length && <span>No upcoming dates</span>}
        </div>
      </div>
    </fieldset>
  );
}
