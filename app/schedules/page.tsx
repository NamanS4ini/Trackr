'use client';

import { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import Link from 'next/link';
import { Pause, Play, Plus, Repeat, Square } from 'lucide-react';
import { toast } from 'sonner';
import AppLayout from '@/components/app-layout';
import { useHabits } from '@/components/habit-provider';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmationPopover } from '@/components/ui/confirmation-popover';
import { withUndo } from '@/components/undo';
import { repeatLabel, Schedule } from '@/lib/recurrence';
import { storage } from '@/lib/storage';

const dateLabel = (date: string) => format(parseISO(date), 'MMM d, yyyy');

export default function SchedulesPage() {
  const { today, habits, mounted } = useHabits();
  const [rows, setRows] = useState<Schedule[]>([]);
  useEffect(() => {
    const load = () => setRows(storage.getSchedules(today));
    load();
    window.addEventListener('storage', load);
    window.addEventListener('trackr-sync', load);
    return () => {
      window.removeEventListener('storage', load);
      window.removeEventListener('trackr-sync', load);
    };
  }, [today]);

  function change(row: Schedule, action: 'pause' | 'resume' | 'end') {
    const apply = () => storage.changeSchedule(row.id, action, today);
    if (action === 'end') withUndo('Schedule ended', apply);
    else {
      apply();
      toast.success(action === 'pause' ? 'Schedule paused' : 'Schedule resumed');
    }
    window.dispatchEvent(new Event('trackr-sync'));
  }

  const paused = rows.filter(row => row.paused).length;
  return (
    <AppLayout>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="workspace-title">Recurring tasks</h1>
          <p className="page-caption">Pausing removes pending repeats from today onward. Completed tasks stay in your history.</p>
        </div>
        <Button asChild><Link href="/plan"><Plus />Plan a task</Link></Button>
      </div>
      {mounted && (
        <Card className="gap-0 divide-y divide-zinc-800 py-0">
          <div className="flex items-center gap-3 px-4 py-4 text-sm sm:px-6">
            <Repeat className="size-4 text-blue-400" />
            <span>{rows.length - paused} active</span>
            <span className="text-zinc-400">{paused} paused</span>
          </div>
          {!rows.length && (
            <div className="flex flex-col items-center gap-3 px-5 py-12 text-center">
              <Repeat className="size-10 rounded-xl bg-primary/10 p-2 text-primary" />
              <p className="font-medium">No recurring tasks yet</p>
              <p className="text-sm text-muted-foreground">Choose Recurring Task when adding a task in Plan to see it here.</p>
            </div>
          )}
          {rows.map(row => {
            const habit = habits.find(h => h.id === row.task.habitId);
            const { task } = row;
            return (
              <section key={row.id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="break-all font-semibold">{task.title}</h3>
                    {row.paused && <span className="rounded bg-amber-500/10 px-2 py-1 text-xs text-amber-300">Paused</span>}
                  </div>
                  <p className="mt-1 text-sm text-blue-300">{repeatLabel(task.repeatDays)}{task.scheduledStart && ' · ' + task.scheduledStart}</p>
                  <p className="mt-1 text-xs text-zinc-400">{habit?.name ?? 'Standalone'} · From {dateLabel(row.start)}{row.end && ' · Stops ' + dateLabel(row.end)}</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => change(row, row.paused ? 'resume' : 'pause')}>
                    {row.paused ? <><Play />Resume</> : <><Pause />Pause</>}
                  </Button>
                  <ConfirmationPopover title="End this schedule?" confirmLabel="End schedule"
                    description="Remove pending repeats from today onward. Past dates and completed tasks will stay."
                    trigger={<Button variant="ghost" size="sm" className="text-rose-400"><Square />End</Button>}
                    onConfirm={() => change(row, 'end')} />
                </div>
              </section>
            );
          })}
        </Card>
      )}
    </AppLayout>
  );
}
