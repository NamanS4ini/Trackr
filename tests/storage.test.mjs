import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { storage } from '../.next/tests/storage.js';
import { insights } from '../.next/tests/insights.js';
import { occurrencePreview, seriesKey } from '../.next/tests/recurrence.js';
import { todayProgress, dailyStreaks, getToday, calculateStreak, calculateHabitStats, formatDate } from '../.next/tests/utils-habit.js';
import { format, parseISO, subDays } from 'date-fns';
import { WEEKDAYS, WEEKENDS } from '../.next/tests/recurrence.js';
import { captureDeletion } from '../.next/tests/undo.js';
import { weeklyReport } from '../.next/tests/weekly-report.js';
import { backupStatus, WARNING_BYTES } from '../.next/tests/backup.js';

beforeEach(() => {
  const data = new Map();
  globalThis.window = {};
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
      get length() { return data.size; },
      key: index => [...data.keys()][index],
    },
  });
});

const task = {
  id: 'first', date: '2024-02-28', title: 'Read', priority: 'high',
  recurring: true, completed: false, order: 0, createdAt: '2024-02-28T09:00:00Z',
};
const on = storage.getPlannedTasksForDate;
const titles = date => on(date).map(t => t.title);

test('legacy daily tasks resume across a long gap without filling missed days', () => {
  storage.savePlannedTasks([
    { ...task, completed: true, completedAt: task.createdAt, scheduledStart: '09:00' },
    { ...task, id: 'once', recurring: false },
    { ...task, id: 'later', date: '2028-01-01', title: 'Future' },
    { ...task, id: 'other', date: '2025-03-09', title: 'Walk', habitId: 'h' },
  ]);
  assert.deepEqual(on('2024-02-27'), []);
  const date = '2027-01-01';
  const tasks = on(date);
  assert.deepEqual(tasks.map(t => t.title), ['Read', 'Walk']);
  assert.equal(tasks[0].scheduledStart, '09:00');
  assert.equal(tasks[0].completed, false);
  assert.equal(tasks[0].completedAt, undefined);
  assert.notEqual(tasks[0].id, task.id);
  assert.deepEqual(on(date), tasks);
  assert.equal(storage.getPlannedTasks().length, 6);
  storage.toggleTaskCompletion(tasks[0].id);
  assert.equal(on(date)[0].completed, true);
  assert.deepEqual(titles('2024-02-29'), ['Read']);
});

test('a legacy skipped day does not end a series', () => {
  storage.savePlannedTasks([task]);
  storage.saveRecurringTaskSkips([{ date: '2024-02-29', identity: 'standalone::read::' }]);
  assert.deepEqual(titles('2024-02-29'), []);
  assert.deepEqual(titles('2024-03-01'), ['Read']);
});

test('one-day edits and deletions keep future repeats even on the first occurrence', () => {
  storage.addPlannedTask(task);
  storage.updatePlannedTask(task.id, { title: 'Rest' }, 'day-only');
  assert.deepEqual(titles(task.date), ['Rest']);
  const [next] = on('2024-02-29');
  assert.equal(next.title, 'Read');
  storage.deletePlannedTask(next.id, 'day-only');
  assert.deepEqual(titles(next.date), []);
  assert.deepEqual(titles('2024-03-01'), ['Read']);
  assert.deepEqual(titles(task.date), ['Rest']);
});

test('all-future deletion is permanent and permits a new series with the same title', () => {
  storage.savePlannedTasks([task]);
  const [next] = on('2024-02-29');
  on('2024-03-01');
  storage.deletePlannedTask(next.id, 'all-future');
  assert.deepEqual(titles(next.date), []);
  assert.deepEqual(titles('2024-03-01'), []);
  assert.deepEqual(titles(task.date), ['Read']);
  storage.addPlannedTask({ ...task, id: 'again', date: '2024-03-01' });
  assert.deepEqual(titles('2024-04-01'), ['Read']);
});

test('an all-future rename respects skipped dates and earlier history', () => {
  storage.savePlannedTasks([task]);
  const [next] = on('2024-02-29');
  storage.deletePlannedTask(on('2024-03-01')[0].id);
  storage.updatePlannedTask(next.id, { title: 'Write', habitId: 'h' }, 'all-future');
  assert.deepEqual(titles('2024-03-01'), []);
  assert.deepEqual(titles(task.date), ['Read']);
  assert.deepEqual(titles(next.date), ['Write']);
  assert.deepEqual(titles('2024-03-05'), ['Write']);
});

