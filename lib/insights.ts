import { parseISO, subDays } from 'date-fns';
import { DAY_NAMES } from './recurrence';
import { Habit, HabitEntry, Vacation } from './types';
import { formatDate, getActiveHabitsForDate } from './utils-habit';

// Use closed calendar days so an unfinished morning doesn't count as a miss.
export function insights(habits: Habit[], entries: HabitEntry[], today: string, vacations: Vacation[] = []) {
  const done = new Set(entries.filter(e => e.completed).map(e => e.date + ':' + e.habitId));
  const weekdays = DAY_NAMES.map(day => ({ day, total: 0, done: 0 }));
  const missed = new Map<Habit, number>();
  const weeks = Array.from({ length: 4 }, () => ({ total: 0, done: 0 }));
  const now = parseISO(today);
  for (let i = 1; i <= 28; i++) {
    const day = subDays(now, i);
    const date = formatDate(day);
    const weekday = weekdays[day.getDay()];
    const week = weeks[3 - Math.floor((i - 1) / 7)];
    for (const habit of getActiveHabitsForDate(habits, date, vacations)) {
      week.total++;
      weekday.total++;
      if (done.has(date + ':' + habit.id)) {
        week.done++;
        weekday.done++;
      } else {
        missed.set(habit, (missed.get(habit) ?? 0) + 1);
      }
    }
  }
  const rate = (data: {total: number; done: number}) => data.total ? Math.round(data.done / data.total * 100) : null;
  const best = weekdays.filter(d => d.total && d.done).sort((a,b) => b.done/b.total - a.done/a.total || b.total - a.total)[0];
  const topMiss = [...missed.entries()].sort((a,b) => b[1] - a[1])[0];
  return { best, topMiss, rates: weeks.map(rate), total: weeks.reduce((sum, w) => sum + w.total, 0) };
}
