'use client';

import { useEffect } from 'react';
import { DensitySettings, VacationSettings } from '@/components/appearance';
import { HabitsManager } from '@/components/habits-manager';
import { DataManagement } from '@/components/data-management';
import { InstallSettings } from '@/components/offline-provider';
import { StartPageSettings } from '@/components/start-page-settings';
import { ChartFormatSettings } from '@/components/chart-format-settings';
import { AddHabitDialog } from '@/components/add-habit-dialog';
import { useHabits } from '@/components/habit-provider';
import { calculateHabitStats } from '@/lib/utils-habit';
import { HabitStats } from '@/lib/types';
import AppLayout from '@/components/app-layout';
import { Heart, ListTodo } from 'lucide-react';

export default function ManagePage() {
  const { habits, entries, vacations, addHabit, updateHabit, deleteHabit, reorderHabits, mounted } = useHabits();

  useEffect(() => {
    if (mounted && location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ block: 'center' });
  }, [mounted]);

  if (!mounted) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center py-12">
          <div className="text-muted-foreground">Loading...</div>
        </div>
      </AppLayout>
    );
  }

  const stats: Record<string, HabitStats> = {};
  for (const habit of habits) {
    stats[habit.id] = calculateHabitStats(habit, entries, habits, vacations);
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="workspace-title">Manage</h1>
          <p className="page-caption">Organize your habits, set your preferences and back up your data.</p>
        </div>
        {!habits.some(habit => !habit.archived) ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border bg-card py-8">
            <ListTodo className="size-10 rounded-xl bg-primary/10 p-2 text-primary" />
            <p className="font-medium">No active habits</p>
            <AddHabitDialog onAdd={addHabit} />
          </div>
        ) : (
          <HabitsManager
            habits={habits}
            stats={stats}
            onUpdate={updateHabit}
            onDelete={deleteHabit}
            onReorder={reorderHabits}
          />
        )}
        <VacationSettings />
        <DensitySettings />
        <div className="grid gap-5 md:grid-cols-2">
          <StartPageSettings />
          <ChartFormatSettings />
        </div>
        <InstallSettings />
        <DataManagement 
          habits={habits}
          stats={stats}
          onUpdate={updateHabit}
          onDelete={deleteHabit}
        />
        
        <div className="flex items-center justify-center gap-1 py-4 text-sm text-muted-foreground">
          <span>Made with</span>
          <Heart className="h-3.5 w-3.5 fill-red-500 text-red-500" />
          <span>by</span>
          <a 
            href="https://github.com/namans4ini" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-blue-400 hover:text-blue-300 transition-colors"
          >
            Naman Saini
          </a>
        </div>
      </div>
    </AppLayout>
  );
}