test('distinct new schedules with identical titles can be stopped separately', () => {
  storage.addPlannedTask(task);
  storage.addPlannedTask({ ...task, id: 'second', scheduledStart: '15:00', order: 1 });
  const next = on('2024-02-29');
  assert.equal(next.length, 2);
  on('2024-03-01');
  storage.updatePlannedTask(next[0].id, { recurring: false }, 'all-future');
  assert.equal(on(next[0].date).length, 2);
  assert.deepEqual(on('2024-03-01').map(t => t.scheduledStart), ['15:00']);
});

test('year rollover archives each past year separately and keeps live history', () => {
  const year = new Date().getFullYear();
  const entries = [year - 2, year - 1, year].map(y => ({
    habitId: 'h', date: y + '-01-01', completed: true,
  }));
  storage.saveEntries(entries);
  assert.equal(storage.checkAndArchiveIfNewYear(), true);
  assert.deepEqual(storage.getArchivedYears(), [year - 1, year - 2]);
  assert.deepEqual(storage.getYearData(year - 1).entries, [entries[1]]);
  assert.equal(storage.getYearData(year), null);
  assert.deepEqual(storage.getEntries(), entries);
  assert.equal(storage.checkAndArchiveIfNewYear(), false);
});

test('backup restores tasks, exceptions and notes, and older imports leave them alone', () => {
  storage.addPlannedTask(task);
  storage.deletePlannedTask(on('2024-02-29')[0].id);
  storage.saveDayNote(task.date, 'A note');
  storage.updateEntryNote('h', task.date, 'Before completion');
  const backup = JSON.parse(JSON.stringify(storage.exportData()));
  storage.savePlannedTasks([]);
  storage.saveRecurringTaskSkips([]);
  storage.saveDayNotes([]);
  storage.importData(backup);
  assert.equal(storage.getEntries()[0].note, 'Before completion');
  assert.equal(storage.getEntries()[0].completed, false);
  storage.importData({ habits: [], entries: [] });
  assert.equal(storage.getDayNote(task.date).note, 'A note');
  assert.deepEqual(titles('2024-02-29'), []);
  assert.deepEqual(titles('2024-03-01'), ['Read']);
});

test('adding a task or moving it between habits updates weighted progress', () => {
  storage.addPlannedTask({ ...task, habitId: 'h' });
  storage.toggleTaskCompletion(task.id);
  storage.addPlannedTask({ ...task, habitId: 'h', id: 'extra', priority: 'low' });
  assert.equal(storage.getEntries()[0].completionPercentage, 75);
  storage.updatePlannedTask('extra', { habitId: 'other' }, 'all-future');
  assert.equal(storage.getEntries()[0].completed, true);
  assert.equal(storage.getEntries()[1].completed, false);
});

test('current and best streaks count full runs, break on missed days and ignore duplicates', () => {
  const done = daysAgo => ({ date: formatDate(subDays(new Date(), daysAgo)), completed: true });
  assert.deepEqual(calculateStreak([done(2), done(0), done(1), done(1)]), { current: 3, longest: 3 });
  assert.deepEqual(calculateStreak([done(0), done(2), done(3)]), { current: 1, longest: 2 });
  assert.deepEqual(calculateStreak([done(2), done(3)]), { current: 0, longest: 2 });
  assert.deepEqual(calculateStreak([done(1), done(2)]), { current: 2, longest: 2 });
});

test('weekly habit streaks and rates ignore days off', () => {
  const entries = [0, 7, 14].map(daysAgo => ({
    habitId: 'h', date: formatDate(subDays(new Date(), daysAgo)), completed: true,
  }));
  const stats = calculateHabitStats({ id: 'h', createdAt: entries[2].date, activeDays: [new Date().getDay()] }, entries);
  assert.equal(stats.currentStreak, 3);
  assert.equal(stats.completionRate, 100);
});

