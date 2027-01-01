'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, CalendarArrowUp } from 'lucide-react';
import { getToday, taskProgress } from '@/lib/utils-habit';
import { moveOccurrence } from './day-tools';
import { useState, useEffect } from 'react';
import { PlannedTask, Habit } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { HabitDot, PriorityPill, TimeStatusPill, type TimeStatus } from './habit-indicators';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { EditTaskDialog } from './edit-task-dialog';
import { ListChecks, Trash2, Repeat, Pencil, Clock, Globe, Shield, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { repeatLabel } from '@/lib/recurrence';

// ─── Time Status Helpers (duplicated from habit-checklist for standalone use) ──


function hhmm(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function nowMinutes(): number {
  const n = new Date();
  return n.getHours() * 60 + n.getMinutes();
}

function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${m.toString().padStart(2, '0')} ${ampm}`;
}

function formatTimeRange(start?: string, end?: string): string {
  if (!start) return '';
  if (!end) return formatTime(start);
  return `${formatTime(start)} – ${formatTime(end)}`;
}

function getTaskTimeStatus(task: PlannedTask, date: string): TimeStatus {
  if (task.completed) return 'completed';
  if (!task.scheduledStart) return 'no-time';

  const today = format(new Date(), 'yyyy-MM-dd');
  if (date < today) return 'missed';
  if (date > today) return 'upcoming';

  const now = nowMinutes();
  const start = hhmm(task.scheduledStart);
  const end = task.scheduledEnd ? hhmm(task.scheduledEnd) : start + 60;

  if (now < start) return 'upcoming';
  if (now >= start && now <= end) return 'running';
  return 'missed';
}

function statusSortWeight(s: TimeStatus): number {
  switch (s) {
    case 'running': return 0;
    case 'upcoming': return 1;
    case 'missed': return 2;
    case 'no-time': return 3;
    case 'completed': return 4;
  }
}

// ─── TaskList Component ────────────────────────────────────────────────────────

interface TaskListProps {
  tasks: PlannedTask[];
  habits: Habit[];
  date?: string;
  onToggleTask: (taskId: string) => void;
  onDeleteTask: (taskId: string, mode?: 'day-only' | 'all-future') => void;
  onEditTask: (taskId: string, updates: Partial<PlannedTask>, mode?: 'day-only' | 'all-future') => void;
  groupByHabit?: boolean;
  hideDone?: boolean;
  readOnly?: boolean;
  allowDelete?: boolean;
  sortByTime?: boolean;
}

export function TaskList({
  tasks,
  habits,
  date,
  onToggleTask,
  onDeleteTask,
  onEditTask,
  groupByHabit = true,
  hideDone = false,
  readOnly = false,
  allowDelete = true,
  sortByTime = false,
}: TaskListProps) {
  // Tick to refresh time statuses every minute
  const [, setTick] = useState(0);
  const today = format(new Date(), 'yyyy-MM-dd');
  const effectiveDate = date ?? today;

  useEffect(() => {
    if (effectiveDate !== today) return;
    const interval = setInterval(() => setTick(t => t + 1), 60_000);
    return () => clearInterval(interval);
  }, [effectiveDate, today]);

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-4 py-9 text-center">
        <ListChecks className="size-10 rounded-xl bg-primary/10 p-2 text-primary" />
        <p className="font-medium">No tasks for this day</p>
        {effectiveDate >= today && (
          <p className="text-sm text-muted-foreground">Use Add Task to plan a one-time or recurring task.</p>
        )}
      </div>
    );
  }

  // Sort tasks if requested
  const maybeSorted = sortByTime
    ? [...tasks].sort((a, b) => {
      const sa = getTaskTimeStatus(a, effectiveDate);
      const sb = getTaskTimeStatus(b, effectiveDate);
      const w = statusSortWeight(sa) - statusSortWeight(sb);
      if (w !== 0) return w;
      const startA = a.scheduledStart ?? '99:99';
      const startB = b.scheduledStart ?? '99:99';
      return startA.localeCompare(startB);
    })
    : tasks;

  const renderTask = (task: PlannedTask) => hideDone && task.completed ? null : (
    <TaskItem
      key={task.id}
      arrange={!groupByHabit && allowDelete && !sortByTime}
      task={task}
      date={effectiveDate}
      habits={habits}
      onToggle={onToggleTask}
      onDelete={onDeleteTask}
      onEdit={onEditTask}
      readOnly={readOnly}
      allowDelete={allowDelete}
    />
  );

  if (groupByHabit) {
    const tasksByHabit = new Map<string | undefined, PlannedTask[]>();
    maybeSorted.forEach((t) => {
      const key = t.habitId || 'standalone';
      if (!tasksByHabit.has(key)) tasksByHabit.set(key, []);
      tasksByHabit.get(key)!.push(t);
    });

    return (
      <div className="space-y-6">
        {Array.from(tasksByHabit.entries()).map(([habitKey, habitTasks]) => {
          const habit = habitKey !== 'standalone' ? habits.find((h) => h.id === habitKey) : null;
          const { done: completedCount, completed, percent } = taskProgress(habitTasks);
          if (hideDone && completed) return null;
          const totalCount = habitTasks.length;

          return (
            <div key={habitKey} className="space-y-2">
              {habit ? (
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                    <HabitDot color={habit.color} icon={habit.icon} />
                    <h3 className="font-semibold text-base sm:text-lg">{habit.name}</h3>
                    <Badge variant="outline" className="text-xs">{completedCount}/{totalCount} tasks</Badge>
                  </div>
                  <div className="text-xs sm:text-sm text-muted-foreground">{Math.round(percent)}% complete</div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-lg">Standalone Tasks</h3>
                  <Badge variant="outline" className="text-xs">{completedCount}/{totalCount} tasks</Badge>
                </div>
              )}

              <div className="space-y-2">{habitTasks.map((t) => renderTask(t))}</div>
            </div>
          );
        })}
      </div>
    );
  }

  return <div className="space-y-2">{maybeSorted.map((t) => renderTask(t))}</div>;
}

// ─── TaskItem Component ────────────────────────────────────────────────────────

interface TaskItemProps {
  arrange: boolean;
  task: PlannedTask;
  date: string;
  habits: Habit[];
  onToggle: (taskId: string) => void;
  onDelete: (taskId: string, mode?: 'day-only' | 'all-future') => void;
  onEdit: (taskId: string, updates: Partial<PlannedTask>, mode?: 'day-only' | 'all-future') => void;
  readOnly: boolean;
  allowDelete: boolean;
}

function TaskItem({ arrange, task, date, habits, onToggle, onDelete, onEdit, readOnly, allowDelete }: TaskItemProps) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: task.id, disabled: !arrange });
  const [moveOpen, setMoveOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletePopoverOpen, setDeletePopoverOpen] = useState(false);
  const [editChoiceOpen, setEditChoiceOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editMode, setEditMode] = useState<'day-only' | 'all-future'>('day-only');

  const status = getTaskTimeStatus(task, date);
  const timeRange = formatTimeRange(task.scheduledStart, task.scheduledEnd);

  const handleDelete = (mode: 'day-only' | 'all-future' = 'day-only') => {
    setIsDeleting(true);
    onDelete(task.id, mode);
    setDeletePopoverOpen(false);
  };

  const openEdit = (mode: 'day-only' | 'all-future' = 'day-only') => {
    setEditMode(mode);
    setEditDialogOpen(true);
    setEditChoiceOpen(false);
  };

  return (
    <Card ref={setNodeRef} data-task-row="" id={'task-' + task.id}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.25 : undefined }}
      className={cn(
      'bg-zinc-900 p-3 sm:p-4 transition-colors overflow-hidden',
      task.completed && 'bg-[#102336]',
      isDeleting && 'opacity-30'
    )}>
      <div className="flex items-start gap-2 sm:gap-3">
        {arrange && <button type="button" {...attributes} {...listeners} aria-label={'Drag ' + task.title}
          className="touch-none cursor-grab text-muted-foreground hover:text-white active:cursor-grabbing"><GripVertical className="size-5" /></button>}
        <Checkbox aria-label={task.title} checked={task.completed} onCheckedChange={() => onToggle(task.id)} disabled={readOnly} className="mt-0.5 size-5 shrink-0 border-zinc-500" />

        <div className="flex-1 min-w-0">
          <div className="flex flex-col sm:flex-row items-start justify-between gap-2">
            <div className="min-w-0 flex-1 w-full">
              <p className={cn('font-medium text-sm sm:text-base wrap-anywhere', task.completed && 'line-through text-muted-foreground')}>
                {arrange && task.habitId && <span className="block text-xs text-primary">{habits.find(h => h.id === task.habitId)?.name}</span>}
                {task.title}
                {task.recurring && (
                  <Badge variant="outline" className="ml-2 text-xs h-4 px-1">
                    <Repeat className="w-3 h-3 mr-1" />
                    {repeatLabel(task.repeatDays)}
                  </Badge>
                )}
              </p>
              {task.description && <p className="text-xs sm:text-sm text-muted-foreground mt-1 wrap-anywhere">{task.description}</p>}

              {/* Time and extension badges */}
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <TimeStatusPill status={status} />
                {timeRange && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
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

            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <PriorityPill priority={task.priority} points={!!task.habitId} />

              {!task.completed && (
                <Popover open={moveOpen} onOpenChange={setMoveOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="ghost" size="icon-sm" aria-label={'Move ' + task.title} title="Move to date"><CalendarArrowUp /></Button>
                  </PopoverTrigger>
                  <PopoverContent>
                    <form className="grid gap-3 text-sm" onSubmit={event => {
                      event.preventDefault();
                      const target = String(new FormData(event.currentTarget).get('day'));
                      if (target === date) return;
                      setMoveOpen(false);
                      moveOccurrence(task, target);
                    }}>
                      <label>Move to date
                        <input className="mt-2 w-full rounded-md border bg-secondary p-2" type="date" min={getToday()} max="9999-12-31"
                          required name="day" defaultValue={date !== getToday() ? getToday() : undefined}
                          onChange={e => e.target.setCustomValidity(e.target.value === date ? 'Choose another date.' : '')} />
                      </label>
                      {task.recurring && <p className="text-xs text-muted-foreground">Only this occurrence moves. It becomes a separate one-time task.</p>}
                      <Button size="sm">Move task</Button>
                    </form>
                  </PopoverContent>
                </Popover>
              )}
              {allowDelete && (
                <div className="flex items-center gap-2">
                  {task.recurring ? (
                    <Popover open={editChoiceOpen} onOpenChange={setEditChoiceOpen}>
                      <PopoverTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 cursor-pointer" title="Edit task">
                          <Pencil className="w-4 h-4" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-64">
                        <div className="space-y-2">
                          <h4 className="text-sm font-semibold">Edit recurring task</h4>
                          <p className="text-xs text-muted-foreground">Apply changes to only this date or to all future occurrences.</p>
                          <div className="flex flex-col gap-2 mt-2">
                            <Button size="sm" variant="outline" onClick={() => openEdit('day-only')}>Edit this date only</Button>
                            <Button size="sm" variant="default" onClick={() => openEdit('all-future')}>Edit all future occurrences</Button>
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  ) : (
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 cursor-pointer" onClick={() => openEdit('day-only')} title="Edit task">
                      <Pencil className="w-4 h-4" />
                    </Button>
                  )}

                  <Popover open={deletePopoverOpen} onOpenChange={setDeletePopoverOpen}>
                    <PopoverTrigger asChild>
                      <Button variant="ghost" size="sm" aria-label="Delete task" className="h-8 w-8 p-0 text-destructive cursor-pointer" disabled={isDeleting}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </PopoverTrigger>
                    {task.recurring ? (
                      <PopoverContent className="w-80">
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <h4 className="font-semibold text-sm">Delete this recurring task?</h4>
                            <p className="text-xs text-muted-foreground">Choose which dates to remove from the schedule.</p>
                          </div>
                          <div className="flex flex-col gap-2">
                            <Button size="sm" variant="outline" onClick={() => handleDelete('day-only')} className="justify-start">Delete this date only</Button>
                            <Button size="sm" variant="destructive" onClick={() => handleDelete('all-future')} className="justify-start">Delete this and all future dates</Button>
                          </div>
                        </div>
                      </PopoverContent>
                    ) : (
                      <PopoverContent className="w-64 space-y-3">
                        <h4 className="font-semibold text-sm">Delete this task?</h4>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => setDeletePopoverOpen(false)}>Cancel</Button>
                          <Button size="sm" variant="destructive" onClick={() => handleDelete()}>Delete</Button>
                        </div>
                      </PopoverContent>
                    )}
                  </Popover>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <EditTaskDialog
        task={task}
        habits={habits}
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        onSave={(id, updates) => onEdit(id, updates, editMode)}
        mode={editMode}
      />
    </Card>
  );
}
