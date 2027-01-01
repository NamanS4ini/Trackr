'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format, parseISO } from 'date-fns';
import { SearchButton } from './global-search';
import { Keyboard, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { storage } from '@/lib/storage';
import { generateId } from '@/lib/utils-habit';
import { useHabits } from './habit-provider';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';

const links: Record<string, string> = { t: 'Track', p: 'Plan', s: 'Schedules', d: 'Dashboard', n: 'Notes', m: 'Manage' };

export function QuickActions({ date }: { date?: string }) {
  const { habits, today } = useHabits();
  const router = useRouter();
  const [panel, setPanel] = useState<'quick' | 'help' | null>(null);
  const [title, setTitle] = useState('');
  const target = date && date >= today ? date : today;

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      const el = event.target;
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey ||
          document.querySelector('[role="dialog"],[role="listbox"],[role="menu"]') ||
          (el instanceof HTMLElement && (el.isContentEditable || el.closest('input,textarea,select,[role="textbox"]')))) return;
      const key = event.key.toLowerCase();
      if (key === 'q') setPanel('quick');
      else if (key === '?') setPanel('help');
      else if (Object.hasOwn(links, key)) {
        const path = '/' + links[key].toLowerCase();
        if (navigator.onLine) router.push(path);
        else window.location.assign(path);
      }
      else return;
      event.preventDefault();
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [router]);

  return (
    <>
      <SearchButton />
      <Button size="icon" variant="ghost" aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)" onClick={() => setPanel('help')}><Keyboard /></Button>
      <Button variant="outline" onClick={() => setPanel('quick')} title="Quick task (Q)"><Plus />Quick task</Button>
      <Dialog open={panel !== null} onOpenChange={open => { if (!open) setPanel(null); }}>
        <DialogContent className="sm:max-w-md">
          {panel === 'help' ? (
            <>
              <DialogHeader>
                <DialogTitle>Keyboard shortcuts</DialogTitle>
                <DialogDescription>Available outside forms and dialogs.</DialogDescription>
              </DialogHeader>
              <dl className="divide-y divide-zinc-800">
                {Object.entries({ 'Ctrl / ⌘ + K': 'Search', q: 'Quick task', ...links, '?': 'Shortcut help' }).map(([key, name]) => (
                  <div key={key} className="flex justify-between py-2 text-sm">
                    <dt>{name}</dt><dd><kbd className="rounded border bg-zinc-900 px-2 py-1 text-xs uppercase">{key}</kbd></dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <form className="space-y-4" onSubmit={event => {
              event.preventDefault();
              if (!title.trim()) return;
              const habitId = new FormData(event.currentTarget).get('habit')?.toString() || undefined;
              const tasks = storage.getPlannedTasksForDate(target);
              storage.addPlannedTask({
                id: generateId(), date: target, title: title.trim(), habitId,
                priority: 'medium', completed: false, createdAt: new Date().toISOString(),
                order: tasks.reduce((max, task) => Math.max(max, task.order + 1), 0),
              });
              setPanel(null);
              setTitle('');
              window.dispatchEvent(new Event('trackr-sync'));
              toast.success('Task added for ' + format(parseISO(target), 'MMM d'));
            }}>
              <DialogHeader>
                <DialogTitle>Quick task</DialogTitle>
                <DialogDescription>{format(parseISO(target), 'EEEE, MMMM d, yyyy')} · Medium priority</DialogDescription>
              </DialogHeader>
              <Input autoFocus required aria-label="Task title" placeholder="What needs doing?" value={title} onChange={e => setTitle(e.target.value)} />
              <Label htmlFor="quick-habit">Link to habit</Label>
              <select id="quick-habit" name="habit" className="w-full rounded-md border bg-zinc-900 p-2 text-sm">
                <option value="">Standalone task</option>
                {habits.filter(h => !h.archived).map(h => <option value={h.id} key={h.id}>{h.name}</option>)}
              </select>
              <Button type="submit" className="w-full" disabled={!title.trim()}>Add task</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
