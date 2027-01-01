'use client';

import { useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { HabitDot, PriorityPill } from './habit-indicators';
import { ConfirmationPopover } from '@/components/ui/confirmation-popover';
import { Habit, HabitStats } from '@/lib/types';
import { Pencil, Trash2, Archive, ArchiveRestore, GripVertical } from 'lucide-react';
import { EditHabitDialog } from './edit-habit-dialog';

interface DraggableHabitsListProps {
  habits: Habit[];
  stats: Record<string, HabitStats>;
  onUpdate: (id: string, updates: Partial<Habit>) => void;
  onDelete: (id: string) => void;
  onReorder: (habitIds: string[]) => void;
  showArchiveToggle?: boolean;
}

interface SortableHabitProps {
  habit: Habit;
  stats: HabitStats;
  onUpdate: (id: string, updates: Partial<Habit>) => void;
  onDelete: (id: string) => void;
  showArchiveToggle?: boolean;
}

function SortableHabit({ habit, stats, onUpdate, onDelete, showArchiveToggle = true }: SortableHabitProps) {
  const [showEdit, setShowEdit] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: habit.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const toggleArchive = () => {
    onUpdate(habit.id, { archived: !habit.archived });
  };

  return (
    <>
      <Card
        data-manage-row="" id={`habit-${habit.id}`}
        ref={setNodeRef}
        style={style}
        className="relative overflow-hidden py-0 hover:bg-zinc-900 transition-colors"
      >

        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-2">
            <button
              className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground transition-colors self-start lg:self-center shrink-0"
              {...attributes}
              aria-label={`Reorder ${habit.name}`}
              {...listeners}
            >
              <GripVertical className="h-4 w-4" />
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="wrap-anywhere text-sm sm:text-base font-medium"><span className="mr-2 inline-flex align-middle"><HabitDot color={habit.color} icon={habit.icon} /></span>{habit.name}</h3>
                <PriorityPill priority={habit.priority} points />
              </div>
              {habit.description && (
                <p className="text-xs sm:text-sm text-muted-foreground mt-1 line-clamp-2">{habit.description}</p>
              )}
            </div>

            <div className="grid grid-cols-4 gap-2 sm:gap-3 lg:flex lg:items-center lg:gap-4 lg:ml-2">
              <div className="text-center">
                <div className="text-base sm:text-xl font-bold">{stats.currentStreak}</div>
                <div className="text-xs text-muted-foreground">Current</div>
              </div>
              <div className="text-center">
                <div className="text-base sm:text-xl font-bold">{stats.longestStreak}</div>
                <div className="text-xs text-muted-foreground">Best</div>
              </div>
              <div className="text-center">
                <div className="text-base sm:text-xl font-bold">{stats.totalCompletions}</div>
                <div className="text-xs text-muted-foreground">Total</div>
              </div>
              <div className="text-center">
                <div className="text-base sm:text-xl font-bold">{stats.completionRate}%</div>
                <div className="text-xs text-muted-foreground">Rate</div>
              </div>
            </div>

            <div className="flex items-center gap-1 lg:ml-2 self-start lg:self-center">
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Edit ${habit.name}`}
                onClick={() => setShowEdit(true)}
                className="size-9 p-0"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              {showArchiveToggle && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`${habit.archived ? "Restore" : "Archive"} ${habit.name}`}
                  onClick={toggleArchive}
                  className="size-9 p-0"
                >
                  {habit.archived ? (
                    <ArchiveRestore className="h-3.5 w-3.5" />
                  ) : (
                    <Archive className="h-3.5 w-3.5" />
                  )}
                </Button>
              )}
              <ConfirmationPopover
                trigger={
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${habit.name}`}
                    className="size-9 p-0 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                }
                title="Delete this habit?"
                description="This removes the habit and its tracked history."
                confirmLabel="Delete"
                onConfirm={() => onDelete(habit.id)}
              />
            </div>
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

export function DraggableHabitsList({
  habits,
  stats,
  onUpdate,
  onDelete,
  onReorder,
  showArchiveToggle = true,
}: DraggableHabitsListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const sortedHabits = [...habits].sort((a, b) => (a.order || 0) - (b.order || 0));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = sortedHabits.findIndex((h) => h.id === active.id);
      const newIndex = sortedHabits.findIndex((h) => h.id === over.id);

      const newOrder = arrayMove(sortedHabits, oldIndex, newIndex);
      onReorder(newOrder.map((h) => h.id));
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={sortedHabits.map((h) => h.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="grid gap-2">
          {sortedHabits.map((habit) => (
            <SortableHabit
              key={habit.id}
              habit={habit}
              stats={stats[habit.id]}
              onUpdate={onUpdate}
              onDelete={onDelete}
              showArchiveToggle={showArchiveToggle}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
