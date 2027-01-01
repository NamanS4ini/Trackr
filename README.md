# 📊 Trackr

Trackr is a client-side habit tracking and task planning app built with Next.js 16. It combines daily habit completion, weighted task planning, recurring task management, notes, and analytics in one local-first dashboard.

## 🔎 Overview

Trackr is designed for people who want one place to manage habits, plan the day, record notes, and review progress over time. Everything runs in the browser with `localStorage`, so no backend or account is required.

## 🧩 What’s In The App

- Habit management with create, edit, archive, delete, reorder, and restore flows
- Daily tracking with habit cards, task breakdowns, and completion scoring
- Task planning with future-date support and recurring task propagation
- Recurring task editing and deletion choices for day-only or all-future changes
- Dashboard analytics with charts, stats, and a year heatmap calendar
- Daily notes and habit-specific notes
- Export/import data management for backups and migration
- Year archive support for historical data snapshots

## Everyday tools

- **Track** shows a priority-weighted progress ring. Set a target and unit when adding or editing a habit, then log a total or use the step buttons. On days with linked tasks, the goal is hidden and the habit completes when all its tasks are done. Removing the last task restores any amount logged for that day.
- **Focus** starts a 15, 25 or 45 minute session for one of today's unfinished tasks. Closing the dialog ends the timer. Complete the task explicitly when finished.
- **Review missed days** lets you inspect any past date without saving recurring copies just for viewing. Move unfinished work to today or later. A moved repeat becomes a one-time task and the series continues on its normal schedule.
- **Plan** previews the next five occurrences, excluding skips, pauses and vacations. Use Arrange to drag tasks into order or onto an available date in the week strip. The calendar action on a task supports other dates. Use Hide done to collapse completed items.
- **Dashboard** compares the last four complete seven-day periods through yesterday. It shows the strongest weekday and the habit with the most missed days for your current schedule.
- **Manage** offers compact and comfortable spacing and a vacation calendar. Both endpoints of a break are included. Habit tracking and recurring tasks pause, one-time tasks stay available, and streaks skip the break.
- **Ctrl+K or Cmd+K** searches saved habits, tasks and notes on this device. Use the search icon on phones.
- Morning, afternoon and evening illustrations change at 05:00, 12:00 and 18:00 local time. See [artwork notes](docs/artwork.md).

## 🗺️ Routes

- `/` - landing page
- `/dashboard` - stats, charts, and yearly heatmap visualization
- `/manage` - habit management and data controls
- `/track` - daily habit tracking view
- `/plan` - task planner
- `/schedules` - active, upcoming and paused recurring tasks
- `/notes` - notes archive
- `/notes/[date]` - detailed notes view for a specific day

## ⭐ Core Features

### ❤️ Habit Management

- Create habits with a title, optional description, color, and priority
- Edit habit details later
- Archive habits instead of deleting them immediately
- Restore archived habits when needed
- Permanently delete habits and their related data
- Reorder habits in the manage view with drag and drop

### ✅ Daily Tracking

- Mark habits complete from the track page
- View expanded task lists for habits with subtasks
- Track weighted completion rather than simple binary progress
- Add daily notes for context, reflections, or reminders
- Lock past entries for read-only safety where appropriate

### 🗓️ Task Planning

- Plan tasks for today or any future date
- Attach a task to a habit or keep it standalone
- Assign task priority levels for weighted scoring
- Jump to any date with the date picker. Past dates are read-only.
- Repeat tasks daily, on weekdays, on weekends or on selected days. If the selected date is off schedule, the task starts on the next matching date.
- Open Schedules to pause, resume or end repeats. Pausing keeps completed tasks. Resuming skips the paused interval.
- Edit a task for just one day or for all future occurrences
- Delete a task for just one day or for all future occurrences
- Use popover confirmations instead of native browser alerts
- Undo deletion of a task, schedule, habit or note from the notification for 12 seconds. Undo keeps unrelated changes and declines to overwrite a newer edit to the same record.

### Keyboard shortcuts

Press `Q` for quick task entry and `Enter` to save. Quick tasks use medium priority and the planner's selected date when it is today or later. Elsewhere they default to today.

Press `?` to open the shortcut guide. The keys `T`, `P`, `S`, `D`, `N` and `M` open Track, Plan, Schedules, Dashboard, Notes and Manage. Shortcuts pause while you type or use a dialog.

### 📈 Analytics And Visualizations

- Stats cards for daily score, completion rate, total habits, and all-time completions
- Weekly score trend chart
- Weekly comparison bar chart
- Weekly report with weighted points, scheduled completions and four weeks of per-habit consistency. In a partial week, comparisons use the same elapsed weekdays and current active schedules.
- Year heatmap calendar with score-based coloring
- Month-by-month horizontal calendar layout
- Year switching based on tracked data
- Color intensity from inactive days to highly productive days

### 📝 Notes

- Add notes for a specific date
- Add habit-specific notes alongside daily notes
- Browse all notes chronologically
- Open a date-specific detail view for deeper context

### 💾 Data Management

- Export habits, entries, planned tasks, recurring exceptions and daily notes as JSON
- Import a backup JSON file
- Review archived years
- Keep all user data local to the browser
- Manage offers in-app backup reminders every day, week (default) or 30 days, plus an off option. Export starts a local JSON download. Trackr cannot tell if you cancel the download.
- The storage indicator estimates Trackr data size from local storage keys and values. It warns at 4 MiB. Actual browser limits vary.