test('future edits update already-saved habit progress without changing the completion time', () => {
  storage.addPlannedTask({ ...task, habitId: 'h' });
  const [future] = on('2024-03-10');
  storage.toggleTaskCompletion(future.id);
  const entry = () => storage.getEntriesForDate(future.date).find(e => e.habitId === 'h');
  const completedAt = entry().completedAt;
  storage.updatePlannedTask(task.id, { title: 'New book' }, 'all-future');
  assert.equal(entry().completedAt, completedAt);
  storage.updatePlannedTask(task.id, { habitId: 'other' }, 'all-future');
  assert.equal(entry().completed, false);
  assert.deepEqual(entry().tasks, []);
  assert.deepEqual(storage.getPlannedTasksForHabit('other', future.date).map(t => t.id), [future.id]);
  storage.deletePlannedTask(task.id, 'all-future');
  assert.deepEqual(titles(future.date), []);
  assert.ok(storage.getEntriesForDate(future.date).every(e => !e.completed));
});

test('deleting the first day keeps the original schedule across a long gap', () => {
  storage.addPlannedTask(task);
  storage.deletePlannedTask(task.id);
  assert.deepEqual(titles(task.date), []);
  assert.deepEqual(titles('2030-03-01'), ['Read']);
  assert.deepEqual(titles('2024-04-01'), ['Read']);
  assert.equal(storage.getPlannedTasks().length, 2);
});

test('weekends start on Saturday and custom repeat days survive missed weeks', () => {
  storage.addPlannedTask({ ...task, repeatDays: WEEKENDS });
  assert.deepEqual(titles(task.date), []);
  assert.deepEqual(titles('2024-03-01'), []);
  assert.deepEqual(titles('2024-03-02'), ['Read']);
  assert.deepEqual(titles('2024-03-03'), ['Read']);
  assert.deepEqual(titles('2024-03-04'), []);
  storage.addPlannedTask({ ...task, id: 'custom', title: 'Swim', repeatDays: [1, 3] });
  assert.deepEqual(titles('2024-04-01'), ['Swim']);
  assert.deepEqual(titles('2024-04-02'), []);
  assert.deepEqual(titles('2024-04-03'), ['Swim']);
});

test('changing repeat days removes already planned off-days and preserves earlier history', () => {
  storage.addPlannedTask(task);
  const [saturday] = on('2024-03-02');
  on('2024-03-03');
  on('2024-03-04');
  storage.updatePlannedTask(saturday.id, { repeatDays: WEEKDAYS, title: 'Work' }, 'all-future');
  assert.deepEqual(titles('2024-03-01'), ['Read']);
  assert.deepEqual(titles('2024-03-02'), []);
  assert.deepEqual(titles('2024-03-03'), []);
  assert.deepEqual(titles('2024-03-04'), ['Work']);
  assert.deepEqual(titles('2024-05-11'), []);
});

test('pause covers preloaded dates and resume preserves the gap, edits and completed history', () => {
  storage.addPlannedTask(task);
  storage.toggleTaskCompletion(task.id);
  const [later] = on('2024-03-15');
  storage.updatePlannedTask(later.id, { title: 'Edited' }, 'all-future');
  on('2024-03-01');
  storage.changeSchedule(task.id, 'pause', task.date);
  assert.equal(on(task.date)[0].completed, true);
  assert.equal(storage.getSchedules('2024-03-05')[0].paused, true);
  assert.deepEqual(titles('2024-03-15'), []);
  assert.deepEqual(titles('2024-03-01'), []);
  storage.changeSchedule(task.id, 'resume', '2024-03-10');
  assert.deepEqual(titles('2024-03-09'), []);
  assert.deepEqual(titles('2024-03-10'), ['Read']);
  assert.deepEqual(titles('2024-03-20'), ['Edited']);
  storage.changeSchedule(task.id, 'end', '2024-03-11');
  assert.equal(storage.getSchedules('2024-03-11').length, 0);
  assert.deepEqual(titles('2024-03-25'), []);
  assert.deepEqual(titles('2024-03-10'), ['Read']);
});

test('pausing the first task and resuming the same day survives backup and reload', () => {
  storage.addPlannedTask(task);
  storage.changeSchedule(task.id, 'pause', task.date);
  assert.deepEqual(titles(task.date), []);
  const backup = storage.exportData();
  storage.saveRecurringTaskSkips([]);
  storage.importData(backup);
  assert.equal(storage.getSchedules(task.date)[0].paused, true);
  storage.changeSchedule(task.id, 'resume', task.date);
  assert.deepEqual(titles(task.date), ['Read']);
  assert.deepEqual(titles('2024-03-03'), ['Read']);
});

