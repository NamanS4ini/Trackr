'use client';

import { StatsOverview } from '@/components/stats-overview';
import { Insights } from '@/components/insights';
import { WeeklyReport } from '@/components/weekly-report';
import { DashboardCharts } from '@/components/dashboard-charts';
import { YearHeatmap } from '@/components/year-heatmap';
import { useHabits } from '@/components/habit-provider';
import AppLayout from '@/components/app-layout';

export default function DashboardPage() {
  const { habits, entries, mounted } = useHabits();

  if (!mounted) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center py-12">
          <div className="text-muted-foreground">Loading...</div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6">
        <h1 className="workspace-title">Dashboard</h1>
        <StatsOverview habits={habits} entries={entries} />
        <Insights />
        <WeeklyReport />
        <DashboardCharts habits={habits} entries={entries} />
        <YearHeatmap habits={habits} entries={entries} />
      </div>
    </AppLayout>
  );
}
