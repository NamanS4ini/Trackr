import { CircleAlert, Clock3, Activity } from 'lucide-react';
import { PRIORITY_VALUES, type HabitEntry, type Priority } from '@/lib/types';

export type TimeStatus = 'completed' | 'running' | 'missed' | 'upcoming' | 'no-time';

const statuses = {
  running: { label: 'Running', icon: Activity, style: 'bg-sky-400/12 text-sky-300' },
  missed: { label: 'Missed', icon: CircleAlert, style: 'bg-rose-400/12 text-rose-300' },
  upcoming: { label: 'Upcoming', icon: Clock3, style: 'bg-emerald-400/12 text-emerald-300' },
};

export function TimeStatusPill({ status }: { status: TimeStatus }) {
  if (status === 'completed' || status === 'no-time') return null;
  const { label, icon: Icon, style } = statuses[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${style}`}>
      <Icon className="size-3" aria-hidden />
      {label}
    </span>
  );
}

const priorityStyles = {
  low: 'bg-slate-400/10 text-slate-300',
  medium: 'bg-primary/10 text-primary',
  high: 'bg-amber-400/10 text-amber-300',
  critical: 'bg-rose-400/10 text-rose-300',
};

export function PriorityPill({ priority, points = false }: { priority: Priority; points?: boolean }) {
  const value = PRIORITY_VALUES[priority];
  return (
    <span title={priority + ' priority'} className={`inline-flex shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${priorityStyles[priority]}`}>
      {points ? `${value} ${value === 1 ? 'pt' : 'pts'}` : priority[0].toUpperCase() + priority.slice(1)}
    </span>
  );
}

export function HabitPoints({ priority, taskPoints }: { priority: Priority; taskPoints?: HabitEntry['taskPoints'] }) {
  if (!taskPoints) return <PriorityPill priority={priority} points />;
  return (
    <span className="inline-flex shrink-0 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium tabular-nums text-primary"
      title="Points earned from linked tasks">
      {taskPoints.earned}/{taskPoints.total} pts
    </span>
  );
}

export function HabitDot({ color, icon }: { color: string; icon?: string }) {
  if (icon) return <span aria-hidden className="inline-block max-w-12 truncate align-middle text-lg leading-5">{icon}</span>;
  return <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}
