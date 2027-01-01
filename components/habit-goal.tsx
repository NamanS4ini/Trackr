'use client';

import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Habit, HabitGoal } from '@/lib/types';
import { storage } from '@/lib/storage';
import { useHabits } from './habit-provider';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

export function HabitOptions({ initial }: { initial?: Habit }) {
  const [icon, setIcon] = useState(initial?.icon ?? '');
  const [measured, setMeasured] = useState(!!initial?.goal);
  return (
    <>
      <div className="grid gap-2">
        <Label htmlFor="habit-symbol">Habit icon</Label>
        <div className="flex flex-wrap items-center gap-1.5">
          <Input id="habit-symbol" name="symbol" aria-label="Custom emoji" maxLength={12} value={icon}
            placeholder="●" className="w-14 text-center" onChange={e => setIcon(e.target.value)} />
          {['💧', '📚', '🏃', '🌿', '🏋️', '🎯', '🌙'].map(symbol => (
            <Button type="button" key={symbol} size="icon" variant={symbol === icon ? 'default' : 'outline'}
              aria-pressed={symbol === icon} onClick={() => setIcon(symbol === icon ? '' : symbol)}>{symbol}</Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Choose an emoji or enter your own. Leave blank for a color dot.</p>
      </div>
      <div className="space-y-3 rounded-xl border bg-background/40 p-3">
        <Label><input type="checkbox" checked={measured} onChange={e => setMeasured(e.target.checked)} />Set a daily goal</Label>
        {measured && <>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">Target
              <Input className="mt-1" type="number" name="target" min="0.001" step="any" required defaultValue={initial?.goal?.target} placeholder="30" />
            </label>
            <label className="text-sm">Unit
              <Input className="mt-1" name="unit" required pattern=".*\S.*" maxLength={24} defaultValue={initial?.goal?.unit} placeholder="minutes" />
            </label>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">This goal applies on days without linked tasks. On task days, each task earns points based on its priority. Finish all tasks to complete the habit.</p>
        </>}
      </div>
    </>
  );
}

export function readHabitOptions(form: HTMLFormElement) {
  const fields = new FormData(form);
  return {
    icon: String(fields.get('symbol') ?? '').trim() || undefined,
    goal: fields.has('target') ? { target: Number(fields.get('target')), unit: String(fields.get('unit')).trim() } : undefined,
  };
}

export function GoalProgress({ goal, id, amount, date }: { goal: HabitGoal; id: string; amount: number; date: string }) {
  const { refreshData } = useHabits();
  const [draft, setDraft] = useState(String(amount));
  const save = (next: number) => {
    storage.setAmount(id, date, Math.max(0, Number(next.toFixed(6))));
    refreshData();
  };
  const step = goal.target >= 1000 ? 500 : goal.target >= 100 ? 10 : goal.target < 5 ? 0.25 : 1;
  return (
    <form className="mt-3 space-y-2 sm:ml-8" onClick={e => e.stopPropagation()}
      onSubmit={e => { e.preventDefault(); save(Number(draft)); }}>
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span className="wrap-anywhere">{amount.toLocaleString()} / {goal.target.toLocaleString()} {goal.unit}</span>
        <span>{Math.min(100, Math.round(amount / goal.target * 100))}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-black/35">
        <div className="h-full rounded-full bg-chart-2 transition-[width]" style={{ width: Math.min(100, amount / goal.target * 100) + '%' }} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="icon" aria-label={'Subtract ' + step} disabled={!amount} onClick={() => save(amount - step)}><Minus /></Button>
        <Input type="number" aria-label={'Total ' + goal.unit} min={0} step="any" required className="w-22" value={draft} onChange={e => setDraft(e.target.value)} />
        <Button type="button" variant="outline" size="sm" onClick={() => save(amount + step)}><Plus />{step}</Button>
        <Button size="sm" type="submit" disabled={!draft || Number(draft) === amount}>Save</Button>
      </div>
    </form>
  );
}
