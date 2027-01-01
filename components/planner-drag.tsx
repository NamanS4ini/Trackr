'use client';

import { ComponentProps, ReactNode, useState } from 'react';
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDroppable, useSensor, useSensors,
  pointerWithin, closestCenter, type CollisionDetection } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { format, parseISO } from 'date-fns';
import { PlannedTask } from '@/lib/types';
import { storage } from '@/lib/storage';
import { getToday } from '@/lib/utils-habit';
import { withUndo } from './undo';
import { moveOccurrence } from './day-tools';

const collision: CollisionDetection = args => {
  if (!args.pointerCoordinates) return closestCenter(args);
  const matches = pointerWithin(args);
  const days = matches.filter(hit => hit.data?.droppableContainer.data.current?.day);
  return days.length ? days : matches;
};

export function TaskDrag({ tasks, children, onReorder }: { tasks: PlannedTask[]; children: ReactNode; onReorder: () => void }) {
  const [drag, setDrag] = useState<PlannedTask>();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  return (
    <DndContext sensors={sensors} collisionDetection={collision} autoScroll
      onDragStart={({ active }) => setDrag(tasks.find(t => t.id === active.id))}
      onDragCancel={() => setDrag(undefined)}
      onDragEnd={({ active, over }) => {
        setDrag(undefined);
        if (!over || over.id === active.id) return;
        const from = tasks.findIndex(t => t.id === active.id);
        if (from < 0) return;
        const task = tasks[from];
        const day = over.data.current?.day;
        if (day) {
          if (!task.completed && day !== task.date && day >= getToday()) moveOccurrence(task, day);
          return;
        }
        const to = tasks.findIndex(t => t.id === over.id);
        if (to < 0) return;
        withUndo('Task order updated', () => {
          storage.reorderPlannedTasks(arrayMove(tasks, from, to).map(t => t.id));
          onReorder();
          window.dispatchEvent(new Event('trackr-sync'));
        });
      }}>
      <SortableContext items={tasks} strategy={verticalListSortingStrategy}>{children}</SortableContext>
      <DragOverlay>
        {drag && <div className="max-w-60 truncate rounded-lg border bg-popover px-4 py-3 font-medium shadow-xl">{drag.title}</div>}
      </DragOverlay>
    </DndContext>
  );
}

export function DayTarget({ day, className, ...props }: ComponentProps<'button'> & { day: string }) {
  const { isOver, setNodeRef, active } = useDroppable({ id: 'day-' + day, data: { day }, disabled: day < getToday() || props.disabled });
  return <button {...props} ref={setNodeRef}
    title={'Drop a task on ' + format(parseISO(day), 'MMM d')}
    className={className + (isOver ? ' ring-2 ring-chart-2' : active && day < getToday() ? ' opacity-45' : '')} />;
}
