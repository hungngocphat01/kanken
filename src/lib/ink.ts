import { getStroke, type StrokeOptions } from "perfect-freehand";

export const INK_TOOLS = ["pen", "brush", "pencil"] as const;
export type InkTool = (typeof INK_TOOLS)[number];

export type Stroke = {
  points: [number, number, number, number][];
  pen: boolean;
  tool: InkTool;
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

const inkColor = "#172d39";
const graphiteColor = "#303239";
const graphitePatterns = new WeakMap<Document, CanvasPattern>();

function graphitePattern(ctx: CanvasRenderingContext2D) {
  const doc = ctx.canvas.ownerDocument;
  let pattern = graphitePatterns.get(doc);
  if (pattern) return pattern;
  const tile = doc.createElement("canvas");
  tile.width = tile.height = 64;
  const grain = tile.getContext("2d")!;
  const image = grain.createImageData(tile.width, tile.height);
  let seed = 50431;
  for (let i = 0; i < image.data.length; i += 4) {
    // Fixed seed and canvas-local coordinates keep the grain stationary.
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const tone = seed >>> 24;
    image.data[i] = 48;
    image.data[i + 1] = 50;
    image.data[i + 2] = 57;
    image.data[i + 3] = tone < 60 ? tone : 120 + (tone >> 1);
  }
  grain.putImageData(image, 0, 0);
  pattern = ctx.createPattern(tile, "repeat") ?? undefined;
  if (pattern) graphitePatterns.set(doc, pattern);
  return pattern;
}

function strokeOptions(
  stroke: Stroke,
  amount: number,
  size: number,
  finished: boolean,
): StrokeOptions {
  const options: StrokeOptions = {
    size,
    thinning: 0.36,
    smoothing: amount / 100,
    streamline: 0.1,
    simulatePressure: !stroke.pen,
    // Let the live tip reach the latest sample even when smoothing.
    last: true,
  };
  switch (stroke.tool) {
    case "brush": {
      const tip = stroke.points[0];
      const canTaper =
        tip &&
        stroke.points.some(
          ([x, y]) => Math.hypot(x - tip[0], y - tip[1]) >= size * 2,
        );
      return {
        ...options,
        size: size * 1.3,
        thinning: 0.78,
        streamline: 0.15,
        smoothing: Math.min(1, amount * 0.012),
        start: canTaper ? { taper: size * 0.8 } : undefined,
        end: canTaper && finished ? { taper: size * 1.8 } : undefined,
      };
    }
    case "pencil":
      return {
        ...options,
        size: size * 0.67,
        thinning: 0.24,
        streamline: 0.06,
        smoothing: amount * 0.0075,
      };
    case "pen":
      return options;
  }
}

export function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  amount: number,
  size: number,
  finished: boolean,
) {
  const tipAmount =
    stroke.tool === "brush"
      ? Math.min(100, amount * 1.1)
      : stroke.tool === "pencil"
        ? amount * 0.65
        : amount;
  const samples = smoothTips(stroke.points, tipAmount, finished);
  const path = getStroke(
    samples,
    strokeOptions(stroke, amount, size, finished),
  );
  if (!path.length) return;
  const [firstX, firstY] = path[0];
  const [lastX, lastY] = path[path.length - 1];
  ctx.beginPath();
  ctx.moveTo((firstX + lastX) / 2, (firstY + lastY) / 2);
  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i];
    const [nx, ny] = path[(i + 1) % path.length];
    ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  if (stroke.tool === "pencil") {
    // Use the early contact pressure for opacity. Continuing the stroke
    // changes the width under the current tip without recoloring its tail.
    const pressure = stroke.pen
      ? (stroke.points[1] ?? stroke.points[0])[2]
      : 0.5;
    ctx.save();
    ctx.fillStyle = graphitePattern(ctx) ?? graphiteColor;
    ctx.globalAlpha *= 0.55 + pressure * 0.4;
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = inkColor;
  ctx.fill();
}
