import {
  Habit,
  Vacation,
  HabitEntry,
  DayNote,
  PlannedTask,
  YearData,
} from "./types";
import { isMatch } from "date-fns";
import { generateId, getToday, onVacation, taskProgress } from "./utils-habit";
import { blocksDate, firstOccurrence, isTaskDate, listSchedules, normalizeTask, RecurringTaskSkip, scheduledOn, seriesKey } from "./recurrence";

const VACATIONS_KEY = "habit-tracker-vacations";
const HABITS_KEY = "habit-tracker-habits";
const ENTRIES_KEY = "habit-tracker-entries";
const DAY_NOTES_KEY = "habit-tracker-day-notes";
const PLANNED_TASKS_KEY = "habit-tracker-planned-tasks";
const RECURRING_TASK_SKIPS_KEY = "habit-tracker-recurring-task-skips";

let notificationPending = false;
function persist(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    if (error instanceof DOMException && error.name === "QuotaExceededError") {
      window.dispatchEvent(new Event("trackr-quota"));
    }
    throw error;
  }
  if (typeof window.dispatchEvent === "function" && !notificationPending) {
    notificationPending = true;
    queueMicrotask(() => {
      notificationPending = false;
      window.dispatchEvent(new Event("trackr-write"));
    });
  }
}

function tasksForDate(
  tasks: PlannedTask[],
  skips: RecurringTaskSkip[],
  date: string,
): PlannedTask[] {
  const current = tasks.filter(t => t.date === date);
  if (onVacation(storage.getVacations(), date)) {
    return current.filter(t => !t.recurring || t.completed).sort((a,b) => a.order - b.order);
  }
  const latest = new Map<string, PlannedTask>();
  const excluded = new Set(current.filter(t => t.recurring).map(seriesKey));

  // ISO calendar dates sort chronologically. Only materialize the requested
  // day, even when the user jumps across years or browses out of order.
  function consider(task: PlannedTask) {
    if (!task.recurring || !isTaskDate(task.date) || task.date > date) return;
    const id = seriesKey(task);
    const previous = latest.get(id);
    if (!previous || previous.date <= task.date) latest.set(id, task);
  }
  tasks.forEach(consider);
  for (const skip of skips) {
    if (blocksDate(skip, date)) {
      excluded.add(skip.identity);
    }
    if (skip.template) consider(skip.template);
  }

  let order = current.reduce((max, task) => Math.max(max, task.order), -1);
  for (const [seriesId, task] of latest) {
    if (excluded.has(seriesId) || !scheduledOn(date, task.repeatDays)) continue;
    const copy: PlannedTask = {
      ...task,
      id: generateId(),
      seriesId,
      date,
      completed: false,
      createdAt: new Date().toISOString(),
      order: ++order,
    };
    delete copy.completedAt;
    tasks.push(copy);
    current.push(copy);
  }
  return current.sort((a, b) => a.order - b.order);
}

function recordException(task: PlannedTask, allFuture: boolean) {
  const identity = seriesKey(task);
  const skips = storage.getRecurringTaskSkips().filter(skip =>
    skip.identity !== identity || (allFuture ? skip.date < task.date : !!skip.kind || skip.date !== task.date)
  );
  skips.push(allFuture
    ? { identity, date: task.date, allFuture: true }
    : { identity, date: task.date, template: task });
  storage.saveRecurringTaskSkips(skips);
}

function readEntries(): HabitEntry[] {
  return JSON.parse(localStorage.getItem(ENTRIES_KEY) ?? '[]');
}