test('resuming a pending task restores its share of weighted habit progress', () => {
  storage.addPlannedTask({ ...task, habitId: 'h' });
  storage.addPlannedTask({ ...task, habitId: 'h', id: 'extra', recurring: false, priority: 'low' });
  storage.toggleTaskCompletion('extra');
  storage.changeSchedule(task.id, 'pause', task.date);
  assert.equal(storage.getEntries()[0].completed, true);
  storage.changeSchedule(task.id, 'resume', task.date);
  const entry = storage.getEntries()[0];
  assert.equal(entry.completed, false);
  assert.equal(entry.completionPercentage, 25);
  assert.deepEqual(entry.tasks, on(task.date).map(t => t.id));
});

test('undo restores a series, linked progress and skipped dates alongside new tasks', () => {
  storage.addPlannedTask({ ...task, habitId: 'h' });
  storage.toggleTaskCompletion(task.id);
  storage.deletePlannedTask(on('2024-03-01')[0].id);
  const undo = captureDeletion(() => storage.deletePlannedTask(task.id, 'all-future'));
  storage.addPlannedTask({ ...task, id: 'unrelated', title: 'Call', recurring: false });
  assert.equal(undo(), true);
  assert.deepEqual(titles(task.date), ['Read', 'Call']);
  assert.equal(storage.getEntries()[0].completed, true);
  assert.deepEqual(titles('2024-03-01'), []);
  assert.deepEqual(titles('2024-03-04'), ['Read']);
});

test('undo keeps a newer note if the deleted record was replaced', () => {
  storage.saveDayNote(task.date, 'Original');
  const undo = captureDeletion(() => storage.deleteDayNote(task.date));
  storage.saveDayNote(task.date, 'Replacement');
  assert.equal(undo(), false);
  assert.equal(storage.getDayNote(task.date).note, 'Replacement');
});

test('backup reminders use calendar days, honor snooze and warn independently of reminders', () => {
  assert.equal(backupStatus('2024-03-06').due, false);
  storage.addPlannedTask(task);
  assert.equal(backupStatus('2024-03-05').due, false);
  assert.equal(backupStatus('2024-03-06').due, true);
  localStorage.setItem('trackr-backup-snooze', '2024-03-06');
  assert.equal(backupStatus('2024-03-06').due, false);
  assert.equal(backupStatus('2024-03-07').due, true);
  localStorage.setItem('trackr-last-export', '2024-03-07');
  assert.equal(backupStatus('2024-03-08').due, false);
  localStorage.setItem('trackr-backup-interval', '0');
  localStorage.setItem('habit-tracker-year-2023', 'a'.repeat(WARNING_BYTES / 2));
  assert.equal(backupStatus('2025-03-08').high, true);
  assert.equal(backupStatus('2025-03-08').due, false);
});

test('midweek reports compare elapsed weekdays and exclude days off and future completions', () => {
  const habit = { id: 'h', name: 'Read', createdAt: '2024-02-01', priority: 'high', activeDays: [1, 3, 5] };
  const entries = ['2024-02-26', '2024-03-01', '2024-03-04', '2024-03-06', '2024-03-08']
    .map(date => ({ date, completed: true, habitId: 'h' }));
  const report = weeklyReport([habit], entries, '2024-03-06', 0);
  assert.equal(report.completed, 2);
  assert.equal(report.total, 2);
  assert.equal(report.points, 6);
  assert.equal(report.pointChange, 3);
  assert.equal(report.rows[0].change, 50);
  assert.equal(weeklyReport([habit], entries, '2024-03-06', 1).total, 3);
});

const reading = { id: 'book', name: 'Read', createdAt: '2024-02-01', priority: 'medium' };

test('preview respects weekdays, exceptions, pauses and a permanent stop', () => {
  assert.deepEqual(occurrencePreview('2024-03-01', WEEKDAYS, [
    { date: '2024-03-04' }, { date: '2024-03-05', kind: 'pause', until: '2024-03-08' },
    { date: '2024-03-11', allFuture: true },
  ]), ['2024-03-01', '2024-03-08']);
});

