'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight, ArrowUpRight, BookOpen, CalendarDays, Check, CircleCheckBig, Dumbbell,
  Footprints, LayoutDashboard, LockKeyhole, Moon, Settings2, Sprout, TrendingUp,
} from 'lucide-react';
import { Brand } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const sample = [
  { title: 'Morning walk', icon: Footprints, color: '#84e1bf' },
  { title: 'Read 20 pages', icon: BookOpen, color: '#a2b9ff' },
  { title: 'Strength training', icon: Dumbbell, color: '#ffc28c' },
  { title: 'Evening wind-down', icon: Moon, color: '#c9abff' },
];

function HabitPreview() {
  const [checked, setChecked] = useState([true, true, false, false]);
  const count = checked.filter(Boolean).length;
  const week = [50, 75, 50, 100, 75, 100, count * 25];
  const average = Math.round(week.reduce((sum, n) => sum + n, 0) / 7);
  return (
    <section id="preview" aria-label="Interactive example" className="demo-panel grid scroll-mt-10 md:grid-cols-2">
      <div className="p-5 sm:p-8 md:border-r">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold tracking-tight">Today’s habits</h2>
          <span className="flex items-center gap-2 text-xs font-medium text-[#a7bbeb]">
            <span className="size-1.5 rounded-full bg-[#92afff]" /> Interactive demo
          </span>
        </div>
        <div className="mb-5 space-y-2.5">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">{count} of {sample.length} completed</span>
            <span className="font-medium text-primary" aria-live="polite">{count * 25}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: count * 25 + '%' }} />
          </div>
        </div>
        {sample.map(({ title, icon: Icon, color }, i) => (
          <button key={title} aria-pressed={checked[i]}
            onClick={() => setChecked(prev => prev.map((v, j) => i === j ? !v : v))}
            className="group flex w-full items-center gap-3 border-b border-white/7 py-2.5 text-left text-sm last:border-none">
            <span className="grid size-8 place-items-center rounded-lg" style={{ color, backgroundColor: color + '17' }}><Icon className="size-4" /></span>
            <span className={checked[i] ? 'text-muted-foreground line-through' : ''}>{title}</span>
            <span className={cn('ml-auto grid size-5 place-items-center rounded-full border transition-colors',
              checked[i] ? 'border-primary bg-primary text-primary-foreground' : 'border-slate-500 group-hover:border-primary')}>
              {checked[i] && <Check className="size-3.5" strokeWidth={3} />}
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-col border-t p-5 sm:p-8 md:border-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-semibold tracking-tight">Weekly progress</h2>
          <span className="text-xs text-muted-foreground">Last 7 days</span>
        </div>
        <div className="mt-5 flex items-baseline gap-2">
          <span className="text-3xl font-semibold tracking-tight tabular-nums">{average}%</span>
          <span className="text-sm text-muted-foreground">average completion</span>
        </div>
        <div className="mt-7 grid min-h-40 flex-1 grid-cols-7 gap-3">
          {week.map((value, i) => (
            <div className="flex flex-col items-center gap-3" key={i}>
              <div className="relative w-full max-w-10 flex-1 overflow-hidden rounded-lg bg-white/5">
                <div className={cn('absolute inset-x-0 bottom-0 rounded-lg bg-linear-to-b transition-[height] duration-300',
                  i === 6 ? 'from-[#ffcfad] to-[#dd8964]' : 'from-[#88abff] to-[#38579d]')}
                  style={{ height: value + '%' }} />
              </div>
              <span className="text-xs text-muted-foreground">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}<span className="sr-only"> {value}%</span></span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const steps = [
  { title: 'Set your routine', icon: Sprout, href: '/manage', text: 'Choose your habits, how often they repeat, and which ones count most toward your score.' },
  { title: 'Plan the day', icon: CalendarDays, href: '/plan', text: 'Turn a habit into small tasks, give each one a time, and check them off as you go.' },
  { title: 'See what sticks', icon: TrendingUp, href: '/dashboard', text: 'Review your streaks, compare weeks, and spot patterns across a full year of progress.' },
];

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    if (localStorage.getItem('trackr-start-page') === 'track') {
      if (navigator.onLine) router.replace('/track');
      else window.location.replace('/track');
    }
  }, [router]);

  return (
    <div className="landing">
      <header className="landing-width flex h-20 items-center justify-between gap-5">
        <Brand />
        <nav className="hidden items-center gap-9 text-sm font-medium text-blue-50/85 sm:flex" aria-label="Home">
          <a className="hover:text-white" href="#preview">Preview</a>
          <a className="hover:text-white" href="#how">How it works</a>
          <Link className="hover:text-white" href="/manage">Settings</Link>
        </nav>
        <Button asChild variant="outline" className="rounded-full border-white/25 px-5 text-white backdrop-blur-md dark:bg-white/10 dark:hover:bg-white/20">
          <Link href="/track">Open app <ArrowUpRight /></Link>
        </Button>
      </header>
      <main className="landing-width">
        <section className="landing-hero">
          <div className="hero-text">
            <h1>Small habits.<br /><em>Steady progress.</em></h1>
            <p className="mt-6 max-w-[440px] text-base leading-relaxed text-[#d1dcf3] sm:text-lg">Plan your day, track the habits that matter, and see how your effort adds up over time.</p>
            <div className="hero-actions mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 rounded-xl px-6! text-[15px] font-semibold">
                <Link href="/track">Start tracking <ArrowRight className="size-4.5" /></Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-12 rounded-xl px-5! text-[15px] text-white backdrop-blur-md dark:border-white/25 dark:bg-[#142344]/60 dark:hover:bg-[#263a62]">
                <Link href="/dashboard"><LayoutDashboard />View dashboard</Link>
              </Button>
            </div>
            <p className="mt-5 flex items-center gap-2 text-[13px] text-[#b7c6e1]"><LockKeyhole className="size-3.5" />Saved in your browser. No account required.</p>
          </div>
        </section>
        <HabitPreview />
        <section id="how" className="scroll-mt-10 py-16 sm:py-24">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">How it works</h2>
          <div className="mt-8 grid gap-7 sm:grid-cols-3 sm:gap-10">
            {steps.map(({ icon: Icon, title, text, href }) => (
              <Link href={href} key={title} className="group border-t pt-6">
                <Icon className="mb-4 size-6 text-primary" />
                <h3 className="flex items-center gap-2 text-lg font-semibold">{title}<ArrowUpRight className="size-4 text-muted-foreground group-hover:text-primary" /></h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{text}</p>
              </Link>
            ))}
          </div>
          <Button asChild size="lg" className="mt-9"><Link href="/track"><CircleCheckBig />Start tracking</Link></Button>
        </section>
      </main>
      <footer className="landing-width flex flex-wrap justify-between gap-4 border-t py-7 text-sm text-muted-foreground">
        <span>Made by <a href="https://github.com/NamanS4ini" target="_blank" rel="noopener noreferrer" className="text-foreground">Naman Saini</a></span>
        <Link className="inline-flex items-center gap-2 hover:text-white" href="/manage"><Settings2 className="size-4" />Settings &amp; data</Link>
      </footer>
    </div>
  );
}
