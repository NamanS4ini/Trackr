'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { HabitDot, HabitPoints, PriorityPill, TimeStatusPill, type TimeStatus } from './habit-indicators';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Habit, HabitEntry, PlannedTask } from '@/lib/types';
import { Check, Clock, StickyNote, Save, X, ListTodo, ArrowUpDown, Globe, Shield, ExternalLink } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { storage } from '@/lib/storage';
import { withUndo } from './undo';
import Link from 'next/link';
import { AddHabitDialog } from './add-habit-dialog';
import { useHabits } from './habit-provider';
import { GoalProgress } from './habit-goal';
import { getActiveHabitsForDate, onVacation } from '@/lib/utils-habit';

interface HabitChecklistProps {
  habits: Habit[];
  entries: HabitEntry[];
  date: string;
  onToggle: (habitId: string, date: string, note?: string) => void;
  onUpdateNote: (habitId: string, date: string, note: string) => void;
  onRefresh?: () => void;
}

// ─── Time Status ─────────────────────────────────────────────────────────────


/** Convert "HH:MM" to total minutes since midnight */
function hhmm(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** Current time as minutes since midnight */
function nowMinutes(): number {
  const n = new Date();
  return n.getHours() * 60 + n.getMinutes();
}

/** Format "HH:MM" → "h:mm AM/PM" */
function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${m.toString().padStart(2, '0')} ${ampm}`;
}

/** Format a time range for display */
function formatTimeRange(start?: string, end?: string): string {
  if (!start) return '';
  if (!end) return formatTime(start);
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/**
 * Determine the time status of a task given the current date and time.
 * - Today: compare vs. live clock
 * - Past days: missed if not completed (completed handled separately)
 * - Future days: upcoming (time hasn't arrived yet)
 */
function getTaskTimeStatus(
  task: PlannedTask,
  date: string,
  isCompleted: boolean,
): TimeStatus {
  if (isCompleted) return 'completed';
  if (!task.scheduledStart) return 'no-time';

  const today = format(new Date(), 'yyyy-MM-dd');

  if (date < today) {
    // Past day — if not completed and had a time, it's missed
    return 'missed';
  }

  if (date > today) {
    // Future day — always upcoming
    return 'upcoming';
  }

  // Today — compare vs current time
  const now = nowMinutes();
  const start = hhmm(task.scheduledStart);
  const end = task.scheduledEnd ? hhmm(task.scheduledEnd) : start + 60;

  if (now < start) return 'upcoming';
  if (now >= start && now <= end) return 'running';
  return 'missed';
}

/**
 * Derive the overall status for a habit from its tasks, falling back to the
 * habit's own scheduledStart/scheduledEnd when it has no tasks.
 * Priority order: running > missed > upcoming > no-time > completed
 */
function getHabitTimeStatus(
  habit: { scheduledStart?: string; scheduledEnd?: string },
  tasks: PlannedTask[],
  isHabitCompleted: boolean,
  date: string,
): TimeStatus {
  if (isHabitCompleted) return 'completed';

  if (tasks.length === 0) {
    // No tasks — use the habit's own scheduled window
    if (!habit.scheduledStart) return 'no-time';

    // Reuse the same logic as getTaskTimeStatus via a synthetic object
    const syntheticTask: PlannedTask = {
      id: '',
      date,
      title: '',
      priority: 'medium',
      completed: false,
      createdAt: '',
      order: 0,
      scheduledStart: habit.scheduledStart,
      scheduledEnd: habit.scheduledEnd,
    };
    return getTaskTimeStatus(syntheticTask, date, false);
  }

  const statuses = tasks.map(t => getTaskTimeStatus(t, date, t.completed));

  if (statuses.includes('running')) return 'running';
  if (statuses.includes('missed')) return 'missed';
  if (statuses.includes('upcoming')) return 'upcoming';
  if (statuses.every(s => s === 'completed')) return 'completed';
  return 'no-time';
}

/** Sort order weight for time-based sorting */
function statusSortWeight(status: TimeStatus): number {
  switch (status) {
    case 'running': return 0;
    case 'upcoming': return 1;
    case 'missed': return 2;
    case 'no-time': return 3;
    case 'completed': return 4;
  }
}

/** Get the earliest scheduledStart across tasks (or habit's own time) for sorting within a group */
function earliestStart(
  habit: { scheduledStart?: string },
  tasks: PlannedTask[],
): string {
  if (tasks.length === 0) return habit.scheduledStart ?? '99:99';
  const starts = tasks
    .filter(t => t.scheduledStart)
    .map(t => t.scheduledStart as string)
    .sort();
  return starts[0] ?? (habit.scheduledStart ?? '99:99');
}

// ─── Main Component ──────────────────────────────────────────────────────────

export function HabitChecklist({ habits, entries, date, onToggle, onUpdateNote, onRefresh }: HabitChecklistProps) {
  const [expandedNotes, setExpandedNotes] = useState<Set<string>>(new Set());
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [dailyNote, setDailyNote] = useState('');
  const [isEditingDailyNote, setIsEditingDailyNote] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [plannedTasks, setPlannedTasks] = useState<PlannedTask[]>([]);
  const [sortByTime, setSortByTime] = useState(false);
  // Tick state to force re-render every minute for live status updates
  const [, setTick] = useState(0);

  const SORT_PREF_KEY = 'trackr-sort-by-time';

  const today = format(new Date(), 'yyyy-MM-dd');
  const isPastDay = date < today;

  useEffect(() => {
    const loadTasks = () => setPlannedTasks(storage.getPlannedTasksForDate(date));
    loadTasks();
    setDailyNote(storage.getDayNote(date)?.note ?? '');
    setSortByTime(localStorage.getItem(SORT_PREF_KEY) === 'true');
    setMounted(true);
    window.addEventListener('storage', loadTasks);
    window.addEventListener('trackr-sync', loadTasks);
    return () => {
      window.removeEventListener('storage', loadTasks);
      window.removeEventListener('trackr-sync', loadTasks);
    };
  }, [date]);

  // Refresh every minute for live time-status updates (only needed for today)
  useEffect(() => {
    if (date !== today) return;
    const interval = setInterval(() => {
      setTick(t => t + 1);
    }, 60_000);
    return () => clearInterval(interval);
  }, [date, today]);

  const { addHabit, vacations } = useHabits();
  const [hideDone, setHideDone] = useState(false);
  const activeHabits = getActiveHabitsForDate(habits, date, vacations).sort((a, b) => (a.order || 0) - (b.order || 0));

  const getEntry = (habitId: string) => {
    return entries.find((e) => e.habitId === habitId && e.date === date);
  };

  const getHabitTasks = (habitId: string): PlannedTask[] => {
    return plannedTasks.filter(t => t.habitId === habitId);
  };

  // ─── Sort logic ───────────────────────────────────────────────────────────

  const getSortedHabits = () => {
    if (!sortByTime) return activeHabits;

    return [...activeHabits].sort((a, b) => {
      const entryA = getEntry(a.id);
      const entryB = getEntry(b.id);
      const tasksA = getHabitTasks(a.id);
      const tasksB = getHabitTasks(b.id);
      const statusA = getHabitTimeStatus(a, tasksA, entryA?.completed || false, date);
      const statusB = getHabitTimeStatus(b, tasksB, entryB?.completed || false, date);

      const weightDiff = statusSortWeight(statusA) - statusSortWeight(statusB);
      if (weightDiff !== 0) return weightDiff;

      // Same status group: sort by earliest start time
      const startA = earliestStart(a, tasksA);
      const startB = earliestStart(b, tasksB);
      return startA.localeCompare(startB);
    });
  };

  const displayedHabits = getSortedHabits().filter(h => !hideDone || !getEntry(h.id)?.completed || getHabitTasks(h.id).some(t => !t.completed));

  // ─── Handlers ─────────────────────────────────────────────────────────────

  const toggleNote = (habitId: string) => {
    const newExpanded = new Set(expandedNotes);
    if (newExpanded.has(habitId)) {
      newExpanded.delete(habitId);
    } else {
      newExpanded.add(habitId);
      const entry = getEntry(habitId);
      if (entry?.note) {
        setNotes((prev) => ({ ...prev, [habitId]: entry.note || '' }));
      }
    }
    setExpandedNotes(newExpanded);
  };

  const toggleTasks = (habitId: string) => {
    const newExpanded = new Set(expandedTasks);
    if (newExpanded.has(habitId)) {
      newExpanded.delete(habitId);
    } else {
      newExpanded.add(habitId);
    }
    setExpandedTasks(newExpanded);
  };

  const handleToggleTask = (taskId: string) => {
    storage.toggleTaskCompletion(taskId);
    const tasks = storage.getPlannedTasksForDate(date);
    setPlannedTasks(tasks);
    if (onRefresh) onRefresh();
  };

  const handleToggle = (habitId: string) => {
    const entry = getEntry(habitId);
    const note = expandedNotes.has(habitId) ? notes[habitId] : undefined;
    onToggle(habitId, date, note);

    if (!entry?.completed) {
      setExpandedNotes((prev) => {
        const newSet = new Set(prev);
        newSet.delete(habitId);
        return newSet;
      });
    }
  };

  const handleSaveNote = (habitId: string) => {
    const note = notes[habitId] ?? getEntry(habitId)?.note ?? '';
    onUpdateNote(habitId, date, note);
    setNotes(prev => {
      const next = { ...prev };
      delete next[habitId];
      return next;
    });
  };

  const handleSaveDailyNote = () => {
    if (dailyNote.trim()) {
      storage.saveDayNote(date, dailyNote.trim());
    } else {
      if (storage.getDayNote(date)) {
        withUndo('Daily note deleted', () => storage.deleteDayNote(date),
          () => setDailyNote(storage.getDayNote(date)?.note ?? ''));
      }
    }
    setIsEditingDailyNote(false);
  };

  const handleCancelDailyNote = () => {
    const dayNote = storage.getDayNote(date);
    setDailyNote(dayNote?.note || '');
    setIsEditingDailyNote(false);
  };

  const completedCount = activeHabits.filter(h => getEntry(h.id)?.completed).length;

  // Count habits currently running (for the sort button badge)
  const runningCount = activeHabits.filter(h => {
    const tasks = getHabitTasks(h.id);
    const entry = getEntry(h.id);
    return getHabitTimeStatus(h, tasks, entry?.completed || false, date) === 'running';
  }).length;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="min-w-0">
        <div className="mb-3 flex min-h-9 items-center justify-between">
          <h2 className="flex items-center gap-3 text-xl font-semibold">
            Habits
            <Badge variant="secondary" className="tabular-nums">{completedCount}/{activeHabits.length}</Badge>
          </h2>
          <div className="flex flex-wrap items-center justify-end">
          {(completedCount > 0 || plannedTasks.some(t => t.habitId && t.completed)) && <Button size="sm" variant="ghost" className="text-xs" aria-pressed={hideDone}
            onClick={() => setHideDone(v => !v)}>{hideDone ? 'Show' : 'Hide'} done</Button>}
          {activeHabits.length > 1 && (
              <Button
                variant={sortByTime ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => {
                  const next = !sortByTime;
                  setSortByTime(next);
                  if (typeof window !== 'undefined') {
                    localStorage.setItem(SORT_PREF_KEY, String(next));
                  }
                }}
                className="gap-1.5 h-9 text-xs text-primary"
                aria-pressed={sortByTime}
                title="Sort by scheduled time"
              >
                <ArrowUpDown className="h-3 w-3" />
                Sort by time
                {sortByTime && runningCount > 0 && (
                  <span className="ml-0.5 bg-blue-500 text-white rounded-full px-1.5 py-0 text-[10px] leading-4">
                    {runningCount}
                  </span>
                )}
              </Button>
          )}
          </div>
        </div>
        {onVacation(vacations, date) ? (
          <Card className="gap-2 p-6"><h3 className="font-semibold">Vacation mode</h3>
            <p className="text-sm text-muted-foreground">Tracking is paused. Your streaks are protected.</p>
            <Link href="/manage#vacations" className="text-sm text-primary">Manage dates</Link>
          </Card>
        ) : activeHabits.length === 0 ? (
          <Card className="items-center gap-3 px-5 py-9 text-center">
            <ListTodo className="size-10 rounded-xl bg-primary/10 p-2 text-primary" />
            <p className="text-base font-medium">{habits.length ? 'No habits scheduled today' : 'Start with one habit'}</p>
            <AddHabitDialog onAdd={addHabit} />
          </Card>
        ) : (
        <div className="grid gap-2.5">
          {!displayedHabits.length && <p className="py-4 text-sm text-muted-foreground">All habits complete.</p>}
          {displayedHabits.map((habit) => {
            const entry = getEntry(habit.id);
            const isCompleted = entry?.completed || false;
            const showNote = expandedNotes.has(habit.id);
            const showTasks = expandedTasks.has(habit.id);
            const completedAt = entry?.completedAt;
            const hasNote = entry?.note && entry.note.length > 0;
            const habitTasks = getHabitTasks(habit.id);
            const hasTasks = habitTasks.length > 0;
            const completionPercentage = Math.round(entry?.completionPercentage ?? (isCompleted ? 100 : 0));
            const completedTasksCount = habitTasks.filter(t => t.completed).length;

            const habitStatus = getHabitTimeStatus(habit, habitTasks, isCompleted, date);

            return (
              <Card
                key={habit.id}
                data-habit-row="" id={`habit-${habit.id}`} className={`gap-0 py-0 transition-colors overflow-hidden ${isCompleted ? 'bg-[#193344]' : 'hover:bg-secondary/70'
                  } ${habit.goal && !hasTasks ? '' : 'cursor-pointer'}`}
                onClick={() => {
                  if (!hasTasks && !habit.goal) {
                    handleToggle(habit.id);
                  } else if (hasTasks) {
                    toggleTasks(habit.id);
                  }
                }}
              >
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-center gap-3">
                    <button
                      aria-label={habit.name}
                      aria-pressed={isCompleted}
                      disabled={hasTasks}
                      onClick={e => { e.stopPropagation(); handleToggle(habit.id); }}
                      className={`grid size-5 shrink-0 place-items-center rounded-full transition-colors ${
                        isCompleted ? 'bg-primary text-primary-foreground' : 'border border-zinc-500 hover:bg-secondary'
                      } disabled:cursor-default`}
                      title={hasTasks ? 'Complete all tasks to finish this habit' : habit.goal ? 'Toggle daily goal' : ''}
                    >
                      {isCompleted && <Check className="size-3.5" />}
                    </button>

                    <div className="flex-1 min-w-0 wrap-anywhere">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className={`wrap-anywhere text-[15px] font-medium ${isCompleted ? 'text-zinc-200' : 'text-zinc-100'}`}>
                          <span className="mr-2 inline-flex align-middle"><HabitDot color={habit.color} icon={habit.icon} /></span>{habit.name}
                        </h3>
                        <HabitPoints priority={habit.priority} taskPoints={entry?.taskPoints} />
                        {hasTasks && (
                          <Badge variant="secondary" className="text-xs px-1.5 py-0 h-4">
                            {completedTasksCount}/{habitTasks.length} tasks · {completionPercentage}%
                          </Badge>
                        )}
                        <TimeStatusPill status={habitStatus} />
                        {isCompleted && completedAt && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground ml-auto">
                            <Clock className="h-3 w-3" />
                            {formatDistanceToNow(new Date(completedAt), { addSuffix: true })}
                          </span>
                        )}
                      </div>
                      {habit.description && (
                        <p className="text-sm text-muted-foreground">{habit.description}</p>
                      )}
                      {/* Habit-level time display (only for habits without tasks) */}
                      {!hasTasks && habit.scheduledStart && !isCompleted && (
                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {formatTimeRange(habit.scheduledStart, habit.scheduledEnd)}
                          </span>

                          {habit.url && (
                            <a
                              href={habit.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 hover:underline bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20"
                              onClick={(e) => e.stopPropagation()}
                              title={`Open: ${habit.url}`}
                            >
                              <Globe className="w-3 h-3" />
                              <span>Link</span>
                              <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                            </a>
                          )}

                          {habit.blockList && habit.blockList.length > 0 && (
                            <span
                              className="inline-flex items-center gap-1 text-xs text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded border border-rose-500/20"
                              title={`Focus Block List: ${habit.blockList.join(', ')}`}
                            >
                              <Shield className="w-3 h-3" />
                              <span>{habit.blockList.length} blocked</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {hasTasks && (
                      <Button
                        variant={showTasks ? 'secondary' : 'ghost'}
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleTasks(habit.id);
                        }}
                        aria-label={`Tasks for ${habit.name}`}
                        aria-expanded={showTasks}
                        className="shrink-0 size-8 p-0"
                      >
                        <ListTodo className="h-3 w-3" />
                      </Button>
                    )}

                    <Button
                      variant={hasNote || showNote ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleNote(habit.id);
                      }}
                      aria-label={`Note for ${habit.name}`}
                      aria-expanded={showNote}
                      className="shrink-0 size-8 p-0"
                    >
                      <StickyNote className="h-3 w-3" />
                    </Button>
                  </div>

                  {mounted && !hasTasks && habit.goal && <GoalProgress key={entry?.amount ?? 0} goal={habit.goal} id={habit.id}
                    amount={entry?.amount ?? 0} date={date} />}
                  {showTasks && hasTasks && (
                    <div className="mt-3 sm:pl-8 space-y-2" onClick={(e) => e.stopPropagation()}>
                      {habitTasks.filter(t => !hideDone || !t.completed).map(task => {
                        const taskStatus = getTaskTimeStatus(task, date, task.completed);
                        const timeRange = formatTimeRange(task.scheduledStart, task.scheduledEnd);

                        return (
                          <div
                            key={task.id} data-task-row=""
                            className={`flex items-start gap-2 p-2 bg-zinc-900 border border-zinc-800 rounded-lg ${!isPastDay ? 'cursor-pointer hover:bg-zinc-800/50' : ''} transition-colors`}
                            onClick={() => !isPastDay && handleToggleTask(task.id)}
                          >
                            <Checkbox
                              aria-label={task.title}
                              checked={task.completed}
                              onClick={e => e.stopPropagation()}
                              onCheckedChange={() => !isPastDay && handleToggleTask(task.id)}
                              disabled={isPastDay}
                              className="mt-0.5 border-zinc-500"
                            />
                            <div className="flex-1 min-w-0">
                              <p className={`text-sm wrap-anywhere ${task.completed ? 'line-through text-muted-foreground' : ''}`}>
                                {task.title}
                              </p>
                              {task.description && (
                                <p className="text-xs text-muted-foreground mt-0.5">
                                  {task.description}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-2 mt-1">
                                <PriorityPill priority={task.priority} points />
                                <TimeStatusPill status={taskStatus} />
                                {timeRange && (
                                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                    <Clock className="h-3 w-3" />
                                    {timeRange}
                                  </span>
                                )}

                                {task.url && (
                                  <a
                                    href={task.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 hover:underline bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20"
                                    onClick={(e) => e.stopPropagation()}
                                    title={`Open: ${task.url}`}
                                  >
                                    <Globe className="w-3 h-3" />
                                    <span>Link</span>
                                    <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                                  </a>
                                )}

                                {task.blockList && task.blockList.length > 0 && (
                                  <span
                                    className="inline-flex items-center gap-1 text-xs text-rose-400 bg-rose-500/10 px-1.5 py-0.5 rounded border border-rose-500/20"
                                    title={`Focus Block List: ${task.blockList.join(', ')}`}
                                  >
                                    <Shield className="w-3 h-3" />
                                    <span>{task.blockList.length} blocked</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {showNote && (
                    <div className="mt-1.5 pl-7 space-y-2" onClick={(e) => e.stopPropagation()}>
                      {isPastDay ? (
                        <div className="text-sm text-muted-foreground bg-zinc-900 border border-zinc-800 rounded-md p-2 whitespace-pre-wrap">
                          {entry?.note || 'No note added'}
                        </div>
                      ) : (
                        <>
                          <Textarea
                            placeholder="Add a note..."
                            value={notes[habit.id] ?? entry?.note ?? ''}
                            onChange={(e) =>
                              setNotes((prev) => ({ ...prev, [habit.id]: e.target.value }))
                            }
                            rows={2}
                            className="text-sm bg-zinc-900 border-zinc-800 min-h-14"
                          />
                          <Button
                            size="sm"
                            onClick={() => handleSaveNote(habit.id)}
                            className="h-7"
                          >
                            Save Note
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
        )}
      </section>

      <aside className="min-w-0">
        <div className="mb-3 flex min-h-9 items-center justify-between">
          <h2 className="text-xl font-semibold">Daily note</h2>
          <Link href="/notes" className="text-xs font-medium text-primary hover:underline">All notes</Link>
        </div>
        <Card className="gap-3 p-4">
            {mounted && (
              <>
                {isEditingDailyNote && !isPastDay ? (
                  <div className="space-y-2">
                    <Textarea
                      value={dailyNote}
                      onChange={(e) => setDailyNote(e.target.value)}
                      placeholder="Add a note about your day..."
                      className="min-h-25 resize-none text-sm bg-zinc-900 border-zinc-800"
                      autoFocus
                    />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={handleSaveDailyNote} className="gap-2 h-7">
                        <Save className="h-3.5 w-3.5" />
                        Save
                      </Button>
                      <Button size="sm" variant="outline" onClick={handleCancelDailyNote} className="gap-2 h-7">
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : dailyNote ? (
                  <div>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap wrap-anywhere mb-3 bg-zinc-900 border border-zinc-800 rounded-md p-3">
                      {dailyNote}
                    </p>
                    {!isPastDay && (
                      <Button size="sm" variant="outline" onClick={() => setIsEditingDailyNote(true)} className="h-7">
                        Edit note
                      </Button>
                    )}
                  </div>
                ) : (
                  !isPastDay && (
                    <Button size="sm" variant="outline" onClick={() => setIsEditingDailyNote(true)} className="h-22 w-full justify-start border-dashed px-4 text-muted-foreground">
                      Add a note about your day…
                    </Button>
                  )
                )}
              </>
            )}
        </Card>
      </aside>
    </div>
  );
}