### Install and work offline

Run `npm run build` followed by `npm start` on localhost or serve a production build over HTTPS. Open Manage while connected and wait for **Ready for offline use**. Install from Manage when supported, use your browser's install menu or choose **Share → Add to Home Screen** on iOS.

The service worker caches the app pages, icons, scripts, styles and fonts. Data stays in local storage for this browser and origin. Keep a backup before clearing site data or changing browsers. Close all open Trackr tabs to let a waiting app update activate.

## ⚖️ Scoring Model

Trackr uses weighted scoring so that task completion affects habit completion more realistically.

- Habit priority levels: Low, Medium, High, Critical
- Task priority levels: Low, Medium, High, Critical
- Linked tasks replace the habit’s points for the day. Low earns 1 point, medium 2, high 3 and critical 5. Completing a high-priority task with a low-priority task left earns 3 of 4 points (75%).
- On days without tasks, a habit earns its own priority points through a checkmark or progress toward its daily goal
- Habits with tasks auto-complete once all tasks are done

## 🗓️ Calendar Heatmap Behavior

- The heatmap shows one year at a time
- It starts on the current year after refresh
- The current month is scrolled into view on load
- January through June open from the start of the horizontal month list
- July through December open from the end
- The current year only shows days up to today; future days render as empty boxes
- Earlier years render the full year

## 🧰 Technology Stack

- Next.js 16.2.3
- React 19.2.3
- TypeScript 5
- Tailwind CSS 4
- Radix UI primitives
- Recharts
- date-fns
- dnd-kit
- Lucide React
- Framer Motion
- Vercel Analytics
- Browser `localStorage` for persistence

## 📦 Key Libraries And UI Pieces

- `@radix-ui/react-dialog`
- `@radix-ui/react-popover`
- `@radix-ui/react-select`
- `@radix-ui/react-checkbox`
- `@radix-ui/react-tabs`
- `@dnd-kit/core`
- `@dnd-kit/sortable`
- `@dnd-kit/utilities`
- `recharts`
- `cal-heatmap`
- `react-calendar-heatmap`

## 🏗️ Project Structure

```text
app/
  layout.tsx                Root app layout
  globals.css               Global styles
  page.tsx                  Landing page
  dashboard/page.tsx        Analytics dashboard
  manage/page.tsx           Habit management page
  notes/page.tsx            Notes archive
  notes/[date]/page.tsx     Notes detail view
  plan/page.tsx             Task planner page
  track/page.tsx            Habit tracking page

components/
  app-layout.tsx            Shared app shell
  navigation.tsx            Main navigation
  habit-provider.tsx        Global habit state/context
  habits-manager.tsx        Manage view logic
  habit-card.tsx            Habit card UI
  habit-checklist.tsx       Track view checklist UI
  task-list.tsx             Planner task list and edit/delete actions
  planner-view.tsx          Planner page UI
  add-habit-dialog.tsx      Habit creation dialog
  edit-habit-dialog.tsx     Habit edit dialog
  add-task-dialog.tsx       Task creation dialog
  edit-task-dialog.tsx      Task edit dialog
  archived-habits-dialog.tsx Archived habit restore/delete dialog
  confirmation-popover.tsx  Reusable confirmation popover
  data-management.tsx       Import/export controls
  dashboard-charts.tsx      Dashboard charts container
  stats-overview.tsx        Summary cards
  streak-card.tsx           Habit streak display
  heatmap.tsx               Legacy heatmap component
  yearly-overview.tsx       Legacy yearly overview view
  year-heatmap.tsx          Current year heatmap calendar
  start-page-settings.tsx   Landing page settings UI
  chart-format-settings.tsx Chart display controls
  day-note-card.tsx         Notes card UI
  draggable-habits-list.tsx Drag-and-drop habit list
  ui/                       Shared shadcn-style UI components
    button.tsx
    card.tsx
    dialog.tsx
    input.tsx
    label.tsx
    select.tsx
    textarea.tsx
    checkbox.tsx
    tabs.tsx
    badge.tsx
    popover.tsx

lib/
  storage.ts                localStorage abstraction and app data logic
  types.ts                  Shared TypeScript types
  utils.ts                  General utilities
  utils-habit.ts            Habit scoring helpers

public/
  sitemap.xml
```

## 🗄️ Data Storage

Trackr stores its data in browser `localStorage` using these keys:

- `habit-tracker-habits`
- `habit-tracker-entries`
- `habit-tracker-day-notes`
- `habit-tracker-planned-tasks`
- `habit-tracker-recurring-task-skips`
- `habit-tracker-archived-years`
- `habit-tracker-year-{year}`

## 🛠️ Development And Build

### 🧩 Install

```bash
npm install
```

### ▶️ Run Locally

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### Tests

Run `npm test` to check scheduling, habit progress, streaks, reminders, undo, reports, backups and year rollover against isolated in-memory storage.

### 🔍 Lint

```bash
npm run lint
```

### 📦 Production Build

```bash
npm run build
```

### 🚀 Start Production Server

```bash
npm run start
```

## ℹ️ Notes

- The app is intentionally local-first.
- Data stays in the browser unless you export it.
- The dashboard, planner, and notes views are all built around the same shared storage layer.
- The year heatmap and planner flows were recently updated to better handle recurring task edits and calendar navigation.

## 📜 License

MIT
