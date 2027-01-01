'use client';

import { useEffect, useState } from 'react';
import { format, parseISO, subDays } from 'date-fns';
import { ListFilter, Palmtree } from 'lucide-react';
import { toast } from 'sonner';
import { storage } from '@/lib/storage';
import { formatDate } from '@/lib/utils-habit';
import { useHabits } from './habit-provider';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Input } from './ui/input';
import { withUndo } from './undo';

function scene() {
  const hour = new Date().getHours();
  return hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening';
}

export function Appearance() {
  useEffect(() => {
    function apply() {
      document.documentElement.dataset.scene = scene();
      document.documentElement.dataset.density = localStorage.getItem('trackr-density') ?? 'comfortable';
    }
    apply();
    const timer = window.setInterval(apply, 60_000);
    window.addEventListener('storage', apply);
    window.addEventListener('focus', apply);
    window.addEventListener('trackr-density', apply);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('storage', apply);
      window.removeEventListener('focus', apply);
      window.removeEventListener('trackr-density', apply);
    };
  }, []);
  return null;
}

export function DensitySettings() {
  const [density, setDensity] = useState(() => localStorage.getItem('trackr-density') ?? 'comfortable');
  return (
    <Card className="flex-row flex-wrap items-center justify-between gap-4 px-5 py-4">
      <h2 className="flex items-center gap-2 font-semibold"><ListFilter className="size-5 text-primary" />Layout density</h2>
      <div className="flex rounded-xl bg-background/60 p-1">
        {['comfortable', 'compact'].map(option => (
          <Button key={option} aria-pressed={option === density} size="sm" className="capitalize"
            variant={option === density ? 'default' : 'ghost'} onClick={() => {
              localStorage.setItem('trackr-density', option);
              setDensity(option);
              window.dispatchEvent(new Event('trackr-density'));
            }}>{option}</Button>
        ))}
      </div>
    </Card>
  );
}

export function VacationSettings() {
  const { today, vacations } = useHabits();
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const save = (ranges: typeof vacations) => {
    storage.saveVacations(ranges);
    window.dispatchEvent(new Event('trackr-sync'));
  };
  return (
    <Card id="vacations" className="gap-4 p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Palmtree className="size-5 text-chart-2" />Vacation mode</h2>
      <p className="text-sm text-muted-foreground">Pause habits and recurring tasks through the last day of your break. Streaks are protected. One-time tasks stay on your plan.</p>
      <form className="flex flex-wrap items-end gap-3" onSubmit={e => {
        e.preventDefault();
        if (vacations.some(v => v.start <= end && v.end >= start)) return toast.error('These dates overlap another break.');
        save([...vacations, { start, end }].sort((a, b) => a.start.localeCompare(b.start)));
        toast.success('Vacation scheduled');
      }}>
        <label className="min-w-32 flex-1 text-sm">First day
          <Input type="date" required value={start} min={today} onChange={e => {
            setStart(e.target.value);
            if (e.target.value > end) setEnd(e.target.value);
          }} className="mt-1" />
        </label>
        <label className="min-w-32 flex-1 text-sm">Last day
          <Input type="date" required value={end} min={start || today} onChange={e => setEnd(e.target.value)} className="mt-1" />
        </label>
        <Button>Schedule break</Button>
      </form>
      {vacations.filter(v => v.end >= today).map(v => (
        <div key={v.start} className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
          <span>{format(parseISO(v.start), 'MMM d, yyyy')} – {format(parseISO(v.end), 'MMM d, yyyy')}</span>
          <Button size="sm" variant="outline" onClick={() => withUndo('Vacation updated', () =>
            save(vacations.flatMap(r => r !== v ? [r] : r.start < today ? [{ ...r, end: formatDate(subDays(parseISO(today), 1)) }] : [])))}>
            {v.start <= today ? 'Resume today' : 'Cancel break'}
          </Button>
        </div>
      ))}
    </Card>
  );
}
