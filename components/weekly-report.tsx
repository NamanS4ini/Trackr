'use client';

import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { weeklyReport } from '@/lib/weekly-report';
import { cn } from '@/lib/utils';
import { useHabits } from './habit-provider';
import { Button } from './ui/button';
import { Card } from './ui/card';

const delta = (n: number) => (n > 0 ? '+' : '') + n;

export function WeeklyReport() {
  const { today, habits, entries, vacations } = useHabits();
  const [offset, setOffset] = useState(0);
  const report = useMemo(() => weeklyReport(habits, entries, today, offset, vacations), [habits, entries, today, offset, vacations]);
  const { days, rows, completed, total, points, pointChange, elapsed, weekLabels } = report;
  return (
    <Card className="gap-5 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Weekly report</h2>
          <p className="text-sm text-muted-foreground">{format(days[0].day, 'MMM d')} – {format(days[6].day, 'MMM d, yyyy')}</p>
        </div>
        <div className="flex gap-1.5">
          <Button size="icon" variant="outline" aria-label="Previous week" onClick={() => setOffset(offset + 1)}><ChevronLeft /></Button>
          <Button variant="outline" onClick={() => setOffset(0)}>This week</Button>
          <Button size="icon" variant="outline" aria-label="Next week" disabled={!offset} onClick={() => setOffset(offset - 1)}><ChevronRight /></Button>
        </div>
      </header>
      <div className="grid grid-cols-3 gap-2 rounded-lg border bg-zinc-950/50 p-3 sm:p-4">
        {[[points.toFixed(1), 'Points'], [completed + '/' + total, 'Habits done'], [total ? Math.round(completed / total * 100) + '%' : '—', 'Consistency']].map(([value, label]) => (
          <div className="text-center" key={label}>
            <div className="text-lg font-semibold tabular-nums sm:text-2xl">{value}</div>
            <div className="text-xs text-zinc-400">{label}</div>
          </div>
        ))}
      </div>
      <p className="text-sm text-zinc-400">
        <span className={cn('font-medium', pointChange > 0 && 'text-emerald-400', pointChange < 0 && 'text-amber-300')}>{delta(pointChange)} pts</span>
        {' compared with the same days last week. '}Based on current active schedules through {format(days[elapsed - 1].day, 'EEE, MMM d')}.
      </p>
      {rows.length > 0 ? (
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[310px] text-xs sm:min-w-[510px] sm:text-sm">
            <caption className="caption-bottom pt-3 text-left text-xs text-zinc-400">
              Green means done. Gray means pending or missed. A dash means no scheduled habit. Bars show four weeks, oldest first. Changes are in percentage points (pp).
            </caption>
            <thead className="text-xs text-zinc-400">
              <tr>
                <th className="pb-3 text-left font-medium">Habit</th>
                {days.map(d => <th key={d.date} className="min-w-5 pb-3 font-medium">
                  <span className="sm:hidden" aria-hidden>{format(d.day, 'EEEEE')}</span>
                  <span className="max-sm:sr-only">{format(d.day, 'EEE')}</span>
                </th>)}
                <th className="px-1 pb-3 font-medium">4 weeks</th>
                <th className="pb-3 text-right font-medium">Rate</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ habit, current, rates, change }) => (
                <tr key={habit.id} className="border-t border-zinc-800">
                  <th className="max-w-20 py-3 pr-2 text-left font-medium wrap-anywhere sm:max-w-44">{habit.name}</th>
                  {days.map(d => {
                    const due = d.scheduled.includes(habit);
                    const done = d.done.has(habit.id);
                    const future = d.date > today;
                    const label = !due ? 'Off' : future ? 'Upcoming' : done ? 'Completed' : d.date === today ? 'Pending' : 'Missed';
                    return (
                      <td key={d.date} className="text-center" title={d.date + ' · ' + label}>
                        <span className="sr-only">{label}</span>
                        {!due ? <span aria-hidden className="text-zinc-600">–</span> :
                          <span aria-hidden className={cn('mx-auto grid size-4 place-items-center rounded-[5px] sm:size-5', future ? 'border border-zinc-700' : done ? 'bg-emerald-500/20 text-emerald-300' : 'bg-zinc-800')}>
                            {done && !future && <Check className="size-3.5" />}
                          </span>}
                      </td>
                    );
                  })}
                  <td>
                    <div className="mx-auto flex h-8 w-fit items-end gap-0.5 sm:gap-1">
                      {rates.map((r, i) => {
                        const label = weekLabels[i] + ' · ' + (r.percent === null ? 'No scheduled days' : r.percent + '%');
                        return <span key={label} title={label} className={cn('w-1.5 rounded-sm sm:w-2', r.percent === null ? 'bg-zinc-800' : i === 3 ? 'bg-blue-400' : 'bg-blue-700')}
                          style={{ height: Math.max(6, r.percent ?? 0) + '%' }}><span className="sr-only">{label}</span></span>;
                      })}
                    </div>
                  </td>
                  <td className="text-right tabular-nums">
                    {current.percent === null ? '—' : current.percent + '%'}
                    {change !== null && <span className={cn('block text-xs text-zinc-500', change > 0 && 'text-emerald-400', change < 0 && 'text-amber-300')}>{delta(change)} pp</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-sm text-zinc-400">No habits were scheduled for this period.</p>}
    </Card>
  );
}
