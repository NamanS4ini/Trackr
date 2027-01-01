'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { HabitDot } from './habit-indicators';
import { Badge } from '@/components/ui/badge';
import { ConfirmationPopover } from '@/components/ui/confirmation-popover';
import { Habit, HabitStats } from '@/lib/types';
import { Pencil, Trash2, Archive, ArchiveRestore, Calendar, RefreshCw } from 'lucide-react';
import { EditHabitDialog } from './edit-habit-dialog';
import { storage } from '@/lib/storage';

interface HabitCardProps {
  habit: Habit;
  stats: HabitStats;
  onUpdate: (id: string, updates: Partial<Habit>) => void;
  onDelete: (id: string) => void;
}

const PRIORITY_LABELS: Record<string, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export function HabitCard({ habit, stats, onUpdate, onDelete }: HabitCardProps) {
  const [showEdit, setShowEdit] = useState(false);

  const toggleArchive = () => {
    onUpdate(habit.id, { archived: !habit.archived });
  };

  return (
    <>
      <Card className="relative overflow-hidden">

        <CardHeader className="pl-4">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <CardTitle className="text-lg"><span className="mr-2 inline-flex align-middle"><HabitDot color={habit.color} icon={habit.icon} /></span>{habit.name}</CardTitle>
              {habit.description && (
                <p className="text-sm text-muted-foreground mt-1">{habit.description}</p>
              )}
            </div>
            <Badge variant="outline" className="ml-2">
              {PRIORITY_LABELS[habit.priority]}
            </Badge>
          </div>

          {/* Schedule & Rotation Badges */}
          <div className="flex flex-wrap gap-1.5 mt-2">
            {habit.activeDays && habit.activeDays.length > 0 && habit.activeDays.length < 7 && (
              <Badge variant="secondary" className="text-xs gap-1">
                <Calendar className="h-3 w-3" />
                {habit.activeDays.map(d => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]).join(', ')}
              </Badge>
            )}
            {habit.rotationGroupId && (() => {
              const allHabits = storage.getHabits().filter(h => !h.archived);
              const groupMembers = allHabits
                .filter(h => h.rotationGroupId === habit.rotationGroupId)
                .sort((a, b) => (a.rotationGroupOrder ?? 0) - (b.rotationGroupOrder ?? 0));
              const otherNames = groupMembers.filter(h => h.id !== habit.id).map(h => h.name);
              const groupLabel = habit.rotationGroupName || otherNames.join(' ↔ ');
              return (
                <Badge variant="secondary" className="text-xs gap-1">
                  <RefreshCw className="h-3 w-3" />
                  {groupLabel}
                </Badge>
              );
            })()}
          </div>
        </CardHeader>
        <CardContent className="pl-4">
          <div className="grid grid-cols-4 gap-4 mb-4">
            <div>
              <div className="text-2xl font-bold">{stats.currentStreak}</div>
              <div className="text-xs text-muted-foreground">Current Streak</div>
            </div>
            <div>
              <div className="text-2xl font-bold">{stats.longestStreak}</div>
              <div className="text-xs text-muted-foreground">Best Streak</div>
            </div>
            <div>
              <div className="text-2xl font-bold">{stats.totalCompletions}</div>
              <div className="text-xs text-muted-foreground">Total</div>
            </div>
            <div>
              <div className="text-2xl font-bold">{stats.completionRate}%</div>
              <div className="text-xs text-muted-foreground">Rate</div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowEdit(true)}
              className="gap-1"
            >
              <Pencil className="h-3 w-3" />
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={toggleArchive}
              className="gap-1"
            >
              {habit.archived ? (
                <>
                  <ArchiveRestore className="h-3 w-3" />
                  Restore
                </>
              ) : (
                <>
                  <Archive className="h-3 w-3" />
                  Archive
                </>
              )}
            </Button>
            <ConfirmationPopover
              trigger={
                <Button variant="outline" size="sm" className="gap-1 text-destructive">
                  <Trash2 className="h-3 w-3" />
                  Delete
                </Button>
              }
              title="Delete this habit?"
              description="This cannot be undone."
              confirmLabel="Delete"
              onConfirm={() => onDelete(habit.id)}
            />
          </div>
        </CardContent>
      </Card>

      {showEdit && (
        <EditHabitDialog
          habit={habit}
          open={showEdit}
          onOpenChange={setShowEdit}
          onUpdate={onUpdate}
        />
      )}
    </>
  );
}