test('reviewing a missed repeat is read only and recovery moves just one occurrence', () => {
  storage.addPlannedTask(task);
  assert.equal(storage.previewDay('2024-03-02').length, 1);
  assert.equal(storage.getPlannedTasks().length, 1);
  const missed = on('2024-03-02')[0];
  const undo = captureDeletion(() => storage.moveTask(missed.id, getToday()));
  assert.equal(on(missed.date).length, 0);
  assert.equal(on(getToday()).filter(t => t.id === missed.id && !t.recurring).length, 1);
  assert.equal(on('2024-03-03')[0].seriesId, task.id);
  assert.equal(undo(), true);
  assert.equal(on(missed.date)[0].recurring, true);
});

test('manual order leaves other dates alone', () => {
  storage.savePlannedTasks([task, { ...task, id: 'b', order: 1 }, { ...task, id: 'other', date: '2024-02-29', order: 9 }]);
  storage.reorderPlannedTasks(['b', task.id]);
  assert.deepEqual(on(task.date).map(t => t.id), ['b', task.id]);
  assert.equal(storage.getPlannedTasks().find(t => t.id === 'other').order, 9);
});

test('task priorities replace the daily goal and habit points until the last task is removed', () => {
  const today = getToday();
  storage.addHabit({ ...reading, icon: '📚', goal: { target: 20, unit: 'pages' } });
  const progress = () => todayProgress(storage.getHabits(), storage.getEntries(), today, []);
  const check = (score, percent, done) => {
    const result = progress();
    assert.deepEqual([result.score, result.percent, result.done], [score, percent, done]);
  };
  storage.setAmount('book', today, 5);
  check(0.5, 25, 0);
  storage.addPlannedTask({ ...task, date: today, recurring: false, habitId: 'book' });
  storage.addPlannedTask({ ...task, id: 'extra', date: today, recurring: false, habitId: 'book', priority: 'low' });
  storage.toggleEntry('book', today, 'Keep this note');
  storage.setAmount('book', today, 24);
  check(0, 0, 0);
  storage.toggleTaskCompletion(task.id);
  check(3, 75, 0);
  assert.equal(storage.getEntries()[0].completionPercentage, 75);
  storage.toggleTaskCompletion('extra');
  check(4, 100, 1);
  storage.toggleEntry('book', today);
  check(4, 100, 1);
  storage.toggleTaskCompletion(task.id);
  check(1, 25, 0);
  storage.importData(JSON.parse(JSON.stringify(storage.exportData())));
  check(1, 25, 0);
  storage.deletePlannedTask(task.id);
  check(1, 100, 1);
  storage.deletePlannedTask('extra');
  check(0.5, 25, 0);
  assert.equal(storage.getEntries()[0].note, 'Keep this note');
  assert.equal(storage.getEntries()[0].amount, 5);
  assert.equal(storage.getHabits()[0].icon, '📚');
  storage.toggleEntry('book', today);
  check(2, 100, 1);
});

test('legacy goal entries and other habits contribute their own available points', () => {
  const date = '2024-02-28';
  storage.saveHabits([{ ...reading, goal: { target: 20, unit: 'pages' } }, { ...reading, id: 'other' }]);
  storage.saveEntries([{ habitId: 'book', date, completed: true, amount: 20, completionPercentage: 100 }]);
  storage.savePlannedTasks([
    { ...task, habitId: 'book', completed: true },
    { ...task, id: 'extra', seriesId: 'extra', priority: 'low', habitId: 'book' },
    { ...task, id: 'solo', priority: 'critical', completed: true },
  ]);
  const progress = () => todayProgress(storage.getHabits(), storage.getEntries(), date, []);
  assert.equal(progress().percent, 50);
  assert.equal(progress().done, 0);
  assert.equal(weeklyReport(storage.getHabits(), storage.getEntries(), date, 0).points, 3);
  storage.toggleEntry('other', date);
  assert.equal(progress().percent, 83);
  storage.updatePlannedTask('extra', { priority: 'critical' }, 'all-future');
  assert.equal(progress().percent, 50);
  storage.toggleTaskCompletion('extra');
  assert.equal(progress().score, 10);
  assert.equal(progress().done, 2);
});

