import { format, startOfWeek, endOfWeek, eachDayOfInterval, subDays, parseISO, addDays } from 'date-fns';
import { Vacation, Habit, HabitEntry, HabitStats, PRIORITY_VALUES, PlannedTask } from './types';

export function formatDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function getToday(): string {
  return formatDate(new Date());
}

export function getWeekDates(date: Date = new Date()): string[] {
  const start = startOfWeek(date, { weekStartsOn: 1 }); // Monday
  const end = endOfWeek(date, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start, end });
  return days.map(formatDate);
}

export function getLast30Days(): string[] {
  const today = new Date();
  const days: string[] = [];
  for (let i = 29; i >= 0; i--) {
    days.push(formatDate(subDays(today, i)));
  }
  return days;
}

export function calculateStreak(entries: HabitEntry[], scheduledDates?: string[]): { current: number; longest: number } {
  const today = getToday();
  const completed = new Set(entries.filter(e => e.completed && e.date <= today).map(e => e.date));
  if (!completed.size) return { current: 0, longest: 0 };

  // Use calendar days instead of elapsed hours, including across daylight saving.
  const dates = scheduledDates ?? eachDayOfInterval({
    start: parseISO([...completed].sort()[0]), end: new Date(),
  }).map(formatDate);

  let current = 0;
  let longest = 0;
  for (const date of dates) {
    if (completed.has(date)) {
      current++;
      longest = Math.max(longest, current);
    } else if (date !== today) {
      // Today's scheduled habit can still be completed.
      current = 0;
    }
  }
  return { current, longest };
}

export function calculateHabitStats(habit: Habit, entries: HabitEntry[], habits: Habit[] = [habit], vacations: Vacation[] = []): HabitStats {
  const habitEntries = entries.filter(e => e.habitId === habit.id);
  const created = parseISO(habit.createdAt.slice(0, 10));
  const now = new Date();
  const dates = created <= now ? eachDayOfInterval({ start: created, end: now })
    .map(formatDate)
    .filter(date => !onVacation(vacations, date) && isHabitActiveOnDate(habit, date, habits)) : [];
  const completed = new Set(habitEntries.filter(e => e.completed).map(e => e.date));
  const streaks = calculateStreak(habitEntries, dates);
  const scheduledCompletions = dates.filter(date => completed.has(date)).length;

  return {
    habitId: habit.id,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    totalCompletions: completed.size,
    completionRate: dates.length ? Math.round(scheduledCompletions / dates.length * 100) : 0,
  };
}

export function calculateDailyScore(habits: Habit[], entries: HabitEntry[], date: string): number {
  const dateEntries = entries.filter((e) => e.date === date);
  let score = 0;
  
  dateEntries.forEach((entry) => {
    const habit = habits.find((h) => h.id === entry.habitId);
    if (habit) {
      const completionPercentage = entry.completionPercentage ?? 100;
      // Only count if:
      // 1. Habit is fully completed (completed=true), OR
      // 2. Has partial task completion (completionPercentage < 100 means tasks are in progress)
      if (entry.completed || (completionPercentage > 0 && completionPercentage < 100)) {
        score += (PRIORITY_VALUES[habit.priority] * completionPercentage) / 100;
      }
    }
  });

  return Math.round(score * 10) / 10; // Round to 1 decimal place
}

export function calculateHabitCompletionPercentage(habitId: string, date: string, tasks: PlannedTask[]): number {
  const habitTasks = tasks.filter(t => t.habitId === habitId && t.date === date);
  if (habitTasks.length === 0) return 100;
  
  const completedTasks = habitTasks.filter(t => t.completed).length;
  return Math.round((completedTasks / habitTasks.length) * 100);
}

export function getTomorrow(): string {
  return formatDate(addDays(new Date(), 1));
}

export function calculateTaskWeightage(
  task: PlannedTask,
  habit: Habit | undefined,
  allTasksForHabit: PlannedTask[]
): number {
  if (!habit) return 0; // Standalone tasks have no weightage
  
  const habitPoints = PRIORITY_VALUES[habit.priority];
  const taskPriorityMultiplier = PRIORITY_VALUES[task.priority];
  const numberOfTasks = allTasksForHabit.length;
  
  if (numberOfTasks === 0) return 0;
  
  // Calculate: (HabitPriority * TaskPriority) / TotalTasks
  // This ensures higher priority tasks within a habit are worth more
  return (habitPoints * taskPriorityMultiplier) / numberOfTasks;
}

