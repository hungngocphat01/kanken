export type Stroke = {
  points: [number, number, number, number][];
  pen: boolean;
};

type Point = Stroke["points"][number];

// Coordinates are in the pad's 400-unit space. Limit correction to about
// one pen width. Read inward from either tip without reversing the stroke.
const tipRadius = 11;
const tipMs = 26;
const directionLength = 16;

export function smoothTips(points: Point[], amount: number, finished: boolean) {
  if (amount === 0 || points.length < 4) return points;
  let result = points;
  function adjust(step: 1 | -1) {
    const edge = step === 1 ? 0 : points.length - 1;
    const tip = points[edge];
    let pivot = edge;
    let traveled = 0;
    let moves = 0;
    for (let i = edge + step; points[i]; i += step) {
      const q = points[i],
        prev = points[i - step];
      const distance = Math.hypot(q[0] - prev[0], q[1] - prev[1]);
      if (traveled + distance > tipRadius || Math.abs(q[3] - tip[3]) > tipMs)
        break;
      if (distance > 0.5) moves++;
      traveled += distance;
      pivot = i;
    }
    if (traveled < 0.5) return;
    const [x, y] = points[pivot];
    // Estimate the local axis from the stable part of the stroke. Short
    // dots and taps do not have enough travel to define an axis.
    let dx = 0,
      dy = 0,
      length = 0;
    for (let i = pivot + step; points[i]; i += step) {
      dx = x - points[i][0];
      dy = y - points[i][1];
      length = Math.hypot(dx, dy);
      if (length >= directionLength) break;
    }
    if (length < directionLength) return;
    dx /= length;
    dy /= length;
    // A sustained motion in a new direction is likely an intentional hook.
    if (moves >= 3 && Math.hypot(tip[0] - x, tip[1] - y) > 0.9 * traveled)
      return;
    for (let i = edge; i !== pivot; i += step) {
      const [px, py, pressure, time] = points[i];
      const along = Math.max(0, (px - x) * dx + (py - y) * dy);
      const weight = amount / 100;
      const shiftX = (x + along * dx - px) * weight;
      const shiftY = (y + along * dy - py) * weight;
      if (Math.abs(shiftX) + Math.abs(shiftY) < 0.01) continue;
      if (result === points) result = points.slice();
      result[i] = [px + shiftX, py + shiftY, pressure, time];
    }
  }
  adjust(1);
  if (finished) adjust(-1);
  return result;
}
