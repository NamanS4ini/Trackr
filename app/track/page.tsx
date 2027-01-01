'use client';

import Link from 'next/link';
import { format, parseISO } from 'date-fns';
import { ArrowUpRight } from 'lucide-react';
import { todayProgress } from '@/lib/utils-habit';
import { DayTools } from '@/components/day-tools';
import { HabitChecklist } from '@/components/habit-checklist';
import { StatsOverview } from '@/components/stats-overview';
import { useHabits } from '@/components/habit-provider';
import AppLayout from '@/components/app-layout';

export default function TrackPage() {
  const { today, vacations, habits, entries, toggleEntry, updateEntryNote, refreshData, mounted } = useHabits();

  if (!mounted) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center py-12">
          <div className="text-muted-foreground">Loading...</div>
        </div>
      </AppLayout>
    );
  }

  const { percent } = todayProgress(habits, entries, today, vacations);
  return (
    <AppLayout>
      <div className="space-y-6">
        <section className="scenic-banner relative flex min-h-38 flex-col items-start justify-center px-5 sm:min-h-45 sm:px-9">
          <div role="progressbar" aria-label="Daily score" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}
            className="absolute right-4 top-1/2 grid size-19 -translate-y-1/2 place-items-center rounded-full bg-[#07142bec] shadow-xl sm:right-10 sm:size-25 lg:left-80">
            <svg className="absolute inset-0 size-full -rotate-90" viewBox="0 0 100 100" aria-hidden>
              <circle cx="50" cy="50" r="43" fill="none" stroke="#364866" strokeWidth="7" />
              <circle cx="50" cy="50" r="43" fill="none" stroke="var(--chart-2)" strokeWidth="7" strokeLinecap="round"
                pathLength="100" strokeDasharray="100" strokeDashoffset={100-percent} className="transition-[stroke-dashoffset] duration-500" />
            </svg>
            <span className="text-lg font-semibold tabular-nums sm:text-2xl">{percent}%</span>
          </div>
          <p className="text-sm font-medium text-blue-200">{format(parseISO(today), 'EEEE, MMMM d')}</p>
          <h1 className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">Today</h1>
          <Link href="/plan" className="mt-4 inline-flex items-center gap-1 text-sm text-[#ffd4b6] hover:underline">
            Open planner <ArrowUpRight className="size-4" />
          </Link>
        </section>
        <StatsOverview habits={habits} entries={entries} />
        <DayTools />
        <HabitChecklist
          key={today}
          habits={habits}
          entries={entries}
          date={today}
          onToggle={toggleEntry}
          onUpdateNote={updateEntryNote}
          onRefresh={refreshData}
        />
      </div>
    </AppLayout>
  );
}
