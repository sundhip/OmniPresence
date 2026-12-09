"use client";

import React, { useState } from "react";
import {
  DndContext,
  DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";

export interface CanvasWidgetItem {
  id: string;
  title: string;
  module: string;
  accentHex: string;
}

function SortableWidgetCard({ item }: { item: CanvasWidgetItem }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex min-w-0 items-center justify-between gap-2 rounded-[15px] border border-[var(--omni-border)] bg-[var(--omni-surface)] p-3.5 shadow-[var(--omni-shadow-card)]"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className="h-3 w-3 shrink-0 rounded-full"
          style={{ backgroundColor: item.accentHex }}
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[var(--omni-text-primary)]">
            {item.title}
          </p>
          <p className="truncate text-xs text-[var(--omni-text-muted)]">{item.module}</p>
        </div>
      </div>
      <button
        type="button"
        aria-label={`Reorder ${item.title}`}
        className="omni-focus-ring shrink-0 cursor-grab rounded-[10px] p-1.5 text-[var(--omni-text-muted)] hover:bg-[var(--omni-surface-subtle)] hover:text-[var(--omni-text-primary)] active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>
    </div>
  );
}

export function OmniDragCanvas({
  initialWidgets,
  onOrderChange,
}: {
  initialWidgets: CanvasWidgetItem[];
  onOrderChange?: (widgets: CanvasWidgetItem[]) => void;
}) {
  const [widgets, setWidgets] = useState(initialWidgets);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setWidgets((prev) => {
        const oldIdx = prev.findIndex((i) => i.id === active.id);
        const newIdx = prev.findIndex((i) => i.id === over.id);
        const next = arrayMove(prev, oldIdx, newIdx);
        onOrderChange?.(next);
        return next;
      });
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={widgets.map((w) => w.id)}
        strategy={rectSortingStrategy}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {widgets.map((item) => (
            <SortableWidgetCard key={item.id} item={item} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
