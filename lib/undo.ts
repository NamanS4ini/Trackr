// Only restore records affected by the deletion. A task or note created
// while the Undo button is visible must survive the restore.
const keys = ['habits', 'entries', 'planned-tasks', 'recurring-task-skips', 'day-notes', 'vacations']
  .map(key => 'habit-tracker-' + key);

type Row = Record<string, unknown>;

function rowKey(item: Row) {
  return JSON.stringify([item.id, item.habitId, item.date, item.identity, item.kind, item.allFuture, item.start]);
}

function read(key: string): Row[] {
  return JSON.parse(localStorage.getItem(key) ?? '[]');
}

function index(items: Row[]) {
  return new Map(items.map(item => [rowKey(item), JSON.stringify(item)]));
}

export function captureDeletion(remove: () => void) {
  const before = keys.map(key => localStorage.getItem(key));
  remove();
  const changes = keys.flatMap((key, i) => {
    if (before[i] === localStorage.getItem(key)) return [];
    const original: Row[] = JSON.parse(before[i] ?? '[]');
    const old = index(original);
    const after = index(read(key));
    const changed = new Set([...old.keys(), ...after.keys()]);
    for (const id of changed) if (old.get(id) === after.get(id)) changed.delete(id);
    return [{ key, original, after, changed }];
  });
  return () => {
    const writes: [string, string][] = [];
    for (const { key, original, after, changed } of changes) {
      const current = read(key);
      const live = index(current);
      for (const id of changed) if (live.get(id) !== after.get(id)) return false;
      const restored = current.filter(item => !changed.has(rowKey(item)));
      original.forEach((item, i) => {
        if (changed.has(rowKey(item))) restored.splice(i, 0, item);
      });
      writes.push([key, JSON.stringify(restored)]);
    }
    const rollback = writes.map(([key]) => localStorage.getItem(key));
    try {
      writes.forEach(([key, value]) => localStorage.setItem(key, value));
    } catch (error) {
      writes.forEach(([key], i) => localStorage.setItem(key, rollback[i] ?? '[]'));
      throw error;
    }
    return true;
  };
}
