'use client';

import { useState, useEffect } from 'react';
import { format, parseISO, addDays, subDays } from 'date-fns';
import { Habit, PlannedTask } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AddTaskDialog } from '@/components/add-task-dialog';
import { TaskDrag, DayTarget } from './planner-drag';
import { TaskList } from '@/components/task-list';
import { ChevronLeft, ChevronRight, ArrowUpDown } from 'lucide-react';
import { useHabits } from './habit-provider';
import { formatDate, getWeekDates, onVacation } from '@/lib/utils-habit';
import Link from 'next/link';
import { Repeat } from 'lucide-react';

interface PlannerViewProps {
  selectedDate: string;
  habits: Habit[];
  tasks: PlannedTask[];
  onAddTask: (task: PlannedTask) => void;
  onToggleTask: (taskId: string) => void;
  onDeleteTask: (taskId: string, mode?: 'day-only' | 'all-future') => void;
  onEditTask?: (taskId: string, updates: Partial<PlannedTask>, mode?: 'day-only' | 'all-future') => void;
  onDateChange: (date: string) => void;
}

export function PlannerView({
  selectedDate,
  habits,
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onEditTask,
  onDateChange,
}: PlannerViewProps) {
  const { vacations } = useHabits();
  const [manual, setManual] = useState(false);
  const [hideDone, setHideDone] = useState(false);
  const [sortByTime, setSortByTime] = useState(false);

  const SORT_PREF_KEY = 'trackr-sort-by-time';

  // Restore sort preference from localStorage on mount
  useEffect(() => {
    setManual(localStorage.getItem("trackr-manual") === "true" && localStorage.getItem(SORT_PREF_KEY) !== "true");
    setSortByTime(localStorage.getItem(SORT_PREF_KEY) === 'true');
  }, []);

  const handlePrevDay = () => {
    const newDate = formatDate(subDays(parseISO(selectedDate), 1));
    onDateChange(newDate);
  };

  const handleNextDay = () => {
    const newDate = formatDate(addDays(parseISO(selectedDate), 1));
    onDateChange(newDate);
  };

  const handleToday = () => {
    const today = formatDate(new Date());
    onDateChange(today);
  };

  const handleTomorrow = () => {
    const tomorrow = formatDate(addDays(new Date(), 1));
    onDateChange(tomorrow);
  };

  const dateObj = parseISO(selectedDate);
  const isDateInPast = selectedDate < formatDate(new Date());
  const isToday = formatDate(dateObj) === formatDate(new Date());
  const isTomorrow = formatDate(dateObj) === formatDate(addDays(new Date(), 1));

  const dateFormatted = format(dateObj, 'EEEE, MMMM d, yyyy');

  // Calculate statistics
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.completed).length;
  const tasksLinkedToHabits = tasks.filter(t => t.habitId).length;
  const standaloneTasksCount = tasks.filter(t => !t.habitId).length;

  // Calculate estimated score
  const estimatedScore = tasks
    .filter(t => t.habitId)
    .reduce((score, task) => {
      const habit = habits.find(h => h.id === task.habitId);
      if (!habit || habit.goal || onVacation(vacations, selectedDate)) return score;

      // Calculate what percentage this task contributes to the habit
      const habitTasks = tasks.filter(t => t.habitId === task.habitId);
      const taskWeight = 1 / habitTasks.length;
      const habitPoints = { low: 1, medium: 2, high: 3, critical: 5 }[habit.priority];

      return score + (habitPoints * taskWeight);
    }, 0);

  return (
    <TaskDrag tasks={tasks} onReorder={() => {
      setSortByTime(false);
      localStorage.setItem(SORT_PREF_KEY, 'false');
    }}>
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="workspace-title">Daily planner</h1>
        <div className="flex items-center gap-2">
          {!isDateInPast && (
            <AddTaskDialog
              date={selectedDate}
              habits={habits}
              existingTasks={tasks}
              onAddTask={onAddTask}
            />
          )}
          <Button asChild variant="outline" title="Manage schedules">
            <Link href="/schedules"><Repeat />Schedules</Link>
          </Button>
        </div>
      </div>

      <Card className="gap-5 p-3 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
            <Button aria-label="Previous day" variant="outline" size="icon" onClick={handlePrevDay} disabled={selectedDate === '0001-01-01'}>
              <ChevronLeft />
            </Button>
            <div className="text-center sm:min-w-65">
              <h2 className="text-sm font-semibold sm:text-lg">{dateFormatted}</h2>
              <p className="mt-0.5 text-xs text-primary">
                {isToday ? 'Today' : isDateInPast ? 'Past date · Review' : isTomorrow ? 'Tomorrow · Planning only' : 'Planning only'}
              </p>
            </div>
            <Button aria-label="Next day" variant="outline" size="icon" onClick={handleNextDay} disabled={selectedDate === '9999-12-31'}>
              <ChevronRight />
            </Button>
          </div>
          <div className="flex w-full justify-center gap-1.5 sm:w-auto sm:gap-2">
            <input type="date" aria-label="Jump to date" value={selectedDate}
              min="0001-01-01" max="9999-12-31"
              onChange={event => {
                const input = event.currentTarget;
                if (input.value && input.validity.valid) onDateChange(input.value);
              }}
              className="h-9 min-w-0 rounded-md border border-input bg-zinc-900 px-2 text-sm [color-scheme:dark]" />
            <Button variant="outline" size="sm" onClick={handleToday} className="h-9 px-2 text-xs sm:px-3 sm:text-sm">
              Today
            </Button>
            <Button variant="outline" size="sm" onClick={handleTomorrow} className="h-9 px-2 text-xs sm:px-3 sm:text-sm">
              Tomorrow
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1.5 sm:gap-3">
          {getWeekDates(dateObj).map(day => {
            const selected = day === selectedDate;
            const current = day === formatDate(new Date());
            const dayDate = parseISO(day);
            return (
              <DayTarget day={day}
                type="button"
                key={day}
                onClick={() => onDateChange(day)}
                disabled={day.length !== 10}
                aria-label={format(dayDate, 'EEEE, MMMM d, yyyy')}
                aria-pressed={selected}
                aria-current={current ? 'date' : undefined}
                className={`flex flex-col items-center gap-1 rounded-lg border py-2 transition-colors sm:py-3 ${
                  selected ? 'bg-primary text-primary-foreground' : current ? 'border-primary/60 bg-secondary text-primary' : 'border-transparent bg-secondary/55 hover:bg-accent'
                }`}
              >
                <span className="text-[11px] font-medium opacity-80 sm:text-xs">{format(dayDate, 'EEE')}</span>
                <span className="text-lg font-semibold sm:text-xl">{format(dayDate, 'd')}</span>
              </DayTarget>
            );
          })}
        </div>
        <dl className="grid grid-cols-4 divide-x text-center">
          {[
            ['Total tasks', totalTasks], ['Completed', completedTasks],
            ['Habit tasks', tasksLinkedToHabits], ['Est. points', estimatedScore.toFixed(1)],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse gap-0.5">
              <dt className="text-[11px] text-muted-foreground sm:text-sm">{label}</dt>
              <dd className="text-lg font-semibold tabular-nums sm:text-xl">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {onVacation(vacations, selectedDate) && (
        <p className="rounded-xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
          Vacation day · Recurring tasks are paused. You can still plan one-time tasks.
        </p>
      )}

      {/* Task List */}
      <Card className="gap-3 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="mr-auto text-lg font-semibold">Tasks</h3>
          {completedTasks > 0 && <Button variant="ghost" size="sm" aria-pressed={hideDone} className="text-xs"
            onClick={() => setHideDone(!hideDone)}>{hideDone ? 'Show' : 'Hide'} done ({completedTasks})</Button>}
          {!isDateInPast && totalTasks > 0 && <Button size="sm" variant={manual ? 'secondary' : 'outline'} aria-pressed={manual}
            className="text-xs" onClick={() => {
              localStorage.setItem('trackr-manual', String(!manual));
              setManual(!manual);
              if (!manual) { setSortByTime(false); localStorage.setItem(SORT_PREF_KEY, 'false'); }
            }}>{manual ? 'Group by habit' : 'Arrange'}</Button>}
          <Button
            variant={sortByTime ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => {
              const next = !sortByTime;
              if (next) { setManual(false); localStorage.setItem('trackr-manual', 'false'); }
              setSortByTime(next);
              localStorage.setItem(SORT_PREF_KEY, String(next));
            }}
            className="gap-1.5 h-9 text-xs text-primary"
            aria-pressed={sortByTime}
            title="Sort by scheduled time"
          >
            <ArrowUpDown className="h-3 w-3" />
            Sort by time
          </Button>
        </div>
        {manual && !isDateInPast && totalTasks > 0 && (
          <p className="text-xs text-muted-foreground">Drag a handle to reorder tasks or drop an unfinished task onto a day above. Moving a repeat changes only that occurrence.</p>
        )}
        {hideDone && totalTasks > 0 && totalTasks === completedTasks ? <p className="py-3 text-sm text-muted-foreground">All tasks complete.</p> :
        <TaskList
          tasks={hideDone ? tasks.filter(t => !t.completed) : tasks}
          habits={habits}
          date={selectedDate}
          onToggleTask={onToggleTask}
          onDeleteTask={onDeleteTask}
          onEditTask={onEditTask ?? (() => { })}
          groupByHabit={!manual || isDateInPast}
          readOnly={!isToday}
          allowDelete={!isDateInPast}
          sortByTime={sortByTime}
        />}
      </Card>

      {/* Standalone Tasks Info */}
      {standaloneTasksCount > 0 && (
        <Card className="p-4 bg-secondary/40">
          <p className="text-sm text-blue-300">
            <strong>{standaloneTasksCount}</strong> standalone task{standaloneTasksCount !== 1 ? 's' : ''}
            {' '}won&apos;t affect your daily score.
          </p>
        </Card>
      )}
    </div>
    </TaskDrag>
  );
}
