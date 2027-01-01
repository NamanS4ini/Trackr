'use client';

import { useEffect, useState } from 'react';
import { Download, HardDrive, X } from 'lucide-react';
import { backupStatus, downloadBackup, setBackupInterval, snoozeBackup, WARNING_BYTES } from '@/lib/backup';
import { Button } from './ui/button';
import { useHabits } from './habit-provider';

export function BackupStatus({ settings = false }: { settings?: boolean }) {
  const { today, mounted } = useHabits();
  const [status, setStatus] = useState<ReturnType<typeof backupStatus>>();
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (!mounted) return;
    const update = () => setStatus(backupStatus(today));
    const quota = () => setFull(true);
    update();
    const events = ['trackr-write', 'trackr-sync', 'storage'];
    events.forEach(name => window.addEventListener(name, update));
    window.addEventListener('trackr-quota', quota);
    return () => {
      events.forEach(name => window.removeEventListener(name, update));
      window.removeEventListener('trackr-quota', quota);
    };
  }, [today, mounted]);
  if (!status) return null;
  const usage = status.bytes < 1048576 ? Math.ceil(status.bytes / 1024) + ' KiB' : (status.bytes / 1048576).toFixed(1) + ' MiB';
  if (settings) return (
    <div className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <label htmlFor="backup-interval">Backup reminders</label>
        <select id="backup-interval" className="rounded-md border bg-zinc-900 p-2" value={status.interval} onChange={e => setBackupInterval(e.target.value)}>
          <option value="1">Daily</option><option value="7">Weekly</option>
          <option value="30">Every 30 days</option><option value="0">Off</option>
        </select>
      </div>
      <p className="text-xs text-zinc-400">Last export requested · {status.last ?? 'Never'}. Reminders appear when you use Trackr.</p>
      <div className="flex justify-between text-sm"><span>Estimated local data</span><span>{usage}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
        <div className={status.high ? 'h-full bg-amber-400' : 'h-full bg-blue-500'} style={{ width: Math.min(100, status.bytes / WARNING_BYTES * 100) + '%' }} />
      </div>
      <p className="text-xs text-zinc-400">Trackr warns at 4 MiB. The actual limit depends on your browser.</p>
    </div>
  );
  if (!full && !status.due && !status.high) return null;
  return (
    <div role="status" className="mb-5 flex flex-wrap items-center gap-3 rounded-lg border border-amber-500/25 bg-amber-500/5 px-4 py-3 text-sm">
      <HardDrive className="size-4 text-amber-300" />
      <p className="min-w-44 flex-1">{full ? 'Browser storage is full. Your last change may not have been saved.' :
        status.high ? 'Trackr uses about ' + usage + '. Back up your data before space runs out.' :
        'Time for a backup. Save a copy of your tasks, habits and notes.'}</p>
      <Button variant="outline" size="sm" onClick={downloadBackup}><Download />Export</Button>
      {!status.high && !full && <Button aria-label="Remind me tomorrow" title="Remind me tomorrow" variant="ghost" size="icon" onClick={snoozeBackup}><X /></Button>}
    </div>
  );
}
