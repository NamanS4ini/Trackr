'use client';

import { useEffect, useState } from 'react';
import { format, parseISO, subDays } from 'date-fns';
import { Check, History, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { toast } from 'sonner';
import { isTaskDate, seriesKey } from '@/lib/recurrence';
import { storage } from '@/lib/storage';
import { PlannedTask } from '@/lib/types';
import { formatDate, getActiveHabitsForDate, onVacation } from '@/lib/utils-habit';
import { Button } from './ui/button';
import { useHabits } from './habit-provider';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Input } from './ui/input';
import { withUndo } from './undo';

export function moveOccurrence(task: PlannedTask, target: string) {
  // A review can include projected occurrences which don't have a persistent ID yet.
  const actual = storage.getPlannedTasksForDate(task.date).find(t =>
    t.id === task.id || (task.recurring && t.recurring && seriesKey(t) === seriesKey(task)));
  if (!actual || actual.completed) return toast.error('This task has changed. Please refresh.');
  withUndo('Moved to ' + format(parseISO(target), 'MMM d'), () => {
    storage.moveTask(actual.id, target);
    window.dispatchEvent(new Event('trackr-sync'));
  });
}

function Recovery() {
  const { today, habits, entries, vacations } = useHabits();
  const yesterday = formatDate(subDays(parseISO(today), 1));
  const [date, setDate] = useState(yesterday);
  const [target, setTarget] = useState(today);
  const done = new Set(entries.filter(e => e.date === date && e.completed).map(e => e.habitId));
  const missed = getActiveHabitsForDate(habits, date, vacations).filter(h => !done.has(h.id));
  const tasks = storage.previewDay(date).filter(t => !t.completed);
  const older = storage.getPlannedTasks().filter(t =>
    !t.completed && isTaskDate(t.date) && t.date < today && !onVacation(vacations, t.date));
  const days = [...new Set(older.map(t => t.date))].sort().reverse();
  return (
    <>
      <DialogHeader>
        <DialogTitle>Review missed days</DialogTitle>
        <DialogDescription>Look back at missed habits and move unfinished work. Past scores stay the same.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="text-sm">Review day
          <Input className="mt-1" type="date" value={date} max={yesterday} min="0001-01-01"
            onChange={e => { if (e.target.value && e.target.validity.valid) setDate(e.target.value); }} />
        </label>
        <label className="text-sm">Move tasks to
          <Input className="mt-1" type="date" value={target} min={today} max="9999-12-31"
            onChange={e => { if (e.target.value && e.target.validity.valid) setTarget(e.target.value); }} />
        </label>
      </div>
      {days.length > 0 && <label className="grid gap-1 text-sm">Saved days with unfinished tasks
        <select className="rounded-lg border bg-background p-2" value={days.includes(date) ? date : ''} onChange={e => setDate(e.target.value)}>
          <option value="" disabled>Choose a date</option>
          {days.map(d => <option key={d} value={d}>{format(parseISO(d), 'EEE, MMM d, yyyy')}</option>)}
        </select>
      </label>}
      <h3 className="font-medium">Missed habits · {missed.length}</h3>
      <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
        {missed.map(h => <span key={h.id} className="rounded-lg bg-secondary px-2 py-1 wrap-anywhere">{h.name}</span>)}
        {!missed.length && (onVacation(vacations, date) ? 'Vacation day' : 'No missed habits')}
      </div>
      <h3 className="font-medium">Unfinished tasks · {tasks.length}</h3>
      {tasks.some(t => t.recurring) && <p className="text-xs text-muted-foreground">A moved repeat becomes a one-time task. If the new day already has a repeat, both will appear.</p>}
      {tasks.map(t => (
        <div key={t.id} className="flex items-center justify-between gap-3 border-t pt-3">
          <span className="text-sm wrap-anywhere">{t.title}{t.recurring && ' · Recurring'}</span>
          <Button size="sm" onClick={() => moveOccurrence(t, target)}>Move to {format(parseISO(target), 'MMM d')}</Button>
        </div>
      ))}
    </>
  );
}

