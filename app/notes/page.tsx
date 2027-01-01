'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import AppLayout from '@/components/app-layout';
import NoteDetail from '@/components/note-detail';
import { storage } from '@/lib/storage';
import { DayNote } from '@/lib/types';
import { format, parseISO } from 'date-fns';
import { FileText, ChevronRight, StickyNote } from 'lucide-react';

interface DateWithNotes {
  date: string;
  dayNote?: DayNote;
  hasHabitNotes: boolean;
}

export default function NotesPage() {
  const [datesWithNotes, setDatesWithNotes] = useState<DateWithNotes[]>([]);
  const [mounted, setMounted] = useState(false);
  const [offlineDate, setOfflineDate] = useState<string>();

  useEffect(() => {
    setMounted(true);
    const date = new URLSearchParams(window.location.search).get('date');
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(parseISO(date).getTime())) {
      setOfflineDate(date);
    }
    
    // Get all dates with daily notes
    const dayNotes = storage.getDayNotes();
    const dayNotesMap = new Map(dayNotes.map(note => [note.date, note]));
    
    // Get all dates with habit notes
    const entries = storage.getEntries();
    const datesWithHabitNotes = new Set(
      entries.filter(entry => entry.note && entry.note.trim()).map(entry => entry.date)
    );
    
    // Combine all unique dates
    const allDates = new Set([...dayNotesMap.keys(), ...datesWithHabitNotes]);
    
    const combined: DateWithNotes[] = Array.from(allDates).map(date => ({
      date,
      dayNote: dayNotesMap.get(date),
      hasHabitNotes: datesWithHabitNotes.has(date)
    }));
    
    // Sort by date descending
    combined.sort((a, b) => b.date.localeCompare(a.date));
    
    setDatesWithNotes(combined);
  }, []);

  if (offlineDate) return <NoteDetail date={offlineDate} />;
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
        <div className="flex items-center gap-3">
          <h1 className="workspace-title">Daily notes</h1>
          <Badge variant="outline" className="ml-2">
            {datesWithNotes.length} {datesWithNotes.length === 1 ? 'date' : 'dates'}
          </Badge>
        </div>

        {datesWithNotes.length === 0 ? (
          <Card className="border-zinc-800">
            <CardContent className="px-5 py-10 text-center text-muted-foreground">
              <FileText className="size-12 rounded-xl bg-primary/10 p-3 text-primary mx-auto mb-4" />
              <p className="text-lg font-medium text-foreground mb-2">No notes yet</p>
              <p className="text-sm">
                Your daily notes and habit notes will appear here.
              </p>
              <Link className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline" href="/track">Write a note in Track <ChevronRight className="size-4" /></Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {datesWithNotes.map((item, index) => {
              const date = parseISO(item.date);
              const isToday = item.date === format(new Date(), 'yyyy-MM-dd');
              
              return (
                <motion.div
                  key={item.date}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: Math.min(index, 5) * 0.04 }}
                >
                  <Link href={`/notes/${item.date}`}>
                    <Card className="py-0 hover:border-primary/40 hover:bg-secondary transition-colors cursor-pointer group">
                      <CardContent className="p-4">
                        <div className="flex items-start gap-4">
                          <div className="flex-shrink-0">
                            <div className={`flex flex-col items-center justify-center w-16 h-16 rounded-lg ${
                              isToday 
                                ? 'bg-blue-500/20 border-2 border-blue-500' 
                                : 'bg-zinc-800 border border-zinc-700'
                            }`}>
                              <div className={`text-2xl font-bold ${isToday ? 'text-blue-400' : 'text-foreground'}`}>
                                {format(date, 'd')}
                              </div>
                              <div className={`text-xs ${isToday ? 'text-blue-400' : 'text-muted-foreground'}`}>
                                {format(date, 'MMM')}
                              </div>
                            </div>
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                              <h3 className="text-base font-semibold">
                                {format(date, 'EEEE, MMMM d, yyyy')}
                              </h3>
                              {isToday && (
                                <Badge variant="outline" className="text-xs border-blue-500 text-blue-400">
                                  Today
                                </Badge>
                              )}
                              {item.hasHabitNotes && (
                                <StickyNote className="h-4 w-4 text-purple-400" />
                              )}
                            </div>
                            {item.dayNote ? (
                              <p className="text-sm text-muted-foreground wrap-anywhere line-clamp-2">
                                {item.dayNote.note}
                              </p>
                            ) : (
                              <p className="text-sm text-muted-foreground italic">
                                Habit notes only
                              </p>
                            )}
                          </div>

                          <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-foreground transition-colors flex-shrink-0" />
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
