import { addDays, format, parseISO, startOfWeek, subWeeks } from 'date-fns';
import { calculateDailyScore, formatDate, getActiveHabitsForDate } from './utils-habit';
import type { Habit, HabitEntry, Vacation } from './types';

export function weeklyReport(habits: Habit[], entries: HabitEntry[], today: string, weeksAgo: number, vacations: Vacation[] = []) {
  const monday = subWeeks(startOfWeek(parseISO(today), { weekStartsOn: 1 }), weeksAgo);
  const active = habits.filter(h => !h.archived);
  const byDate = new Map<string, HabitEntry[]>();
  for (const entry of entries) {
    if (!byDate.has(entry.date)) byDate.set(entry.date, []);
    byDate.get(entry.date)!.push(entry);
  }
  const week = (offset: number) => {
    const start = subWeeks(monday, offset);
    return Array.from({ length: 7 }, (_, index) => {
      const day = addDays(start, index);
      const date = formatDate(day);
      const scheduled = getActiveHabitsForDate(active, date, vacations);
      const daily = byDate.get(date) ?? [];
      const done = new Set(daily.filter(e => e.completed).map(e => e.habitId));
      return { day, date, scheduled, done, score: calculateDailyScore(scheduled, daily, date) };
    });
  };
  const days = week(0);
  const elapsed = days.filter(day => day.date <= today).length;
  // Compare the same weekdays in all four weeks, including midweek reports.
  const periods = [week(3), week(2), week(1), days].map(period => period.slice(0, elapsed));
  const points = periods.map(period => Math.round(period.reduce((sum, d) => sum + d.score, 0) * 10) / 10);
  const rows = active.map(habit => {
    const rates = periods.map(period => {
      const due = period.filter(day => day.scheduled.includes(habit));
      const completed = due.filter(day => day.done.has(habit.id)).length;
      return { completed, due: due.length, percent: due.length ? Math.round(completed / due.length * 100) : null };
    });
    const current = rates[3];
    const previous = rates[2];
    const change = current.percent !== null && previous.percent !== null ? current.percent - previous.percent : null;
    return { habit, rates, current, change };
  }).filter(row => row.rates.some(rate => rate.due));
  return {
    days, elapsed, rows, points: points[3], pointChange: Math.round((points[3] - points[2]) * 10) / 10,
    total: rows.reduce((sum, row) => sum + row.current.due, 0),
    completed: rows.reduce((sum, row) => sum + row.current.completed, 0),
    weekLabels: periods.map(period => format(period[0].day, 'MMM d')),
  };
}