test('recurring tasks override a completed goal on return, and pausing restores it', () => {
  const today = getToday();
  storage.addHabit({ ...reading, goal: { target: 10, unit: 'pages' } });
  storage.setAmount('book', today, 10);
  storage.addPlannedTask({ ...task, habitId: 'book' });
  const progress = () => todayProgress(storage.getHabits(), storage.getEntries(today), today, []);
  assert.equal(progress().done, 0);
  assert.equal(storage.getPlannedTasks().length, 1);
  const [copy] = on(today);
  assert.equal(storage.getEntriesForDate(today)[0].completed, false);
  storage.toggleTaskCompletion(copy.id);
  assert.equal(progress().score, 3);
  storage.toggleTaskCompletion(copy.id);
  storage.changeSchedule(task.id, 'pause', today);
  assert.equal(progress().score, 2);
  storage.changeSchedule(task.id, 'resume', today);
  assert.equal(progress().done, 0);
  storage.updateHabit('book', { goal: { target: 5, unit: 'pages' } });
  assert.equal(progress().score, 0);
});

test('a habit without a goal also requires all linked tasks and scores each priority once', () => {
  const date = getToday();
  storage.addHabit({ ...reading, priority: 'critical' });
  storage.toggleEntry('book', date);
  storage.addPlannedTask({ ...task, habitId: 'book', date, priority: 'low', recurring: false });
  storage.toggleEntry('book', date);
  const progress = () => todayProgress(storage.getHabits(), storage.getEntries(), date, []);
  assert.equal(progress().done, 0);
  storage.toggleTaskCompletion(task.id);
  assert.equal(progress().score, 1);
  storage.updateHabit('book', { priority: 'high', goal: { target: 5, unit: 'pages' } });
  assert.equal(progress().score, 1);
  storage.updatePlannedTask(task.id, { habitId: undefined });
  assert.equal(progress().done, 0);
  storage.setAmount('book', date, 5);
  assert.equal(progress().score, 3);
});

test('vacation is inclusive, pauses even preloaded repeats, preserves one-offs and both streaks', () => {
  const vacations = [{ start: '2024-03-02', end: '2024-03-04' }];
  const entries = ['2024-03-01','2024-03-05'].map(date => ({ date, habitId: 'book', completed: true }));
  storage.addPlannedTask(task);
  on('2024-03-02');
  storage.addPlannedTask({ ...task, recurring: false, id: 'single', date: '2024-03-04' });
  storage.saveVacations(vacations);
  assert.equal(on('2024-03-02').length, 0);
  assert.equal(on('2024-03-04').length, 1);
  assert.equal(on('2024-03-05').length, 1);
  assert.deepEqual(dailyStreaks([reading], entries, '2024-03-05', vacations), { perfect: 2, any: 2 });
  assert.equal(weeklyReport([reading], entries, '2024-03-05', 0, vacations).total, 1);
  const backup = storage.exportData();
  storage.saveVacations([]);
  storage.importData(backup);
  assert.deepEqual(storage.getVacations(), vacations);
});

test('insights ignore today and days off, and compare four closed weeks', () => {
  const result = insights([{ ...reading, activeDays: [1, 2] }], [
    { habitId: 'book', date: '2024-03-04', completed: true },
    { habitId: 'book', date: '2024-03-05', completed: true },
  ], '2024-03-05');
  assert.equal(result.best.day, 'Mon');
  assert.equal(result.topMiss[1], 7);
  assert.deepEqual(result.rates, [0, 0, 0, 50]);
});

test('a missing recurring title cannot break daily loading, search data or schedule sorting', () => {
  const raw = JSON.stringify([
    { ...task, title: undefined },
    { ...task, id: 'second', title: null, description: 17 },
    { ...task, id: 'named', title: undefined, name: 'Stretch' },
    { ...task, id: 'valid', title: 'Walk' },
  ]);
  localStorage.setItem('habit-tracker-planned-tasks', raw);
  const date = '2027-01-01';
  const preview = storage.previewDay(date);
  assert.deepEqual(preview.map(t => t.title), ['Untitled task', 'Untitled task', 'Stretch', 'Walk']);
  assert.equal(new Set(preview.map(seriesKey)).size, 4);
  assert.equal(localStorage.getItem('habit-tracker-planned-tasks'), raw);
  assert.equal(storage.getSchedules(date).length, 4);
  const current = on(date);
  assert.equal(current.length, 4);
  assert.deepEqual(on(date), current);
  storage.updatePlannedTask(current[0].id, { title: 'Meditate' }, 'all-future');
  assert.deepEqual(titles('2027-01-02'), ['Meditate', 'Untitled task', 'Stretch', 'Walk']);
});

