'use client';

import { AddHabitDialog } from '@/components/add-habit-dialog';
import { Navigation } from '@/components/navigation';
import { useHabits } from '@/components/habit-provider';
import { QuickActions } from './quick-actions';
import { BackupStatus } from './backup-status';
import { Brand } from './brand';

export default function AppLayout({
  children,
  quickDate,
}: {
  children: React.ReactNode;
  quickDate?: string;
}) {
  const { addHabit } = useHabits();

  return (
    <div className="workspace min-h-screen">
      <header className="border-b bg-[#0a1222]/95">
        <div className="workspace-width">
          <div className="flex min-h-17 items-center justify-between gap-2 sm:min-h-19">
            <Brand />
            <div className="workspace-actions flex items-center gap-2">
              <QuickActions date={quickDate} />
              <AddHabitDialog onAdd={addHabit} />
            </div>
          </div>
          <Navigation />
        </div>
      </header>
      <main className="workspace-width pt-5 pb-16 sm:pt-8">
        <BackupStatus />
        {children}
      </main>
    </div>
  );
}
