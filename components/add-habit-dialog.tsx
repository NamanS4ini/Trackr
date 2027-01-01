'use client';

import { HabitOptions, readHabitOptions } from './habit-goal';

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Habit, Priority } from '@/lib/types';
import { generateId, getToday, getNextOrder } from '@/lib/utils-habit';
import { Plus, RefreshCw, Clock, Globe, Shield } from 'lucide-react';
import { storage } from '@/lib/storage';

interface AddHabitDialogProps {
  onAdd: (habit: Habit) => void;
}

const HABIT_COLORS = [
  '#3b82f6', // blue
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#f59e0b', // amber
  '#10b981', // emerald
  '#06b6d4', // cyan
  '#f97316', // orange
  '#6366f1', // indigo
];

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface RotationOption {
  type: 'none' | 'existing-group' | 'pair-with';
  groupId?: string;
  groupName?: string;
  habitId?: string;
  habitName?: string;
  label: string;
}

export function AddHabitDialog({ onAdd }: AddHabitDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [color, setColor] = useState(HABIT_COLORS[0]);
  const [activeDays, setActiveDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [rotationSelection, setRotationSelection] = useState('none');
  const [rotationGroupName, setRotationGroupName] = useState('');
  const [scheduledStart, setScheduledStart] = useState('');
  const [scheduledEnd, setScheduledEnd] = useState('');
  const [url, setUrl] = useState('');
  const [blockListText, setBlockListText] = useState('');

  const getRotationOptions = (): RotationOption[] => {
    const allHabits = storage.getHabits().filter(h => !h.archived);
    const options: RotationOption[] = [
      { type: 'none', label: 'No rotation' },
    ];

    // Collect existing groups
    const groups = new Map<string, { name?: string; members: Habit[] }>();
    allHabits.forEach(h => {
      if (h.rotationGroupId) {
        if (!groups.has(h.rotationGroupId)) {
          groups.set(h.rotationGroupId, { name: h.rotationGroupName, members: [] });
        }
        groups.get(h.rotationGroupId)!.members.push(h);
      }
    });

    // Add existing groups
    groups.forEach((group, groupId) => {
      const memberNames = group.members
        .sort((a, b) => (a.rotationGroupOrder ?? 0) - (b.rotationGroupOrder ?? 0))
        .map(h => h.name)
        .join(' ↔ ');
      const displayName = group.name || memberNames;
      options.push({
        type: 'existing-group',
        groupId,
        groupName: group.name,
        label: `Join: ${displayName}`,
      });
    });

    // Add ungrouped habits for pairing
    const ungroupedHabits = allHabits.filter(h => !h.rotationGroupId);
    ungroupedHabits.forEach(h => {
      options.push({
        type: 'pair-with',
        habitId: h.id,
        habitName: h.name,
        label: `Pair with: ${h.name}`,
      });
    });

    return options;
  };

  const toggleDay = (day: number) => {
    setActiveDays(prev => {
      if (prev.includes(day)) {
        return prev.filter(d => d !== day);
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const existingHabits = storage.getHabits();

    // Determine scheduling fields
    const isAllDays = activeDays.length === 7 || activeDays.length === 0;
    const finalActiveDays = isAllDays ? undefined : activeDays;

    // Determine rotation group
    let finalRotationGroupId: string | undefined;
    let finalRotationGroupOrder: number | undefined;
    let finalRotationGroupName: string | undefined;

    if (rotationSelection !== 'none') {
      const options = getRotationOptions();
      const selected = options.find(o => {
        if (o.type === 'existing-group') return `group-${o.groupId}` === rotationSelection;
        if (o.type === 'pair-with') return `pair-${o.habitId}` === rotationSelection;
        return false;
      });

      if (selected?.type === 'existing-group' && selected.groupId) {
        // Join existing group
        finalRotationGroupId = selected.groupId;
        const groupMembers = existingHabits.filter(
          h => h.rotationGroupId === selected.groupId
        );
        finalRotationGroupOrder = groupMembers.length;
        finalRotationGroupName = rotationGroupName.trim() || selected.groupName;

        // Sync activeDays with existing group members
        const existingMember = groupMembers[0];
        if (existingMember?.activeDays) {
          // Use the group's existing schedule if user hasn't customized
        }
      } else if (selected?.type === 'pair-with' && selected.habitId) {
        // Create new group by pairing with an existing habit
        finalRotationGroupId = generateId();
        finalRotationGroupOrder = 1;
        finalRotationGroupName = rotationGroupName.trim() || undefined;

        // Update the paired habit to join this group
        storage.updateHabit(selected.habitId, {
          rotationGroupId: finalRotationGroupId,
          rotationGroupOrder: 0,
          rotationGroupName: finalRotationGroupName,
          activeDays: finalActiveDays,
        });
      }
    }

    const habit: Habit = {
      id: generateId(),
      name: name.trim(),
      description: description.trim(),
      priority,
      color,
      ...readHabitOptions(e.currentTarget as HTMLFormElement),
      createdAt: getToday(),
      archived: false,
      order: getNextOrder(existingHabits),
      activeDays: finalActiveDays,
      rotationGroupId: finalRotationGroupId,
      rotationGroupOrder: finalRotationGroupOrder,
      rotationGroupName: finalRotationGroupName,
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

    onAdd(habit);
    resetForm();
    setOpen(false);
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setPriority('medium');
    setColor(HABIT_COLORS[0]);
    setActiveDays([0, 1, 2, 3, 4, 5, 6]);
    setRotationSelection('none');
    setRotationGroupName('');
    setScheduledStart('');
    setScheduledEnd('');
    setUrl('');
    setBlockListText('');
  };

  const rotationOptions = open ? getRotationOptions() : [];

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          Add Habit
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Add New Habit</DialogTitle>
            <DialogDescription>
              Create a new habit to track. Set priority to calculate your daily score.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Morning Exercise"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional notes about this habit"
                rows={3}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="priority">Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
                <SelectTrigger id="priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low (1 point)</SelectItem>
                  <SelectItem value="medium">Medium (2 points)</SelectItem>
                  <SelectItem value="high">High (3 points)</SelectItem>
                  <SelectItem value="critical">Critical (5 points)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <HabitOptions />
            <div className="grid gap-2">
              <Label>Color</Label>
              <div className="grid max-w-80 grid-cols-8 gap-1.5">
                {HABIT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    aria-label={`Choose color ${c}`}
                    aria-pressed={c === color}
                    className="aspect-square w-full rounded-full border-2 transition-transform"
                    style={{
                      backgroundColor: c,
                      borderColor: c === color ? '#ffffff' : 'transparent',
                      transform: c === color ? 'scale(1.1)' : 'scale(1)',
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Active Days Picker */}
            <div className="grid gap-2">
              <Label>Active Days</Label>
              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                {DAY_LABELS.map((label, index) => {
                  const isActive = activeDays.includes(index);
                  return (
                    <button
                      key={index}
                      type="button"
                      onClick={() => toggleDay(index)}
                      aria-pressed={isActive}
                      className={`h-9 rounded-md text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-primary/20 text-blue-200 hover:bg-primary/30'
                          : 'bg-secondary/60 text-muted-foreground hover:bg-secondary'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                {activeDays.length === 7 || activeDays.length === 0
                  ? 'Shows every day'
                  : `Shows on ${activeDays.map(d => DAY_LABELS[d]).join(', ')}`}
              </p>
            </div>

            {/* Rotation Group */}
            <div className="grid gap-2">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-muted-foreground" />
                <Label>Rotation Group</Label>
              </div>
              <Select value={rotationSelection} onValueChange={setRotationSelection}>
                <SelectTrigger>
                  <SelectValue placeholder="No rotation" />
                </SelectTrigger>
                <SelectContent>
                  {rotationOptions.map((opt) => {
                    const value = opt.type === 'none'
                      ? 'none'
                      : opt.type === 'existing-group'
                        ? `group-${opt.groupId}`
                        : `pair-${opt.habitId}`;
                    return (
                      <SelectItem key={value} value={value}>
                        {opt.label}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              {rotationSelection !== 'none' && (
                <div className="grid gap-2 mt-1">
                  <Input
                    value={rotationGroupName}
                    onChange={(e) => setRotationGroupName(e.target.value)}
                    placeholder="Group name (optional)"
                    className="text-sm"
                  />
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Rotation groups alternate habits so only one from the group shows per day
              </p>
            </div>

            {/* Scheduled Time (for habits without tasks) */}
            <div className="grid gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <Label>Scheduled time (optional)</Label>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex-1 grid gap-1">
                  <Label htmlFor="habit-start-time" className="text-xs text-muted-foreground">Start</Label>
                  <input
                    id="habit-start-time"
                    type="time"
                    value={scheduledStart}
                    onChange={(e) => setScheduledStart(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
                <span className="text-muted-foreground mt-5">–</span>
                <div className="flex-1 grid gap-1">
                  <Label htmlFor="habit-end-time" className="text-xs text-muted-foreground">End</Label>
                  <input
                    id="habit-end-time"
                    type="time"
                    value={scheduledEnd}
                    onChange={(e) => setScheduledEnd(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">If this habit has no tasks, this sets its scheduled window for live status tracking</p>
            </div>

            {/* Extension Integration */}
            <div className="rounded-lg border border-border/60 bg-muted/20 p-3 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-blue-400" />
                Browser Focus & Extension
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="habit-url" className="text-xs flex items-center gap-1.5">
                  <Globe className="h-3 w-3 text-muted-foreground" />
                  Auto-Open Website on Start <span className="text-muted-foreground font-normal">(optional)</span>
                </Label>
                <Input
                  id="habit-url"
                  type="url"
                  placeholder="https://leetcode.com/problemset/all/"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="h-8 text-xs"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="habit-blocklist" className="text-xs flex items-center gap-1.5">
                  <Shield className="h-3 w-3 text-rose-400" />
                  Block Sites During Window <span className="text-muted-foreground font-normal">(wildcards allowed)</span>
                </Label>
                <Input
                  id="habit-blocklist"
                  placeholder="*.youtube.com, twitter.com, reddit.com/* (or * to block all)"
                  value={blockListText}
                  onChange={(e) => setBlockListText(e.target.value)}
                  className="h-8 text-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  Sites will be blocked during scheduled time and unblocked as soon as habit is completed.
                </p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={!name.trim() || (activeDays.length === 0)}>
              Add Habit
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
