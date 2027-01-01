'use client';

import { useHabits } from '@/components/habit-provider';
import { PlannerView } from '@/components/planner-view';
import { storage } from '@/lib/storage';
import { PlannedTask } from '@/lib/types';
import { isMatch } from 'date-fns';
import { useState, useEffect } from 'react';
import AppLayout from '@/components/app-layout';
import { withUndo } from '@/components/undo';
import { firstOccurrence } from '@/lib/recurrence';

export default function PlanPage() {
  const { today, habits, mounted, refreshData } = useHabits();
  const [chosenDate, setChosenDate] = useState<string | null>(null);
  const selectedDate = chosenDate ?? today;
  const [tasks, setTasks] = useState<PlannedTask[]>([]);

  useEffect(() => {
    const date = new URLSearchParams(window.location.search).get('date');
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date) && isMatch(date, 'yyyy-MM-dd')) setChosenDate(date);
  }, []);

  useEffect(() => {
    if (window.location.hash.startsWith('#task-')) {
      document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView({ block: 'center' });
    }
  }, [tasks]);

  const loadTasks = (date: string) => {
    const dateTasks = storage.getPlannedTasksForDate(date);
    setTasks(dateTasks);
  };

  useEffect(() => {
    if (mounted) {
      loadTasks(selectedDate);
    }

    const handleSync = () => {
      loadTasks(selectedDate);
    };

    window.addEventListener('storage', handleSync);
    window.addEventListener('trackr-sync', handleSync);
    return () => {
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('trackr-sync', handleSync);
    };
  }, [mounted, selectedDate]);

  const handleAddTask = (task: PlannedTask) => {
    storage.addPlannedTask(task);
    if (task.recurring) handleDateChange(firstOccurrence(task.date, task.repeatDays));
    refreshData();
    loadTasks(selectedDate);
  };

  const handleToggleTask = (taskId: string) => {
    storage.toggleTaskCompletion(taskId);
    refreshData();
    loadTasks(selectedDate);
  };

  const handleDeleteTask = (taskId: string, mode: 'day-only' | 'all-future' = 'day-only') => {
    withUndo(mode === 'all-future' ? 'Schedule ended' : 'Task deleted',
      () => storage.deletePlannedTask(taskId, mode));
    refreshData();
    loadTasks(selectedDate);
  };

  const handleEditTask = (taskId: string, updates: Partial<PlannedTask>, mode: 'day-only' | 'all-future' = 'day-only') => {
    storage.updatePlannedTask(taskId, updates, mode);
    refreshData();
    loadTasks(selectedDate);
  };

  const handleDateChange = (date: string) => {
    if (window.location.search || window.location.hash) window.history.replaceState(null, '', '/plan');
    setChosenDate(date === today ? null : date);
  };

  if (!mounted) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-muted-foreground">Loading planner...</div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout quickDate={selectedDate}>
      <PlannerView
        selectedDate={selectedDate}
        habits={habits}
        tasks={tasks}
        onAddTask={handleAddTask}
        onToggleTask={handleToggleTask}
        onDeleteTask={handleDeleteTask}
        onEditTask={handleEditTask}
        onDateChange={handleDateChange}
      />
    </AppLayout>
  );
}
