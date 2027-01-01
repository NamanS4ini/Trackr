'use client';

import { Card } from '@/components/ui/card';
import { Habit, HabitEntry } from '@/lib/types';
import { useHabits } from './habit-provider';
import { todayProgress } from '@/lib/utils-habit';
import { TrendingUp, Target, Layers, Award } from 'lucide-react';

interface StatsOverviewProps {
  habits: Habit[];
  entries: HabitEntry[];
}

export function StatsOverview({ habits, entries }: StatsOverviewProps) {
  const { today, vacations } = useHabits();
  const activeHabits = habits.filter(h => !h.archived);
  const { due, done, score: todayScore, percent: completionPercentage } = todayProgress(habits, entries, today, vacations);
  const totalCompletions = entries.filter(e => e.completed).length;

  const stats = [
    {
      title: "Today's score",
      value: todayScore.toFixed(1),
      subtitle: `${done} of ${due.length} habits`,
      icon: Target,
      color: 'var(--chart-1)',
    },
    {
      title: 'Completion',
      value: `${completionPercentage}%`,
      subtitle: 'Today\'s progress',
      icon: TrendingUp,
      color: 'var(--chart-2)',
    },
    {
      title: 'Active habits',
      value: activeHabits.length,
      subtitle: `${habits.filter(h => h.archived).length} archived`,
      icon: Layers,
      color: 'var(--chart-3)',
    },
    {
      title: 'All time',
      value: totalCompletions,
      subtitle: 'Total completions',
      icon: Award,
      color: 'var(--chart-4)',
    },
  ];

  return (
    <Card data-metrics="" className="grid grid-cols-2 gap-0 overflow-hidden py-0 sm:grid-cols-4">
      {stats.map(({ title, value, subtitle, color, icon: Icon }) => (
        <div key={title} className="relative border-l px-4 py-3 odd:max-sm:border-l-0 max-sm:nth-[-n+2]:border-b first:border-l-0 sm:py-5 lg:px-6">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-300 md:text-sm">
            <Icon className="size-4" style={{ color }} />
            {title}
          </div>
          <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">{value}</div>
          <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
        </div>
      ))}
    </Card>
  );
}
