'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import { isTaskDate } from '@/lib/recurrence';
import { storage } from '@/lib/storage';
import { useHabits } from './habit-provider';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';

export function SearchButton() {
  return <Button size="icon" variant="ghost" aria-label="Search" title="Search (Ctrl or ⌘ + K)"
    onClick={() => window.dispatchEvent(new Event('trackr-search'))}><Search /></Button>;
}

function Results() {
  const { habits, entries } = useHabits();
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(25);
  const index = useMemo(() => {
    const names = new Map(habits.map(h => [h.id, h.name]));
    return [
      ...habits.map(h => ({
        label: h.archived ? 'Archived habit' : 'Habit', title: h.name, text: h.description,
        href: h.archived ? '/manage#archived' : '/manage#habit-' + encodeURIComponent(h.id),
      })),
      ...storage.getPlannedTasks().filter(t => isTaskDate(t.date)).sort((a,b) => b.date.localeCompare(a.date)).map(t => ({
        label: 'Task · ' + t.date, title: t.title, text: t.description,
        href: '/plan?date=' + t.date + '#task-' + encodeURIComponent(t.id),
      })),
      ...storage.getDayNotes().map(n => ({ label: 'Daily note', title: n.date, text: n.note, href: '/notes/' + n.date })),
      ...entries.filter(e => e.note).map(e => ({
        label: 'Habit note · ' + e.date, title: names.get(e.habitId) ?? e.date, text: e.note, href: '/notes/' + e.date,
      })),
    ];
  }, [habits, entries]);
  const term = query.toLowerCase().trim();
  const matches = term ? index.filter(r => [r.title, r.text, r.label].some(v => v?.toLowerCase().includes(term))) : [];
  return (
    <>
      <Input autoFocus aria-label="Search your data" placeholder="Search by name, description, date or note…" value={query}
        onChange={e => { setQuery(e.target.value); setLimit(25); }}
        onKeyDown={e => { if (e.key === 'Enter' && matches[0]) window.location.assign(matches[0].href); }} />
      {term && <p role="status" className="text-xs text-muted-foreground">{matches.length} results</p>}
      <div className="max-h-[52dvh] overflow-auto">
        {matches.slice(0, limit).map((r,i) => <a key={i} href={r.href}
          className="group block rounded-lg p-3 wrap-anywhere first:bg-secondary/70 hover:bg-accent focus:bg-accent">
          <span className="flex items-center justify-between text-xs text-primary">{r.label}<ArrowUpRight className="size-4" /></span>
          <span className="font-medium">{r.title}</span>
          <span className="line-clamp-2 text-sm text-muted-foreground">{r.text}</span>
        </a>)}
        {matches.length > limit && <Button variant="outline" onClick={() => setLimit(n => n + 25)}>More results</Button>}
      </div>
    </>
  );
}

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    const shortcut = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k' || e.isComposing || document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      show();
    };
    window.addEventListener('trackr-search', show);
    window.addEventListener('keydown', shortcut);
    return () => {
      window.removeEventListener('trackr-search', show);
      window.removeEventListener('keydown', shortcut);
    };
  }, []);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Search Trackr</DialogTitle>
        <DialogDescription>Find habits, saved tasks and notes. Enter opens the first result.</DialogDescription>
      </DialogHeader>
      <div className="grid min-w-0 gap-3" onClick={event => {
        if (event.target instanceof Element && event.target.closest('a')) setOpen(false);
      }}><Results /></div>
    </DialogContent>
  </Dialog>;
}