function FocusTimer({ task, next, onDone }: { task: PlannedTask; next?: PlannedTask; onDone: () => void }) {
  const [minutes, setMinutes] = useState(25);
  const [remaining, setRemaining] = useState(1500);
  const [deadline, setDeadline] = useState<number | null>(null);
  useEffect(() => {
    if (!deadline) return;
    const update = () => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) setDeadline(null);
    };
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [deadline]);
  function reset(duration: number) {
    setMinutes(duration);
    setDeadline(null);
    setRemaining(duration * 60);
  }
  return (
    <div className="space-y-5 text-center">
      <h3 className="text-2xl font-semibold wrap-anywhere">{task.title}</h3>
      {task.scheduledStart && <p className="text-sm text-muted-foreground">{task.scheduledStart}{task.scheduledEnd && ' – ' + task.scheduledEnd}</p>}
      <div role="timer" className="text-6xl font-semibold tracking-tight text-primary tabular-nums">
        {String(Math.floor(remaining/60)).padStart(2, '0')}:{String(remaining % 60).padStart(2, '0')}
      </div>
      {!remaining && <p role="status">Time’s up. Ready to finish?</p>}
      <div className="flex justify-center gap-2">{[15,25,45].map(n =>
        <Button key={n} size="sm" variant={n === minutes ? 'secondary' : 'ghost'} onClick={() => reset(n)}>{n} min</Button>)}</div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="outline" onClick={() => setDeadline(deadline ? null : Date.now() + remaining * 1000)} disabled={!remaining}>
          {deadline ? <><Pause />Pause</> : <><Play />{remaining < minutes * 60 ? 'Resume' : 'Start'}</>}
        </Button>
        <Button variant="outline" size="icon" aria-label="Reset timer" onClick={() => reset(minutes)}><RotateCcw /></Button>
        <Button onClick={onDone}><Check />Complete</Button>
      </div>
      <p className="border-t pt-4 text-sm text-muted-foreground wrap-anywhere">{next ? 'Up next · ' + (next.scheduledStart ?? '') + ' ' + next.title : 'Last task today'}</p>
    </div>
  );
}

function Focus() {
  const { today, refreshData } = useHabits();
  const [selected, setSelected] = useState('');
  const [tasks, setTasks] = useState<PlannedTask[]>([]);
  useEffect(() => {
    const load = () => {
      const now = format(new Date(), 'HH:mm');
      const rank = (task: PlannedTask) => {
        const start = task.scheduledStart;
        if (!start) return 2;
        if (start > now) return 1;
        const end = task.scheduledEnd ?? String(Number(start.slice(0,2)) + 1).padStart(2,'0') + start.slice(2);
        return end >= now ? 0 : 3;
      };
      setTasks(storage.getPlannedTasksForDate(today).filter(t => !t.completed).sort((a,b) =>
        rank(a) - rank(b) || (a.scheduledStart ?? '').localeCompare(b.scheduledStart ?? '')));
    };
    load();
    window.addEventListener('trackr-sync', load);
    window.addEventListener('storage', load);
    return () => {
      window.removeEventListener('trackr-sync', load);
      window.removeEventListener('storage', load);
    };
  }, [today]);
  const current = tasks.find(t => t.id === selected) ?? tasks[0];
  return <>
    <DialogHeader><DialogTitle>Focus mode</DialogTitle>
      <DialogDescription>Today · {tasks.length} remaining. Closing this window ends the timer.</DialogDescription>
    </DialogHeader>
    {tasks.length > 1 && <select aria-label="Focus task" className="w-full rounded-lg border bg-background p-2 text-sm" value={current.id} onChange={e => setSelected(e.target.value)}>
      {tasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
    </select>}
    {current ? <FocusTimer key={current.id} task={current} next={tasks.find(t => t !== current)} onDone={() => {
      storage.toggleTaskCompletion(current.id);
      refreshData();
      window.dispatchEvent(new Event('trackr-sync'));
    }} /> : <p className="py-6 text-center text-muted-foreground">No unfinished tasks for today.</p>}
  </>;
}

export function DayTools() {
  const { today } = useHabits();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Dialog><DialogTrigger asChild><Button size="sm" variant="outline"><Timer />Focus</Button></DialogTrigger>
        <DialogContent><Focus key={today} /></DialogContent>
      </Dialog>
      <Dialog><DialogTrigger asChild><Button size="sm" variant="outline"><History />Review missed days</Button></DialogTrigger>
        <DialogContent><Recovery key={today} /></DialogContent>
      </Dialog>
    </div>
  );
}