export function getHeatmapData(habits: Habit[], entries: HabitEntry[], days: number = 90) {
  const dates = [];
  const today = new Date();
  
  for (let i = days - 1; i >= 0; i--) {
    const date = formatDate(subDays(today, i));
    const score = calculateDailyScore(habits, entries, date);
    dates.push({ date, score });
  }
  
  return dates;
}

export function getYearHeatmapData(habits: Habit[], entries: HabitEntry[], year: number) {
  const dates = [];
  const startOfYear = new Date(year, 0, 1);
  const endOfYear = new Date(year, 11, 31);
  const today = new Date();
  
  // If it's the current year, only go up to today
  const endDate = year === today.getFullYear() ? today : endOfYear;
  
  const totalDays = Math.floor((endDate.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  
  for (let i = 0; i < totalDays; i++) {
    const currentDate = new Date(year, 0, 1 + i);
    const date = formatDate(currentDate);
    const score = calculateDailyScore(habits, entries, date);
    dates.push({ 
      date, 
      score,
      month: currentDate.getMonth(),
      dayOfWeek: currentDate.getDay(),
    });
  }
  
  return dates;
}

export function getWeeklyScores(habits: Habit[], entries: HabitEntry[], weeks: number = 12) {
  const data = [];
  const today = new Date();
  
  for (let i = weeks - 1; i >= 0; i--) {
    const weekEnd = subDays(today, i * 7);
    const weekStart = subDays(weekEnd, 6);
    const weekDates = eachDayOfInterval({ start: weekStart, end: weekEnd }).map(formatDate);
    
    let weekScore = 0;
    weekDates.forEach((date) => {
      weekScore += calculateDailyScore(habits, entries, date);
    });
    
    data.push({
      week: `Week ${weeks - i}`,
      score: weekScore,
      date: format(weekStart, 'MMM dd'),
    });
  }
  
  return data;
}

export function getDailyScores(habits: Habit[], entries: HabitEntry[], days: number = 30) {
  const data = [];
  const today = new Date();
  
  for (let i = days - 1; i >= 0; i--) {
    const date = subDays(today, i);
    const dateStr = formatDate(date);
    const score = calculateDailyScore(habits, entries, dateStr);
    
    data.push({
      date: format(date, 'MMM dd'),
      score: score,
    });
  }
  
  return data;
}

export function getMonthlyScores(habits: Habit[], entries: HabitEntry[], months: number = 12) {
  const data = [];
  const today = new Date();
  
  for (let i = months - 1; i >= 0; i--) {
    const monthDate = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const monthStart = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
    const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0);
    
    // If it's the current month, only count up to today
    const endDate = i === 0 ? today : monthEnd;
    
    const monthDates = eachDayOfInterval({ start: monthStart, end: endDate }).map(formatDate);
    
    let monthScore = 0;
    monthDates.forEach((date) => {
      monthScore += calculateDailyScore(habits, entries, date);
    });
    
    data.push({
      month: format(monthDate, 'MMM yyyy'),
      score: monthScore,
      date: format(monthDate, 'MMM yyyy'),
    });
  }
  
  return data;
}

export function getHabitCompletionData(habits: Habit[], entries: HabitEntry[], days: number = 30) {
  const today = new Date();
  const dates: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    dates.push(formatDate(subDays(today, i)));
  }
  
  return habits.map((habit) => {
    const completions = dates.filter((date) => {
      const entry = entries.find((e) => e.habitId === habit.id && e.date === date);
      return entry?.completed;
    }).length;
    
    return {
      name: habit.name,
      completions,
      priority: habit.priority,
      color: habit.color,
    };
  });
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export function getNextOrder(habits: Habit[]): number {
  if (habits.length === 0) return 0;
  return Math.max(...habits.map(h => h.order || 0)) + 1;
}

// --- Scheduling & Rotation Helpers ---

/**
 * Returns the number of days since Unix epoch (1970-01-01) for a YYYY-MM-DD string.
 * Uses UTC to avoid timezone issues.
 */
export function getDaysSinceEpoch(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

/**
 * Determines the rotation index (0-based) for a given date within a group of `groupSize`.
 * If `activeDays` is provided, the counter only advances on active days so the
 * rotation skips non-active days entirely.
 */
export function getRotationIndex(dateStr: string, groupSize: number, activeDays?: number[]): number {
  if (groupSize <= 1) return 0;

  const daysSinceEpoch = getDaysSinceEpoch(dateStr);

  if (!activeDays || activeDays.length === 0 || activeDays.length === 7) {
    // Every day is active — simple modulo
    return ((daysSinceEpoch % groupSize) + groupSize) % groupSize;
  }

  // Count how many active days have occurred from epoch (day 0) to this day (inclusive).
  // Epoch (1970-01-01) was a Thursday (getDay() === 4).
  const EPOCH_DOW = 4; // Thursday

  const fullWeeks = Math.floor(daysSinceEpoch / 7);
  const remainder = daysSinceEpoch % 7;
  const activeDaysPerWeek = activeDays.length;

  let count = fullWeeks * activeDaysPerWeek;

  // Count active days in the partial week (day 0 through remainder)
  for (let i = 0; i <= remainder; i++) {
    const dow = (EPOCH_DOW + i) % 7;
    if (activeDays.includes(dow)) {
      count++;
    }
  }

  // count is 1-based (first active day = 1), convert to 0-based
  return count > 0 ? (count - 1) % groupSize : 0;
}

/**
 * Checks whether a habit should be shown on a given date,
 * considering both its day-of-week filter and rotation group membership.
 */
export function isHabitActiveOnDate(habit: Habit, dateStr: string, allHabits: Habit[]): boolean {
  // 1. Day-of-week filter
  if (habit.activeDays && habit.activeDays.length > 0 && habit.activeDays.length < 7) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dayOfWeek = new Date(y, m - 1, d).getDay(); // 0=Sun … 6=Sat
    if (!habit.activeDays.includes(dayOfWeek)) {
      return false;
    }
  }

  // 2. Rotation group filter
  if (habit.rotationGroupId) {
    const groupHabits = allHabits
      .filter(h => h.rotationGroupId === habit.rotationGroupId && !h.archived)
      .sort((a, b) => (a.rotationGroupOrder ?? 0) - (b.rotationGroupOrder ?? 0));

    if (groupHabits.length > 1) {
      // Use this habit's activeDays for the rotation counter (all members should share the same schedule)
      const rotIdx = getRotationIndex(dateStr, groupHabits.length, habit.activeDays);
      return groupHabits[rotIdx]?.id === habit.id;
    }
  }

  return true;
}

/**
 * Returns only the habits that should be visible on a given date
 * (respects day-of-week filter and rotation groups).
 */
export function getActiveHabitsForDate(habits: Habit[], dateStr: string, vacations: Vacation[] = []): Habit[] {
  if (onVacation(vacations, dateStr)) return [];
  return habits.filter(h => !h.archived && h.createdAt.slice(0, 10) <= dateStr && isHabitActiveOnDate(h, dateStr, habits));
}

export function onVacation(vacations: Vacation[], date: string) {
  return vacations.some(v => v.start <= date && date <= v.end);
}

export function todayProgress(habits: Habit[], entries: HabitEntry[], date: string, vacations: Vacation[]) {
  const due = getActiveHabitsForDate(habits, date, vacations);
  const score = calculateDailyScore(due, entries, date);
  const max = due.reduce((total, h) => total + PRIORITY_VALUES[h.priority], 0);
  const done = due.filter(h => entries.some(e => e.date === date && e.completed && e.habitId === h.id)).length;
  return { due, score, done, percent: max ? Math.round(score / max * 100) : 0 };
}

export function dailyStreaks(habits: Habit[], entries: HabitEntry[], today: string, vacations: Vacation[]) {
  const active = habits.filter(h => !h.archived);
  let perfect = 0, any = 0;
  if (!active.length || !entries.length) return { perfect, any };
  const first = active.map(h => h.createdAt.slice(0, 10)).sort()[0];
  let perfectOpen = true, anyOpen = true;
  const grouped = new Map<string, HabitEntry[]>();
  for (const e of entries) {
    if (!grouped.has(e.date)) grouped.set(e.date, []);
    grouped.get(e.date)!.push(e);
  }
  for (let day = parseISO(today); perfectOpen || anyOpen; day = subDays(day, 1)) {
    const date = formatDate(day);
    if (date < first || day.getFullYear() < 1) break;
    const { due, score, done } = todayProgress(active, grouped.get(date) ?? [], date, vacations);
    if (!due.length) continue;
    if (perfectOpen && done === due.length) perfect++;
    else if (date !== today) perfectOpen = false;
    if (anyOpen && score > 0) any++;
    else if (date !== today) anyOpen = false;
  }
  return { perfect, any };
}
