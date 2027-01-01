export type Priority = 'low' | 'medium' | 'high' | 'critical';

export interface Vacation {
  start: string;
  end: string; // Inclusive, local calendar days
}

export interface HabitGoal {
  target: number;
  unit: string;
}

export interface Habit {
  icon?: string;
  goal?: HabitGoal;
  id: string;
  name: string;
  description: string;
  priority: Priority;
  color: string;
  createdAt: string;
  archived: boolean;
  order: number;
  activeDays?: number[];         // 0=Sun, 1=Mon, ..., 6=Sat. undefined/empty = every day
  rotationGroupId?: string;      // Shared ID among habits in the same rotation group
  rotationGroupOrder?: number;   // 0-indexed position within the rotation group
  rotationGroupName?: string;    // Optional display name for the rotation group
  scheduledStart?: string;       // "HH:MM" (24h) — used when the habit has no tasks
  scheduledEnd?: string;         // "HH:MM" (24h) — used when the habit has no tasks
  url?: string;                  // URL to auto-open when habit has no tasks (extension feature)
  blockList?: string[];          // Sites to block during scheduled window (extension feature)
}

export interface HabitEntry {
  amount?: number;
  habitId: string;
  date: string; // ISO date string (YYYY-MM-DD)
  completed: boolean;
  completedAt?: string; // ISO timestamp when completed
  note?: string;
  tasks?: string[]; // Array of PlannedTask IDs linked to this habit entry
  taskPoints?: { earned: number; total: number };
  completionPercentage?: number; // 0–100 from linked tasks or the daily goal
}

export interface PlannedTask {
  id: string;
  habitId?: string; // Optional link to existing habit
  date: string; // ISO date string (YYYY-MM-DD) - target date
  title: string;
  description?: string;
  priority: Priority;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
  order: number;
  recurring?: boolean; // Repeats daily, independently of completion
  seriesId?: string; // Stable across daily copies, renames and habit changes
  repeatDays?: number[]; // Sunday = 0. Omitted for daily schedules.
  scheduledStart?: string; // "HH:MM" (24h) — start of the scheduled time window
  scheduledEnd?: string;   // "HH:MM" (24h) — end of the scheduled time window
  url?: string;            // URL to auto-open when task starts (extension feature)
  blockList?: string[];    // Wildcard patterns of sites to block during task window (extension feature)
}

export interface DayNote {
  date: string; // ISO date string (YYYY-MM-DD)
  note: string;
  createdAt: string;
}

export interface HabitStats {
  habitId: string;
  currentStreak: number;
  longestStreak: number;
  totalCompletions: number;
  completionRate: number;
}

export const PRIORITY_VALUES: Record<Priority, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 5,
};

export const PRIORITY_COLORS: Record<Priority, string> = {
  low: '#64748b',
  medium: '#3b82f6',
  high: '#f59e0b',
  critical: '#ef4444',
};

export interface YearData {
  year: number;
  habits: Habit[];
  entries: HabitEntry[];
  archivedAt: string;
}

export type ChartFormat = 'daily' | 'weekly' | 'monthly';
