'use client';

import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Habit, PlannedTask, Priority, PRIORITY_VALUES } from '@/lib/types';
import { Clock, Globe, Shield } from 'lucide-react';
import { DAYS } from '@/lib/recurrence';
import { RepeatPicker } from './repeat-picker';

interface EditTaskDialogProps {
  task: PlannedTask | null;
  habits: Habit[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (id: string, updates: Partial<PlannedTask>, mode?: 'day-only' | 'all-future') => void;
  mode?: 'day-only' | 'all-future';
}

export function EditTaskDialog({ task, habits, open, onOpenChange, onSave, mode = 'day-only' }: EditTaskDialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [habitId, setHabitId] = useState<string>('none');
  const [recurring, setRecurring] = useState(false);
  const [days, setDays] = useState(DAYS);
  const [priority, setPriority] = useState<Priority>('medium');
  const [scheduledStart, setScheduledStart] = useState('');
  const [scheduledEnd, setScheduledEnd] = useState('');
  const [url, setUrl] = useState('');
  const [blockListText, setBlockListText] = useState('');

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDays(task.repeatDays?.length ? task.repeatDays : DAYS);
      setDescription(task.description ?? '');
      setHabitId(task.habitId ?? 'none');
      // If editing only this date and the original task is recurring,
      // we want to replace the recurring instance for this day only,
      // so disable and clear the recurring checkbox in the dialog.
      if (mode === 'day-only' && task.recurring) {
        setRecurring(false);
      } else {
        setRecurring(!!task.recurring);
      }
      setPriority(task.priority);
      setScheduledStart(task.scheduledStart ?? '');
      setScheduledEnd(task.scheduledEnd ?? '');
      setUrl(task.url ?? '');
      setBlockListText(task.blockList ? task.blockList.join(', ') : '');
    }
  }, [task, mode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !title.trim()) return;
    const parsedBlockList = blockListText
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const updates: Partial<PlannedTask> = {
      title: title.trim(),
      description: description.trim() || undefined,
      habitId: habitId !== 'none' ? habitId : undefined,
      // If editing only this date and the original task was recurring,
      // ensure this instance becomes non-recurring (an exception for that day).
      recurring: mode === 'day-only' && task?.recurring ? false : recurring,
      repeatDays: recurring ? days : undefined,
      priority,
      scheduledStart: scheduledStart || undefined,
      scheduledEnd: scheduledEnd || undefined,
      url: url.trim() || undefined,
      blockList: parsedBlockList.length > 0 ? parsedBlockList : undefined,
    };

    onSave(task.id, updates, mode);
    onOpenChange(false);
  };

  const activeHabits = habits.filter(h => !h.archived).sort((a, b) => (a.order || 0) - (b.order || 0));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-125">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Edit Task</DialogTitle>
            <DialogDescription>Update task details. For recurring tasks choose whether to apply changes to this date only or to all future occurrences.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="title">Task Title *</Label>
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description (Optional)</Label>
              <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="habit">Link to Habit (Optional)</Label>
              <Select value={habitId} onValueChange={setHabitId}>
                <SelectTrigger id="habit"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No habit (standalone task)</SelectItem>
                  {activeHabits.map(h => (
                    <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox id="recurring" disabled={mode === 'day-only' && !!task?.recurring} checked={recurring} onCheckedChange={(c) => setRecurring(c as boolean)} />
              <div className="grid gap-0.5">
                <Label htmlFor="recurring" className="cursor-pointer">Recurring Task</Label>
                <p className="text-xs text-muted-foreground">
                  {mode === 'day-only' && task?.recurring
                    ? 'Only this date will change. The schedule will continue.'
                    : task?.recurring && !recurring
                      ? 'Keep this task on the selected date and stop future repeats.'
                      : 'Repeat on a schedule, even if you miss a day.'}
                </p>
              </div>
            </div>
            {recurring && task && <RepeatPicker task={task} date={task.date} days={days} onChange={setDays} />}
            <div className="grid gap-2">
              <Label htmlFor="priority">Priority {habitId !== 'none' && <span className="text-muted-foreground">
                · {PRIORITY_VALUES[priority]} {priority === 'low' ? 'point' : 'points'}
              </span>}</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
                <SelectTrigger id="priority"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Scheduled Time */}
            <div className="grid gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <Label>Scheduled Time <span className="text-muted-foreground font-normal">(optional)</span></Label>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 grid gap-1">
                  <Label htmlFor="edit-start-time" className="text-xs text-muted-foreground">Start</Label>
                  <input
                    id="edit-start-time"
                    type="time"
                    value={scheduledStart}
                    onChange={(e) => setScheduledStart(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
                <span className="text-muted-foreground mt-5">–</span>
                <div className="flex-1 grid gap-1">
                  <Label htmlFor="edit-end-time" className="text-xs text-muted-foreground">End</Label>
                  <input
                    id="edit-end-time"
                    type="time"
                    value={scheduledEnd}
                    onChange={(e) => setScheduledEnd(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Sets when this task should be done — enables live status tracking</p>
            </div>

            {/* Extension Integration */}
            <div className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-blue-400" />
                Browser Focus & Extension
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="edit-task-url" className="text-xs flex items-center gap-1.5">
                  <Globe className="h-3 w-3 text-muted-foreground" />
                  Auto-Open Website on Start <span className="text-muted-foreground font-normal">(optional)</span>
                </Label>
                <Input
                  id="edit-task-url"
                  type="url"
                  placeholder="https://leetcode.com/problemset/all/"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="edit-task-blocklist" className="text-xs flex items-center gap-1.5">
                  <Shield className="h-3 w-3 text-rose-400" />
                  Block Sites During Window <span className="text-muted-foreground font-normal">(wildcards allowed)</span>
                </Label>
                <Input
                  id="edit-task-blocklist"
                  placeholder="*.youtube.com, twitter.com, reddit.com/* (or * to block all)"
                  value={blockListText}
                  onChange={(e) => setBlockListText(e.target.value)}
                  className="h-8 text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  Sites will be blocked during scheduled time and unblocked as soon as task is marked done.
                </p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
