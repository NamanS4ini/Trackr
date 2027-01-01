'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Habit, HabitEntry, Vacation } from '@/lib/types';
import { storage } from '@/lib/storage';
import { getToday } from '@/lib/utils-habit';
import { withUndo } from './undo';

interface HabitContextType {
  today: string;
  vacations: Vacation[];
  habits: Habit[];
  entries: HabitEntry[];
  mounted: boolean;
  addHabit: (habit: Habit) => void;
  updateHabit: (id: string, updates: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  toggleEntry: (habitId: string, date: string, note?: string) => void;
  updateEntryNote: (habitId: string, date: string, note: string) => void;
  reorderHabits: (habitIds: string[]) => void;
  refreshData: () => void;
}

const HabitContext = createContext<HabitContextType | undefined>(undefined);

export function HabitProvider({ children }: { children: ReactNode }) {
  const [today, setToday] = useState(getToday);
  const [vacations, setVacations] = useState<Vacation[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [entries, setEntries] = useState<HabitEntry[]>([]);
  const [mounted, setMounted] = useState(false);

  const loadData = () => {
    setVacations(storage.getVacations());
    setHabits(storage.getHabits());
    setEntries(storage.getEntries(getToday()));
  };

  useEffect(() => {
    const checkDay = () => {
      try {
        storage.checkAndArchiveIfNewYear();
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'QuotaExceededError')) throw error;
      }
      setToday(getToday());
    };
    checkDay();
    const timer = window.setInterval(checkDay, 60_000);
    window.addEventListener('focus', checkDay);
    document.addEventListener('visibilitychange', checkDay);
    loadData();
    setMounted(true);

    const handleSync = () => {
      loadData();
    };

    window.addEventListener('storage', handleSync);
    window.addEventListener('trackr-sync', handleSync);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', checkDay);
      document.removeEventListener('visibilitychange', checkDay);
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('trackr-sync', handleSync);
    };
  }, [today]);

  const addHabit = (habit: Habit) => {
    storage.addHabit(habit);
    loadData();
  };

  const updateHabit = (id: string, updates: Partial<Habit>) => {
    storage.updateHabit(id, updates);
    loadData();
  };

  const deleteHabit = (id: string) => {
    withUndo('Habit deleted', () => storage.deleteHabit(id));
    loadData();
  };

  const toggleEntry = (habitId: string, date: string, note?: string) => {
    storage.toggleEntry(habitId, date, note);
    loadData();
  };

  const updateEntryNote = (habitId: string, date: string, note: string) => {
    const save = () => storage.updateEntryNote(habitId, date, note);
    if (!note.trim() && entries.find(e => e.habitId === habitId && e.date === date)?.note) {
      withUndo('Habit note deleted', save);
    } else save();
    loadData();
  };

  const reorderHabits = (habitIds: string[]) => {
    storage.reorderHabits(habitIds);
    loadData();
  };

  const refreshData = () => {
    loadData();
  };

  return (
    <HabitContext.Provider
      value={{
        today,
        vacations,
        habits,
        entries,
        mounted,
        addHabit,
        updateHabit,
        deleteHabit,
        toggleEntry,
        updateEntryNote,
        reorderHabits,
        refreshData,
      }}
    >
      {children}
    </HabitContext.Provider>
  );
}

export function useHabits() {
  const context = useContext(HabitContext);
  if (context === undefined) {
    throw new Error('useHabits must be used within a HabitProvider');
  }
  return context;
}
