'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Habit, Priority, PlannedTask, PRIORITY_VALUES } from '@/lib/types';
import { generateId } from '@/lib/utils-habit';
import { DAYS } from '@/lib/recurrence';
import { RepeatPicker } from './repeat-picker';
import { Plus, Clock, Globe, Shield } from 'lucide-react';

interface AddTaskDialogProps {
  date: string;
  habits: Habit[];
  existingTasks: PlannedTask[];
  onAddTask: (task: PlannedTask) => void;
  children?: React.ReactNode;
}

export function AddTaskDialog({ date, habits, existingTasks, onAddTask, children }: AddTaskDialogProps) {
  const [open, setOpen] = useState(false);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim()) return;

    const maxOrder = existingTasks.length > 0 
      ? Math.max(...existingTasks.map(t => t.order)) 
      : -1;

    const newTask: PlannedTask = {
      id: generateId(),
      habitId: habitId !== 'none' ? habitId : undefined,
      date,
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      completed: false,
      createdAt: new Date().toISOString(),
      order: maxOrder + 1,
      recurring,
      repeatDays: recurring ? days : undefined,
      scheduledStart: scheduledStart || undefined,
      scheduledEnd: scheduledEnd || undefined,
      url: url.trim() || undefined,
      blockList: blockListText.trim()
        ? blockListText
            .split(/[\n,]+/)
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined,
    };

    onAddTask(newTask);
    
    // Reset form
    setTitle('');
    setDescription('');
    setHabitId('none');
    setPriority('medium');
    setRecurring(false);
    setDays(DAYS);
    setScheduledStart('');
    setScheduledEnd('');
    setUrl('');
    setBlockListText('');
    setOpen(false);
  };

  const activeHabits = habits.filter(h => !h.archived).sort((a, b) => a.order - b.order);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            Add Task
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Add New Task</DialogTitle>
            <DialogDescription>
              Create a task for your daily plan. Optionally link it to a habit.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="title">Task Title *</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What do you need to do?"
                required
              />
            </div>
            
            <div className="grid gap-2">
              <Label htmlFor="description">Description (Optional)</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add more details..."
                rows={3}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="habit">Link to Habit (Optional)</Label>
              <Select value={habitId} onValueChange={setHabitId}>
                <SelectTrigger id="habit">
                  <SelectValue placeholder="No habit (standalone task)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No habit (standalone task)</SelectItem>
                  {activeHabits.map((habit) => (
                    <SelectItem key={habit.id} value={habit.id}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: habit.color }}
                        />
                        {habit.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Linked tasks count towards habit completion
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="recurring"
                checked={recurring}
                onCheckedChange={(checked) => setRecurring(checked as boolean)}
              />
              <div className="grid gap-0.5">
                <Label htmlFor="recurring" className="cursor-pointer">
                  Recurring Task
                </Label>
                <p className="text-xs text-muted-foreground">
                  Repeat on a schedule, even if you miss a day.
                </p>
              </div>
            </div>

            {recurring && <RepeatPicker date={date} days={days} onChange={setDays} />}
            <div className="grid gap-2">
              <Label htmlFor="priority">Priority {habitId !== 'none' && <span className="text-muted-foreground">
                · {PRIORITY_VALUES[priority]} {priority === 'low' ? 'point' : 'points'}
              </span>}</Label>
              <Select value={priority} onValueChange={(value) => setPriority(value as Priority)}>
                <SelectTrigger id="priority">
                  <SelectValue />
                </SelectTrigger>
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
                  <Label htmlFor="start-time" className="text-xs text-muted-foreground">Start</Label>
                  <input
                    id="start-time"
                    type="time"
                    value={scheduledStart}
                    onChange={(e) => setScheduledStart(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
                <span className="text-muted-foreground mt-5">–</span>
                <div className="flex-1 grid gap-1">
                  <Label htmlFor="end-time" className="text-xs text-muted-foreground">End</Label>
                  <input
                    id="end-time"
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
                <Label htmlFor="task-url" className="text-xs flex items-center gap-1.5">
                  <Globe className="h-3 w-3 text-muted-foreground" />
                  Auto-Open Website on Start <span className="text-muted-foreground font-normal">(optional)</span>
                </Label>
                <Input
                  id="task-url"
                  type="url"
                  placeholder="https://leetcode.com/problemset/all/"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="task-blocklist" className="text-xs flex items-center gap-1.5">
                  <Shield className="h-3 w-3 text-rose-400" />
                  Block Sites During Window <span className="text-muted-foreground font-normal">(wildcards allowed)</span>
                </Label>
                <Input
                  id="task-blocklist"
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
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!title.trim()}>
              Add Task
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