// Rebuild saved task scores on read for older entries and browser extension edits.
// Writes also include the old links so removing the last task restores the goal.
function applyTaskProgress(
  entries: HabitEntry[], tasks: PlannedTask[], habits: Habit[],
  affected?: Pick<PlannedTask, "habitId" | "date">[],
) {
  const groups = new Map<string, { habitId: string; date: string; tasks: PlannedTask[] }>();
  const byId = new Map(habits.map(h => [h.id, h]));
  for (const { habitId, date } of affected ?? tasks) {
    if (!habitId || (!affected && !byId.has(habitId)) || !isTaskDate(date)) continue;
    const key = `${date}:${habitId}`;
    if (!groups.has(key)) groups.set(key, { habitId, date, tasks: [] });
  }
  if (!groups.size) return entries;
  for (const task of tasks) {
    if (task.habitId) groups.get(`${task.date}:${task.habitId}`)?.tasks.push(task);
  }

  const vacations = storage.getVacations();
  const today = getToday();
  const existing = new Map(entries.map(e => [`${e.date}:${e.habitId}`, e]));
  for (const [key, { habitId, date, tasks: linked }] of groups) {
    if (onVacation(vacations, date)) continue;
    const previous = existing.get(key);
    if (!previous && !linked.length) continue;
    // Recovery can move unfinished work without changing an earlier day's score.
    if (!affected && previous?.taskPoints && date < today && (previous.tasks?.length ?? 0) > linked.length) continue;
    const entry: HabitEntry = previous ?? { habitId, date, completed: false };
    if (linked.length) {
      const { earned, total, percent, completed } = taskProgress(linked);
      entry.taskPoints = { earned, total };
      entry.completionPercentage = percent;
      entry.completed = completed;
    } else {
      delete entry.taskPoints;
      const goal = byId.get(habitId)?.goal;
      const amount = entry.amount ?? 0;
      entry.completionPercentage = goal ? Math.min(100, amount / goal.target * 100) : 0;
      entry.completed = !!goal && amount >= goal.target;
    }
    entry.tasks = linked.map(t => t.id);
    if (!entry.completed) delete entry.completedAt;
    else if (!entry.completedAt) {
      entry.completedAt = linked.map(t => t.completedAt).filter(Boolean).sort().pop()
        ?? (affected ? new Date().toISOString() : undefined);
    }
    if (!previous) entries.push(entry);
  }
  return entries;
}

function refreshHabitProgress(tasks: PlannedTask[], affected: Pick<PlannedTask, "habitId" | "date">[]) {
  if (affected.some(t => t.habitId)) {
    storage.saveEntries(applyTaskProgress(readEntries(), tasks, storage.getHabits(), affected));
  }
}

interface Backup {
  vacations?: Vacation[];
  habits: Habit[];
  entries: HabitEntry[];
  plannedTasks?: PlannedTask[];
  recurringTaskSkips?: RecurringTaskSkip[];
  dayNotes?: DayNote[];
}

function archivePastYears(habits: Habit[], entries: HabitEntry[], overwrite = false) {
  const currentYear = new Date().getFullYear();
  const archived = new Set(storage.getArchivedYears());
  const byYear = new Map<number, HabitEntry[]>();
  for (const entry of entries) {
    const year = Number(entry.date.slice(0, 4));
    if (!year || year >= currentYear) continue;
    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year)!.push(entry);
  }
  for (const [year, yearEntries] of byYear) {
    if (!overwrite && archived.has(year) && storage.getYearData(year)) continue;
    const snapshot: YearData = {
      year,
      habits: habits.filter(h => Number(h.createdAt.slice(0, 4)) <= year),
      entries: yearEntries,
      archivedAt: new Date().toISOString(),
    };
    persist(`habit-tracker-year-${year}`, JSON.stringify(snapshot));
    archived.add(year);
  }
  if (byYear.size) {
    persist("habit-tracker-archived-years", JSON.stringify([...archived].sort((a, b) => b - a)));
  }
}

