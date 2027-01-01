'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ListChecks, LayoutDashboard, Settings, Flame, Zap, FileText, Calendar, Repeat } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useHabits } from '@/components/habit-provider';
import { dailyStreaks } from '@/lib/utils-habit';

export function Navigation() {
  const pathname = usePathname();
  const { habits, entries, today, vacations } = useHabits();

  const links = [
    { href: '/track', label: 'Track', icon: ListChecks },
    { href: '/plan', label: 'Plan', icon: Calendar },
    { href: '/schedules', label: 'Schedules', icon: Repeat },
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/notes', label: 'Notes', icon: FileText },
    { href: '/manage', label: 'Manage', icon: Settings },
  ];

  const { perfect: allKilledStreak, any: atLeastOneStreak } = dailyStreaks(habits, entries, today, vacations);

  return (
    <nav aria-label="Main" className="flex items-center justify-between gap-3">
      <div className="workspace-tabs flex items-stretch gap-1 pb-3 md:gap-2">
        {links.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href || pathname?.startsWith(href + '/');
          return (
            <Link
              key={href} title={label} aria-current={isActive ? 'page' : undefined} href={href}
              className={cn(
                'flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors lg:px-4',
                isActive ? 'bg-primary/12 text-primary' : 'text-muted-foreground hover:bg-white/5 hover:text-white'
              )}
            >
              <Icon className="size-4" strokeWidth={1.8} />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
      <div className="flex items-center gap-3 pb-3 text-sm font-semibold tabular-nums sm:gap-4">
        <span className="inline-flex cursor-help items-center gap-1.5 text-[#ffc097]" title="Days in a row with all habits complete">
          <Flame className="size-4" />{allKilledStreak}
          <span className="text-xs font-normal text-muted-foreground min-[861px]:max-lg:hidden">Perfect days</span>
        </span>
        <span className="inline-flex cursor-help items-center gap-1.5 text-primary" title="Days in a row with any progress">
          <Zap className="size-4" />{atLeastOneStreak}
          <span className="text-xs font-normal text-muted-foreground min-[861px]:max-lg:hidden">Active days</span>
        </span>
      </div>
    </nav>
  );
}
