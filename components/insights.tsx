import { insights } from '@/lib/insights';
import { useHabits } from './habit-provider';
import { Card } from './ui/card';

export function Insights() {
  const { habits, entries, today, vacations } = useHabits();
  const { best, topMiss, rates, total } = insights(habits, entries, today, vacations);
  return (
    <Card className="gap-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Habit insights</h2>
        <span className="text-xs text-muted-foreground">Last 28 days through yesterday</span>
      </div>
      {!total ? <p className="text-sm text-muted-foreground">Insights appear after your first scheduled day.</p> :
        <div className="grid gap-5 sm:grid-cols-3">
          <div><p className="mb-1 text-sm text-muted-foreground">Best weekday</p>
            <strong className="text-chart-2">{best ? best.day + ' · ' + best.done + ' of ' + best.total + ' completed' : 'No completions yet'}</strong>
          </div>
          <div><p className="mb-1 text-sm text-muted-foreground">Most often missed</p>
            <strong className="wrap-anywhere text-chart-3">{topMiss ? topMiss[0].name + ' · ' + topMiss[1] + ' missed' : 'No missed habits'}</strong>
          </div>
          <div>
            <p className="mb-1 text-sm text-muted-foreground">Weekly completion · oldest first</p>
            <div className="flex gap-2">{rates.map((rate, i) => (
              <div key={i} className="flex-1 text-sm font-medium tabular-nums">
                {rate === null ? '—' : rate + '%'}
                <div className="mt-1 h-1.5 rounded-full bg-black/30"><div className="h-full rounded-full bg-primary" style={{ width: (rate ?? 0) + '%' }} /></div>
              </div>
            ))}</div>
          </div>
        </div>}
    </Card>
  );
}