export const storage = {
  getVacations: (): Vacation[] => typeof window === 'undefined' ? [] :
    JSON.parse(localStorage.getItem(VACATIONS_KEY) ?? '[]'),

  saveVacations: (ranges: Vacation[]) => {
    if (!Array.isArray(ranges) || ranges.some(v => !isMatch(v.start, "yyyy-MM-dd") || !isMatch(v.end, "yyyy-MM-dd") || !/^\d{4}-\d{2}-\d{2}$/.test(v.start) || !/^\d{4}-\d{2}-\d{2}$/.test(v.end) || v.end < v.start)) {
      throw new Error('Invalid vacation dates');
    }
    persist(VACATIONS_KEY, JSON.stringify(ranges));
  },

  setAmount: (habitId: string, date: string, amount: number) => {
    const goal = storage.getHabits().find(h => h.id === habitId)?.goal;
    if (!goal || !Number.isFinite(amount) || amount < 0 || onVacation(storage.getVacations(), date)) return;
    if (storage.previewDay(date).some(t => t.habitId === habitId)) return;
    const entries = readEntries();
    const previous = entries.find(e => e.date === date && e.habitId === habitId);
    const completed = amount >= goal.target;
    const entry = {
      habitId, date, amount, completed,
      completedAt: completed ? previous?.completedAt ?? new Date().toISOString() : undefined,
      completionPercentage: Math.min(100, amount / goal.target * 100),
    };
    if (previous) Object.assign(previous, entry);
    else entries.push(entry);
    storage.saveEntries(entries);
  },

  // Habits
  getHabits: (): Habit[] => {
    if (typeof window === "undefined") return [];
    const data = localStorage.getItem(HABITS_KEY);
    return data ? JSON.parse(data) : [];
  },

  saveHabits: (habits: Habit[]): void => {
    if (typeof window === "undefined") return;
    persist(HABITS_KEY, JSON.stringify(habits));
  },

  addHabit: (habit: Habit): void => {
    const habits = storage.getHabits();
    habits.push(habit);
    storage.saveHabits(habits);
  },

  updateHabit: (id: string, updates: Partial<Habit>): void => {
    const habits = storage.getHabits();
    const index = habits.findIndex((h) => h.id === id);
    if (index !== -1) {
      const oldGoal = habits[index].goal;
      habits[index] = { ...habits[index], ...updates };
      storage.saveHabits(habits);
      const goal = habits[index].goal;
      if (JSON.stringify(oldGoal) !== JSON.stringify(goal)) {
        const date = getToday();
        const entry = storage.getEntriesForDate(date).find(e => e.habitId === id);
        if (entry && !goal) {
          storage.saveEntries(storage.getEntries().map(e => e.date === date && e.habitId === id
            ? { ...e, amount: undefined, completionPercentage: e.taskPoints ? e.completionPercentage : e.completed ? 100 : 0 }
            : e));
        } else if (entry && goal && !entry.taskPoints) {
          storage.setAmount(id, date, entry.amount ?? (entry.completed ? goal.target : 0));
        }
      }
    }
  },

  deleteHabit: (id: string): void => {
    const habits = storage.getHabits();
    const filtered = habits.filter((h) => h.id !== id);
    storage.saveHabits(filtered);

    // Also delete all entries for this habit
    const entries = storage.getEntries();
    const filteredEntries = entries.filter((e) => e.habitId !== id);
    storage.saveEntries(filteredEntries);
  },

  reorderHabits: (habitIds: string[]): void => {
    const habits = storage.getHabits();
    const reordered = habitIds
      .map((id, index) => {
        const habit = habits.find((h) => h.id === id);
        if (habit) {
          return { ...habit, order: index };
        }
        return null;
      })
      .filter(Boolean) as Habit[];

    // Add any habits that weren't in the reorder list
    const missingHabits = habits.filter((h) => !habitIds.includes(h.id));
    missingHabits.forEach((h, i) => {
      reordered.push({ ...h, order: habitIds.length + i });
    });

    storage.saveHabits(reordered);
  },

  // Entries
  getEntries: (previewDate?: string): HabitEntry[] => {
    if (typeof window === "undefined") return [];
    const tasks = storage.getPlannedTasks();
    // Include today's pending repeats on the dashboard before Track or Plan opens.
    if (previewDate) tasksForDate(tasks, storage.getRecurringTaskSkips(), previewDate);
    return applyTaskProgress(readEntries(), tasks, storage.getHabits());
  },

  saveEntries: (entries: HabitEntry[]): void => {
    if (typeof window === "undefined") return;
    persist(ENTRIES_KEY, JSON.stringify(entries));
  },

  getEntriesForDate: (date: string): HabitEntry[] => {
    const entries = storage.getEntries();
    return entries.filter((e) => e.date === date);
  },

  getEntriesForHabit: (habitId: string): HabitEntry[] => {
    const entries = storage.getEntries();
    return entries.filter((e) => e.habitId === habitId);
  },

  toggleEntry: (habitId: string, date: string, note?: string): void => {
    if (onVacation(storage.getVacations(), date)) return;
    if (storage.previewDay(date).some(t => t.habitId === habitId)) {
      if (note !== undefined) storage.updateEntryNote(habitId, date, note);
      return;
    }
    const goal = storage.getHabits().find(h => h.id === habitId)?.goal;
    const entries = readEntries();
    const previous = entries.find(e => e.habitId === habitId && e.date === date);
    const completed = !previous?.completed;
    const entry: HabitEntry = previous ?? { habitId, date, completed };
    entry.completed = completed;
    entry.completedAt = completed ? new Date().toISOString() : undefined;
    entry.completionPercentage = completed ? 100 : 0;
    if (goal) entry.amount = completed ? goal.target : 0;
    if (note !== undefined) entry.note = note;
    if (!previous) entries.push(entry);
    storage.saveEntries(entries);
  },

  updateEntryNote: (habitId: string, date: string, note: string): void => {
    const entries = storage.getEntries();
    const entry = entries.find((e) => e.habitId === habitId && e.date === date);
    if (entry) {
      entry.note = note;
    } else if (note.trim()) {
      entries.push({ habitId, date, note, completed: false, completionPercentage: 0 });
    }
    storage.saveEntries(entries);
  },

  // Export data
  exportData: () => {
    return {
      habits: storage.getHabits(),
      vacations: storage.getVacations(),
      entries: storage.getEntries(),
      plannedTasks: storage.getPlannedTasks(),
      recurringTaskSkips: storage.getRecurringTaskSkips(),
      dayNotes: storage.getDayNotes(),
      exportedAt: new Date().toISOString(),
    };
  },

  // Import data
  importData: (data: Backup): void => {
    if (!Array.isArray(data.habits) || !Array.isArray(data.entries) ||
        data.habits.some(h => typeof h.id !== "string" || typeof h.createdAt !== "string") ||
        data.entries.some(e => typeof e.date !== "string" || typeof e.habitId !== "string") ||
        (data.plannedTasks !== undefined && (!Array.isArray(data.plannedTasks) ||
          data.plannedTasks.some(t => typeof t?.date !== "string" || typeof t.id !== "string"))) ||
        (data.recurringTaskSkips !== undefined && (!Array.isArray(data.recurringTaskSkips) ||
          data.recurringTaskSkips.some(s => typeof s.identity !== "string" || typeof s.date !== "string"))) ||
        (data.dayNotes !== undefined && (!Array.isArray(data.dayNotes) ||
          data.dayNotes.some(n => typeof n.date !== "string" || typeof n.note !== "string")))) {
      throw new Error("Invalid backup format");
    }
    if (data.habits.some(h => h.goal && (!Number.isFinite(h.goal.target) || h.goal.target <= 0 || typeof h.goal.unit !== 'string'))) {
      throw new Error('Invalid habit goal');
    }
    if (data.vacations !== undefined) storage.saveVacations(data.vacations);
    storage.saveHabits(data.habits);
    storage.saveEntries(data.entries);
    // Older exports only included habits and entries.
    if (data.plannedTasks) {
      storage.savePlannedTasks(data.plannedTasks.map(task => normalizeTask(task)));
      storage.saveRecurringTaskSkips(data.recurringTaskSkips ?? []);
    }
    if (data.dayNotes) storage.saveDayNotes(data.dayNotes);
    archivePastYears(data.habits, storage.getEntries(), true);
  },

  // Year archiving
  getArchivedYears: (): number[] => {
    if (typeof window === "undefined") return [];
    const data = localStorage.getItem("habit-tracker-archived-years");
    return data ? JSON.parse(data) : [];
  },

  getYearData: (year: number): YearData | null => {
    if (typeof window === "undefined") return null;
    const data = localStorage.getItem(`habit-tracker-year-${year}`);
    if (!data) return null;
    const archive: YearData = JSON.parse(data);
    const tasks = storage.getPlannedTasks().filter(t => isTaskDate(t.date) && t.date.startsWith(year + '-'));
    applyTaskProgress(archive.entries, tasks, archive.habits);
    return archive;
  },

  checkAndArchiveIfNewYear: (): boolean => {
    if (typeof window === "undefined") return false;

    const lastCheck = localStorage.getItem("habit-tracker-last-year-check");
    const currentYear = new Date().getFullYear();

    if (!lastCheck || parseInt(lastCheck) < currentYear) {
      // Keep the live history for notes, streaks, and all-time totals.
      archivePastYears(storage.getHabits(), storage.getEntries());
      persist(
        "habit-tracker-last-year-check",
        currentYear.toString(),
      );
      return true;
    }

    return false;
  },

  // Day Notes
  getDayNotes: (): DayNote[] => {
    if (typeof window === "undefined") return [];
    const data = localStorage.getItem(DAY_NOTES_KEY);
    return data ? JSON.parse(data) : [];
  },

  saveDayNotes: (notes: DayNote[]): void => {
    if (typeof window === "undefined") return;
    persist(DAY_NOTES_KEY, JSON.stringify(notes));
  },

  getDayNote: (date: string): DayNote | undefined => {
    const notes = storage.getDayNotes();
    return notes.find((n) => n.date === date);
  },

  saveDayNote: (date: string, note: string): void => {
    const notes = storage.getDayNotes();
    const existingIndex = notes.findIndex((n) => n.date === date);

    if (existingIndex !== -1) {
      notes[existingIndex] = {
        date,
        note,
        createdAt: notes[existingIndex].createdAt,
      };
    } else {
      notes.push({ date, note, createdAt: new Date().toISOString() });
    }

    storage.saveDayNotes(notes);
  },

  deleteDayNote: (date: string): void => {
    const notes = storage.getDayNotes();
    const filtered = notes.filter((n) => n.date !== date);
    storage.saveDayNotes(filtered);
  },

  // Planned Tasks
  getPlannedTasks: (): PlannedTask[] => {
    if (typeof window === "undefined") return [];
    const data = localStorage.getItem(PLANNED_TASKS_KEY);
    const tasks: PlannedTask[] = data ? JSON.parse(data) : [];
    return tasks.map(task => normalizeTask(task));
  },

  savePlannedTasks: (tasks: PlannedTask[]): void => {
    if (typeof window === "undefined") return;
    persist(PLANNED_TASKS_KEY, JSON.stringify(tasks));
  },

  getRecurringTaskSkips: (): RecurringTaskSkip[] => {
    if (typeof window === "undefined") return [];
    const data = localStorage.getItem(RECURRING_TASK_SKIPS_KEY);
    const records: RecurringTaskSkip[] = data ? JSON.parse(data) : [];
    return records.map(record => record.template
      ? { ...record, template: normalizeTask(record.template, record) }
      : record);
  },

  saveRecurringTaskSkips: (skips: RecurringTaskSkip[]): void => {
    if (typeof window === "undefined") return;
    persist(RECURRING_TASK_SKIPS_KEY, JSON.stringify(skips));
  },

  getPlannedTasksForDate: (date: string): PlannedTask[] => {
    const tasks = storage.getPlannedTasks();
    const count = tasks.length;
    const current = tasksForDate(tasks, storage.getRecurringTaskSkips(), date);
    if (tasks.length !== count) {
      try {
        storage.savePlannedTasks(tasks);
      } catch (error) {
        // Keep export and deletion accessible even when no new copies fit.
        if (!(error instanceof DOMException && error.name === "QuotaExceededError")) throw error;
        return tasks.slice(0, count).filter(t => t.date === date).sort((a, b) => a.order - b.order);
      }
    }
    return current;
  },

  // Review missed dates without generating years of stored copies.
  previewDay: (date: string) => tasksForDate(storage.getPlannedTasks(), storage.getRecurringTaskSkips(), date),

  moveTask: (id: string, destination: string) => {
    const tasks = storage.getPlannedTasks();
    const task = tasks.find(t => t.id === id);
    if (!task || task.completed || destination === task.date || destination < getToday() ||
        !/^\d{4}-\d{2}-\d{2}$/.test(destination) || !isMatch(destination, "yyyy-MM-dd")) return false;
    const source = { ...task };
    if (task.recurring) recordException(source, false);
    task.date = destination;
    task.recurring = false;
    delete task.seriesId;
    delete task.repeatDays;
    task.order = tasks.reduce((max, t) => t.date === destination && t !== task ? Math.max(max, t.order + 1) : max, 0);
    storage.savePlannedTasks(tasks);
    // Keep historical scores unchanged when recovering an unfinished task.
    refreshHabitProgress(tasks, source.date < getToday() ? [task] : [source, task]);
    return true;
  },

  getPlannedTasksForHabit: (habitId: string, date: string): PlannedTask[] =>
    storage.getPlannedTasksForDate(date).filter(t => t.habitId === habitId),

  getSchedules: (date: string) =>
    listSchedules(storage.getPlannedTasks(), storage.getRecurringTaskSkips(), date),

  changeSchedule: (id: string, action: "pause" | "resume" | "end", date: string) => {
    const tasks = storage.getPlannedTasks();
    let records = storage.getRecurringTaskSkips();
    const row = listSchedules(tasks, records, date).find(s => s.id === id);
    if (!row) return;
    if (action === "resume") {
      if (!row.paused) return;
      for (const record of records) {
        if (record.identity === id && record.kind === "pause" && !record.until) record.until = date;
      }
      records = records.filter(r => r.kind !== "pause" || r.date !== r.until);
      storage.saveRecurringTaskSkips(records);
      const current = storage.getPlannedTasksForDate(date);
      refreshHabitProgress(current, current.filter(t => t.recurring && seriesKey(t) === id));
      return;
    }
    if (action === "pause" && row.paused) return;
    const removed = tasks.filter(t => t.recurring && seriesKey(t) === id && isTaskDate(t.date) && t.date >= date && !t.completed);
    if (action === "pause") {
      records.push({ identity: id, date, kind: "pause" });
      // Keep version boundaries (including future edits) without leaving
      // actionable tasks for the browser extension during a pause.
      let previous = "";
      for (const task of removed.sort((a, b) => a.date.localeCompare(b.date))) {
        const version = JSON.stringify([task.title, task.description, task.habitId, task.priority,
          task.scheduledStart, task.scheduledEnd, task.url, task.blockList, task.repeatDays]);
        if (previous !== version && !records.some(r => r.identity === id && r.date === task.date && r.template)) {
          records.push({ identity: id, date: task.date, kind: "rule", template: task });
        }
        previous = version;
      }
    } else {
      records = records.filter(r => r.identity !== id || r.date < date);
      records.push({ identity: id, date, allFuture: true });
    }
    const removedIds = new Set(removed.map(t => t.id));
    const kept = tasks.filter(t => !removedIds.has(t.id));
    storage.saveRecurringTaskSkips(records);
    storage.savePlannedTasks(kept);
    refreshHabitProgress(kept, removed);
  },

  addPlannedTask: (task: PlannedTask): void => {
    const tasks = storage.getPlannedTasks();
    if (task.recurring) {
      const date = firstOccurrence(task.date, task.repeatDays);
      task = { ...task, date, seriesId: task.id };
      if (tasks.some(t => t.date === date && t.order === task.order)) {
        task.order = tasks.reduce((max, t) => t.date === date ? Math.max(max, t.order + 1) : max, 0);
      }
    }
    tasks.push(task);
    storage.savePlannedTasks(tasks);
    refreshHabitProgress(tasks, [task]);
  },

  updatePlannedTask: (
    id: string,
    updates: Partial<PlannedTask>,
    mode: "day-only" | "all-future" = "day-only",
  ): void => {
    const tasks = storage.getPlannedTasks();
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    const seriesId = seriesKey(task);
    const editSeries = !!task.recurring && mode === "all-future";
    const stop = editSeries && updates.recurring === false;
    if (task.recurring && (!editSeries || stop)) {
      recordException(task, stop);
    } else if (editSeries) {
      // A skipped date must not restore the old title or schedule later.
      const skips = storage.getRecurringTaskSkips();
      for (const skip of skips) {
        if (skip.identity === seriesId && skip.date >= task.date && skip.template) {
          skip.template = { ...skip.template, ...updates, seriesId };
        }
      }
      storage.saveRecurringTaskSkips(skips);
    }

    const affected: PlannedTask[] = [];
    let rule: PlannedTask | undefined;
    const updated = tasks.flatMap(t => {
      const matches = editSeries
        ? t.recurring && isTaskDate(t.date) && t.date >= task.date && seriesKey(t) === seriesId
        : t.id === id;
      if (!matches) return [t];
      affected.push(t);
      if (stop && t.id !== id) return [];

      const recurring = editSeries ? !stop : !task.recurring && !!updates.recurring;
      const next = {
        ...t,
        ...updates,
        recurring,
        repeatDays: recurring ? (updates.repeatDays ?? t.repeatDays) : undefined,
        seriesId: recurring ? (editSeries ? seriesId : generateId()) : undefined,
      };
      if (recurring && !scheduledOn(next.date, next.repeatDays)) {
        if (t.id === id) rule = next;
        return t.completed ? [{ ...t, recurring: false, seriesId: undefined, repeatDays: undefined }] : [];
      }
      affected.push(next);
      return [next];
    });
    if (rule) {
      const identity = seriesKey(rule);
      const records = storage.getRecurringTaskSkips().filter(r =>
        r.identity !== identity || r.kind !== "rule" || r.date !== task.date);
      records.push({ identity, date: task.date, kind: "rule", template: rule });
      storage.saveRecurringTaskSkips(records);
    }
    storage.savePlannedTasks(updated);
    refreshHabitProgress(updated, affected);
  },

  toggleTaskCompletion: (taskId: string): void => {
    const tasks = storage.getPlannedTasks();
    const task = tasks.find((t) => t.id === taskId);
    if (task) {
      task.completed = !task.completed;
      if (task.completed) {
        task.completedAt = new Date().toISOString();
      } else {
        task.completedAt = undefined;
      }
      storage.savePlannedTasks(tasks);

      refreshHabitProgress(tasks, [task]);
    }
  },

  deletePlannedTask: (
    id: string,
    mode: "day-only" | "all-future" = "day-only",
  ): void => {
    const tasks = storage.getPlannedTasks();
    const task = tasks.find((t) => t.id === id);

    if (!task) return;

    const allFuture = mode === "all-future" && !!task.recurring;
    if (task.recurring) recordException(task, allFuture);
    const seriesId = seriesKey(task);
    const removed: PlannedTask[] = [];
    const filtered = tasks.filter(t => {
      const matches = allFuture
        ? t.recurring && isTaskDate(t.date) && t.date >= task.date && seriesKey(t) === seriesId
        : t.id === id;
      if (matches) removed.push(t);
      return !matches;
    });
    storage.savePlannedTasks(filtered);
    refreshHabitProgress(filtered, removed);
  },

  reorderPlannedTasks: (taskIds: string[]): void => {
    const tasks = storage.getPlannedTasks();
    const positions = new Map(taskIds.map((id, order) => [id, order]));
    for (const task of tasks) task.order = positions.get(task.id) ?? task.order;
    storage.savePlannedTasks(tasks);
  },

  recalculateHabitCompletion: (habitId: string, date: string): void => {
    const tasks = storage.getPlannedTasksForDate(date);
    refreshHabitProgress(tasks, [{ habitId, date }]);
  },
};
