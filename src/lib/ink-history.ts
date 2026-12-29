type Lift = { cell: number; at: number };

export type InkHistory = {
  lifts: Lift[];
  groupNext: boolean;
};

export function takeInkUndo(history: InkHistory, cell?: number) {
  const matches = (lift: Lift) => cell === undefined || lift.cell === cell;
  const last = history.lifts.findLastIndex(matches);
  const removed = new Map<number, number>();
  if (last < 0) return removed;

  const cutoff = history.lifts[last].at - 1000;
  for (let i = last; i >= 0; i--) {
    const lift = history.lifts[i];
    if (i !== last && (!history.groupNext || lift.at < cutoff)) break;
    if (!matches(lift)) continue;
    history.lifts.splice(i, 1);
    removed.set(lift.cell, (removed.get(lift.cell) ?? 0) + 1);
  }
  history.groupNext = false;
  return removed;
}