test('an incomplete repeat template retains its skip identity and stays paused or ended', () => {
  const record = { date: task.date, identity: 'old-schedule', template: { ...task, title: undefined } };
  localStorage.setItem('habit-tracker-recurring-task-skips', JSON.stringify([record]));
  assert.deepEqual(titles(task.date), []);
  assert.equal(storage.getSchedules(task.date)[0].id, record.identity);
  assert.deepEqual(titles('2024-03-01'), ['Untitled task']);
  storage.changeSchedule(record.identity, 'end', '2024-03-02');
  assert.deepEqual(titles('2027-01-01'), []);
});

test('malformed titles are recoverable on import without changing valid legacy keys', () => {
  assert.equal(seriesKey({ ...task, title: ' READ ', description: '  A Book ' }), 'standalone::read::a book');
  assert.equal(seriesKey({ ...task, title: undefined, seriesId: 'saved' }), 'saved');
  assert.notEqual(seriesKey({ ...task, title: undefined }), seriesKey({ ...task, title: 'Untitled task' }));
  storage.importData({ habits: [], entries: [], plannedTasks: [
    { ...task, title: { invalid: true }, seriesId: 'saved' },
    { ...task, id: 'once', recurring: false, title: '  ' },
  ] });
  assert.deepEqual(titles(task.date), ['Untitled task', 'Untitled task']);
  assert.equal(on('2027-01-01')[0].seriesId, 'saved');
  storage.importData(JSON.parse(JSON.stringify(storage.exportData())));
  assert.equal(on('2027-01-01').length, 1);
});

test('Schedules formats the first valid date even if the oldest copy is missing its date', () => {
  storage.savePlannedTasks([
    { ...task, id: 'broken', date: undefined, title: undefined, seriesId: 'reading' },
    { ...task, seriesId: 'reading' },
  ]);
  const [row] = storage.getSchedules('2027-01-01');
  assert.equal(format(parseISO(row.start), 'MMM d, yyyy'), 'Feb 28, 2024');
  assert.equal(row.task.title, 'Read');
  assert.deepEqual(titles('2027-01-01'), ['Read']);
  assert.ok(storage.getPlannedTasks().some(t => t.id === 'broken'));
});

test('an undated template uses its saved exception date and respects skips and pauses', () => {
  storage.saveRecurringTaskSkips([{
    date: task.date, identity: 'reading', template: { ...task, date: undefined },
  }]);
  const [row] = storage.getSchedules(task.date);
  assert.equal(row.start, task.date);
  assert.equal(row.id, 'reading');
  assert.deepEqual(titles('2024-02-27'), []);
  assert.deepEqual(titles(task.date), []);
  assert.deepEqual(titles('2024-02-29'), ['Read']);
  storage.changeSchedule('reading', 'pause', '2024-03-01');
  assert.deepEqual(titles('2026-12-31'), []);
  storage.changeSchedule('reading', 'resume', '2027-01-01');
  assert.deepEqual(titles('2027-01-01'), ['Read']);
  storage.changeSchedule('reading', 'end', '2027-01-02');
  assert.equal(storage.getSchedules('2027-01-01')[0].end, '2027-01-02');
  assert.deepEqual(storage.getSchedules('2027-01-02'), []);
  assert.deepEqual(titles('2027-01-02'), []);
});

test('invalid dates cannot create phantom repeats or hide a valid schedule', () => {
  const invalid = [undefined, null, 123, '', '2025-02-29', '2024-13-01', 'bad'];
  storage.savePlannedTasks([task, ...invalid.map((date, i) => ({
    ...task, id: 'invalid-' + i, date, title: 'Broken ' + i,
  }))]);
  storage.saveRecurringTaskSkips([
    { identity: seriesKey(task), date: '2025-02-29', allFuture: true },
    { identity: seriesKey(task), kind: 'pause', date: task.date, until: 'not-a-date' },
    { identity: 'invalid', date: undefined, template: { ...task, date: undefined } },
  ]);
  assert.deepEqual(storage.getSchedules('2027-01-01').map(r => [r.start, r.end]), [[task.date, undefined]]);
  assert.deepEqual(titles('2027-01-01'), ['Read']);
  assert.equal(storage.getPlannedTasks().length, invalid.length + 2);
});
