import { getStroke, type StrokeOptions } from "perfect-freehand";

export const INK_TOOLS = ["pen", "brush", "pencil"] as const;
export type InkTool = (typeof INK_TOOLS)[number];

export type Stroke = {
  points: [number, number, number, number][];
  pen: boolean;
  tool: InkTool;
};

type Point = Stroke["points"][number];

export function appendInkSample(
  stroke: Stroke,
  point: Point,
  released = false,
) {
  const [x, y, pressure, time] = point;
  const last = stroke.points.at(-1);
  if (released && last && Math.hypot(x - last[0], y - last[1]) < 0.5) return;

  // Lift can provide a position, but its pressure no longer measures contact.
  const contactPressure =
    stroke.pen && (released || !pressure)
      ? (last?.[2] ?? 0.5)
      : pressure || 0.5;
  stroke.points.push([x, y, contactPressure, time]);
}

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
    let furthest = 0;
    for (let i = pivot - step; i !== edge - step; i -= step) {
      const [px, py, pressure, time] = points[i];
      let along = Math.max(0, (px - x) * dx + (py - y) * dy);
      // A corrected lift should finish forward instead of doubling back into
      // a rounded corner. The coherent-hook check above keeps deliberate turns.
      if (step === -1) {
        furthest = Math.max(furthest, along);
        along = furthest;
      }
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

/**
 * Corner-preserving polyline smoothing. Removes high-frequency hand/stylus
 * micro-jitter while keeping sharp kanji corners (折れ / 跳ね) crisp and
 * anchoring endpoints so live ink stays glued to the tip.
 */
export function smoothCenterline(points: Point[], amount: number): Point[] {
  const factor = Math.max(0, Math.min(1, amount / 100));
  if (factor === 0 || points.length < 3) return points;

  // Collapse sub-unit duplicate samples while keeping start/end anchored.
  const filtered: Point[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = filtered[filtered.length - 1];
    const curr = points[i];
    if (Math.hypot(curr[0] - prev[0], curr[1] - prev[1]) >= 0.8) {
      filtered.push(curr);
    }
  }
  filtered.push(points[points.length - 1]);
  if (filtered.length < 3) return filtered;

  // Measure turning angle over a macro chord (~7 pad units back & forward) so
  // real kanji corners stay crisp while 1px Apple Pencil micro-jitter never
  // gets mistaken for a corner and locked into a spike.
  const chordWindow = 7;
  const straightness = new Float32Array(filtered.length);
  for (let i = 1; i < filtered.length - 1; i++) {
    let bi = i - 1;
    let bDist = 0;
    while (bi > 0 && bDist < chordWindow) {
      bDist += Math.hypot(
        filtered[bi + 1][0] - filtered[bi][0],
        filtered[bi + 1][1] - filtered[bi][1],
      );
      if (bDist >= chordWindow) break;
      bi--;
    }
    let fi = i + 1;
    let fDist = 0;
    while (fi < filtered.length - 1 && fDist < chordWindow) {
      fDist += Math.hypot(
        filtered[fi][0] - filtered[fi - 1][0],
        filtered[fi][1] - filtered[fi - 1][1],
      );
      if (fDist >= chordWindow) break;
      fi++;
    }
    const ax = filtered[i][0] - filtered[bi][0];
    const ay = filtered[i][1] - filtered[bi][1];
    const bx = filtered[fi][0] - filtered[i][0];
    const by = filtered[fi][1] - filtered[i][1];
    const la = Math.hypot(ax, ay);
    const lb = Math.hypot(bx, by);
    if (la < 0.01 || lb < 0.01) {
      straightness[i] = 1;
      continue;
    }
    const cos = (ax * bx + ay * by) / (la * lb);
    straightness[i] = Math.max(0, Math.min(1, (cos - 0.15) / 0.55));
  }

  let cur: Point[] = filtered.map((p) => [p[0], p[1], p[2], p[3]]);
  const passes = Math.max(1, Math.round(1 + factor * 4));

  for (let pass = 0; pass < passes; pass++) {
    const next: Point[] = cur.slice();
    for (let i = 1; i < cur.length - 1; i++) {
      const prev = cur[i - 1];
      const pt = cur[i];
      const after = cur[i + 1];
      const la = Math.hypot(pt[0] - prev[0], pt[1] - prev[1]);
      const lb = Math.hypot(after[0] - pt[0], after[1] - pt[1]);
      if (la < 0.01 || lb < 0.01) continue;

      const w = 0.44 * factor * straightness[i];
      const pw = 0.35 * factor;

      const total = la + lb;
      const tx = (prev[0] * lb + after[0] * la) / total;
      const ty = (prev[1] * lb + after[1] * la) / total;
      const tp = (prev[2] + pt[2] * 2 + after[2]) / 4;

      next[i] = [
        pt[0] + (tx - pt[0]) * w,
        pt[1] + (ty - pt[1]) * w,
        pt[2] + (tp - pt[2]) * pw,
        pt[3],
      ];
    }
    cur = next;
  }
  return cur;
}

const inkColor = "#172d39";

// Stationary 2D paper-tooth field (in pad 400-unit space) so graphite density
// responds organically to paper grain without repeating harsh tile seams.
const TOOTH_SIZE = 64;
const paperToothGrid = (() => {
  const grid = new Float32Array(TOOTH_SIZE * TOOTH_SIZE);
  let seed = 82463;
  for (let i = 0; i < grid.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    grid[i] = (seed >>> 24) / 255;
  }
  return grid;
})();

function sampleGrid(x: number, y: number): number {
  const xi = ((Math.floor(x) % TOOTH_SIZE) + TOOTH_SIZE) % TOOTH_SIZE;
  const yi = ((Math.floor(y) % TOOTH_SIZE) + TOOTH_SIZE) % TOOTH_SIZE;
  const x1 = (xi + 1) & (TOOTH_SIZE - 1);
  const y1 = (yi + 1) & (TOOTH_SIZE - 1);
  const fx = x - Math.floor(x);
  const fy = y - Math.floor(y);
  const a = paperToothGrid[yi * TOOTH_SIZE + xi];
  const b = paperToothGrid[yi * TOOTH_SIZE + x1];
  const c = paperToothGrid[y1 * TOOTH_SIZE + xi];
  const d = paperToothGrid[y1 * TOOTH_SIZE + x1];
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

function paperTooth(x: number, y: number): number {
  // Combine crisp high-frequency mineral grain with subtle paper fiber waves.
  const fine = sampleGrid(x * 0.92, y * 0.92);
  const fiber = sampleGrid(x * 0.24 + 13.7, y * 0.24 + 29.1);
  return 0.56 + 0.44 * (fine * 0.7 + fiber * 0.3);
}

// High-contrast crisp paper-tooth erosion mask (used via destination-out on a
// per-stroke scratch canvas so edges break into razor-sharp stationary graphite
// speckles instead of blurry airbrush fog — matching Apple PencilKit).
const paperToothPatterns = new WeakMap<Document, CanvasPattern>();
const scratchBuffers = new WeakMap<
  Document,
  { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }
>();

function getPaperToothMask(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const doc = ctx.canvas?.ownerDocument;
  if (!doc) return null;
  let pattern = paperToothPatterns.get(doc);
  if (pattern) return pattern;

  const size = 128;
  const tile = doc.createElement("canvas");
  tile.width = tile.height = size;
  const g = tile.getContext("2d")!;
  const image = g.createImageData(size, size);

  let seed = 42071;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 16) / 65536;
  };

  // Two-octave periodic paper grain: fine sharp mineral valleys + subtle tooth clumps.
  const coarseSize = 32;
  const coarse = new Float32Array(coarseSize * coarseSize);
  for (let i = 0; i < coarse.length; i++) coarse[i] = rand();

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const gx = (px / size) * coarseSize;
      const gy = (py / size) * coarseSize;
      const x0 = Math.floor(gx) & (coarseSize - 1);
      const y0 = Math.floor(gy) & (coarseSize - 1);
      const x1 = (x0 + 1) & (coarseSize - 1);
      const y1 = (y0 + 1) & (coarseSize - 1);
      const fx = gx - Math.floor(gx);
      const fy = gy - Math.floor(gy);
      const c00 = coarse[y0 * coarseSize + x0];
      const c10 = coarse[y0 * coarseSize + x1];
      const c01 = coarse[y1 * coarseSize + x0];
      const c11 = coarse[y1 * coarseSize + x1];
      const clump =
        (c00 + (c10 - c00) * fx) * (1 - fy) +
        (c01 + (c11 - c01) * fx) * fy;

      const micro = rand();
      // High-contrast crisp valley mask: peaks stay solid (erase ~0),
      // valleys punch sharp micro-pores (erase up to ~0.82).
      const valley = micro * 0.66 + clump * 0.34;
      const erase =
        valley < 0.34
          ? 0
          : Math.min(0.84, Math.pow((valley - 0.34) / 0.66, 1.15) * 0.88);

      const idx = (py * size + px) * 4;
      image.data[idx] = 0;
      image.data[idx + 1] = 0;
      image.data[idx + 2] = 0;
      image.data[idx + 3] = Math.round(erase * 255);
    }
  }
  g.putImageData(image, 0, 0);
  pattern = ctx.createPattern(tile, "repeat") ?? undefined;
  if (pattern) paperToothPatterns.set(doc, pattern);
  return pattern ?? null;
}

function getScratchBuffer(
  ctx: CanvasRenderingContext2D,
  minW: number,
  minH: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const doc = ctx.canvas?.ownerDocument;
  if (!doc) return null;
  let buf = scratchBuffers.get(doc);
  if (!buf) {
    const canvas = doc.createElement("canvas");
    buf = { canvas, ctx: canvas.getContext("2d")! };
    scratchBuffers.set(doc, buf);
  }
  // Size the scratch canvas to the local stroke bbox (rounded up to 128px)
  // rather than the full notebook canvas — saves ~30MB of GPU memory on iPad.
  const targetW = Math.min(ctx.canvas.width, Math.ceil(minW / 128) * 128);
  const targetH = Math.min(ctx.canvas.height, Math.ceil(minH / 128) * 128);
  if (buf.canvas.width < targetW || buf.canvas.height < targetH) {
    buf.canvas.width = Math.max(buf.canvas.width, targetW);
    buf.canvas.height = Math.max(buf.canvas.height, targetH);
  }
  return buf;
}

// Crisp-core graphite dabs with granular outer tooth for building smooth
// pressure-varying pencil bodies before applying the stationary paper-tooth mask.
const graphiteDabBank = new WeakMap<Document, HTMLCanvasElement[]>();

function getGraphiteDabs(ctx: CanvasRenderingContext2D): HTMLCanvasElement[] | null {
  const doc = ctx.canvas?.ownerDocument;
  if (!doc) return null;
  let bank = graphiteDabBank.get(doc);
  if (bank) return bank;

  const size = 40;
  const half = size / 2;
  const radius = half - 1;
  bank = [];

  for (let variant = 0; variant < 4; variant++) {
    const tile = doc.createElement("canvas");
    tile.width = tile.height = size;
    const g = tile.getContext("2d")!;
    const image = g.createImageData(size, size);
    let seed = 31337 + variant * 104729;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return (seed >>> 16) / 65536;
    };

    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const dx = (px + 0.5 - half) / radius;
        const dy = (py + 0.5 - half) / radius;
        const dist = Math.hypot(dx, dy);
        if (dist >= 1) continue;

        const speckle = rand();
        // Tighter, crisper core (0..0.64) + distinct granular edge (0.64..1.0),
        // avoiding soft airbrush fog.
        let alpha: number;
        if (dist < 0.62) {
          alpha = speckle > 0.14 ? 0.92 : 0.45;
        } else {
          const edge = (dist - 0.62) / 0.38;
          const threshold = 0.22 + edge * 0.72;
          alpha =
            speckle > threshold
              ? Math.min(1, (speckle - threshold) * 3.8) * (1 - edge * 0.35)
              : 0;
        }
        if (alpha <= 0.01) continue;

        const idx = (py * size + px) * 4;
        // Deep charcoal graphite (#191c1f).
        image.data[idx] = 25;
        image.data[idx + 1] = 28;
        image.data[idx + 2] = 31;
        image.data[idx + 3] = Math.round(alpha * 255);
      }
    }
    g.putImageData(image, 0, 0);
    bank.push(tile);
  }
  graphiteDabBank.set(doc, bank);
  return bank;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return 1;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Per-stroke caches for finished strokes so undo/replay blits in <1ms even
// with dozens of strokes on a large open notebook canvas.
type PencilCacheEntry = {
  key: string;
  sx: number;
  sy: number;
  canvas: HTMLCanvasElement;
};
const pencilStrokeCache = new WeakMap<Stroke, PencilCacheEntry>();
const brushOutlineCache = new WeakMap<
  Stroke,
  { key: string; path: number[][] }
>();
const penCurveCache = new WeakMap<Stroke, { key: string; curve: Point[] }>();

function drawPencil(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  points: Point[],
  amount: number,
  size: number,
  finished: boolean,
) {
  if (!points.length) return;
  const pxScale = ctx.getTransform().a || ctx.canvas.width / 400;
  const cacheKey = finished
    ? `${amount}:${size}:${pxScale.toFixed(4)}:${stroke.points.length}`
    : "";
  if (finished) {
    const cached = pencilStrokeCache.get(stroke);
    if (cached && cached.key === cacheKey) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(cached.canvas, cached.sx, cached.sy);
      ctx.restore();
      return;
    }
  }

  const dabs = getGraphiteDabs(ctx);
  if (!dabs) return;

  // Compute simulated pressure from velocity for finger/mouse input.
  const pressures = points.map((pt, i) => {
    if (stroke.pen) return Math.max(0.14, Math.min(1, pt[2]));
    if (i === 0) return 0.62;
    const prev = points[i - 1];
    const dist = Math.hypot(pt[0] - prev[0], pt[1] - prev[1]);
    const dt = Math.max(4, pt[3] - prev[3]);
    const speed = dist / dt;
    return Math.max(0.32, Math.min(0.8, 0.74 - speed * 0.1));
  });

  for (let i = 1; i < pressures.length - 1; i++) {
    pressures[i] =
      pressures[i - 1] * 0.25 + pressures[i] * 0.5 + pressures[i + 1] * 0.25;
  }

  // Compute tight bounding box in pad space to keep the local scratch tile tiny.
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  let totalLength = 0;
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (i > 0) {
      totalLength += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
    }
  }

  const maxW = ctx.canvas.width / pxScale;
  const maxH = ctx.canvas.height / pxScale;
  const pad = size * 1.1 + 4;
  const bx0 = Math.max(0, Math.floor(minX - pad));
  const by0 = Math.max(0, Math.floor(minY - pad));
  const bx1 = Math.min(maxW, Math.ceil(maxX + pad));
  const by1 = Math.min(maxH, Math.ceil(maxY + pad));
  const bw = bx1 - bx0;
  const bh = by1 - by0;
  if (bw <= 0 || bh <= 0) return;

  const sx = Math.max(0, Math.floor(bx0 * pxScale) - 1);
  const sy = Math.max(0, Math.floor(by0 * pxScale) - 1);
  const sw = Math.min(ctx.canvas.width - sx, Math.ceil(bw * pxScale) + 2);
  const sh = Math.min(ctx.canvas.height - sy, Math.ceil(bh * pxScale) + 2);
  if (sw <= 0 || sh <= 0) return;

  const scratch = getScratchBuffer(ctx, sw, sh);
  if (!scratch) return;
  const sctx = scratch.ctx;
  const toothMask = getPaperToothMask(sctx);

  sctx.save();
  // Clear only the tiny local tile (0, 0, sw, sh) and draw translated by (-sx, -sy).
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, sw, sh);
  sctx.setTransform(pxScale, 0, 0, pxScale, -sx, -sy);

  const first = points[0];
  if (points.length === 1 || totalLength < 0.8) {
    const p = pressures[0];
    const r = size * (0.34 + 0.2 * p);
    sctx.globalAlpha = 0.58 + 0.34 * p;
    sctx.drawImage(dabs[0], first[0] - r, first[1] - r, r * 2, r * 2);
    sctx.drawImage(dabs[1], first[0] - r * 0.85, first[1] - r * 0.85, r * 1.7, r * 1.7);
  } else {
    const canTaper = totalLength >= size * 1.3;
    const startTaperLen = canTaper
      ? Math.min(size * 0.75, totalLength * 0.16)
      : 0;
    const endTaperLen =
      canTaper && finished ? Math.min(size * 1.65, totalLength * 0.26) : 0;

    let traveled = 0;
    let stepIndex = 0;

    const stampAt = (
      x: number,
      y: number,
      pressure: number,
      distAlong: number,
    ) => {
      const tStart =
        startTaperLen > 0 ? smoothstep(0, startTaperLen, distAlong) : 1;
      const tEnd =
        endTaperLen > 0
          ? smoothstep(0, endTaperLen, totalLength - distAlong)
          : 1;
      const taper = Math.min(tStart, tEnd);

      // Crisp everyday pencil radius matched to the inner character box.
      const baseRadius = size * (0.29 + 0.22 * Math.pow(pressure, 0.72));
      const r = Math.max(1.0, baseRadius * (0.36 + 0.64 * taper));

      const tooth = paperTooth(x, y);
      const alpha =
        (0.28 + 0.48 * Math.pow(pressure, 0.72)) * (0.34 + 0.66 * taper) * tooth;

      const dab = dabs[stepIndex & 3];
      const jx = (((stepIndex * 73) % 11) / 10 - 0.5) * r * 0.1;
      const jy = (((stepIndex * 137) % 11) / 10 - 0.5) * r * 0.1;

      sctx.globalAlpha = Math.min(0.95, alpha);
      sctx.drawImage(dab, x + jx - r, y + jy - r, r * 2, r * 2);

      // Rich dark charcoal core spine under firm pressure.
      if (pressure > 0.35 && taper > 0.22) {
        const coreR = r * 0.58;
        sctx.globalAlpha = Math.min(
          0.8,
          (pressure - 0.22) * 0.62 * taper * (0.75 + 0.25 * tooth),
        );
        sctx.drawImage(
          dabs[(stepIndex + 2) & 3],
          x - coreR,
          y - coreR,
          coreR * 2,
          coreR * 2,
        );
      }
      stepIndex++;
    };

    const traceQuad = (
      x0: number,
      y0: number,
      p0: number,
      cx: number,
      cy: number,
      pc: number,
      x1: number,
      y1: number,
      p1: number,
    ) => {
      const chord =
        Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy);
      const avgR = size * (0.29 + 0.22 * ((p0 + p1) * 0.5));
      const spacing = Math.max(0.75, avgR * 0.32);
      const steps = Math.max(1, Math.ceil(chord / spacing));
      let prevX = x0;
      let prevY = y0;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const mt = 1 - t;
        const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
        const y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
        const p = mt * mt * p0 + 2 * mt * t * pc + t * t * p1;
        traveled += Math.hypot(x - prevX, y - prevY);
        stampAt(x, y, p, traveled);
        prevX = x;
        prevY = y;
      }
    };

    stampAt(first[0], first[1], pressures[0], 0);
    if (points.length === 2) {
      const b = points[1];
      traceQuad(
        first[0],
        first[1],
        pressures[0],
        (first[0] + b[0]) / 2,
        (first[1] + b[1]) / 2,
        (pressures[0] + pressures[1]) / 2,
        b[0],
        b[1],
        pressures[1],
      );
    } else {
      let sx = first[0];
      let sy = first[1];
      let sp = pressures[0];
      for (let i = 1; i < points.length - 1; i++) {
        const curr = points[i];
        const next = points[i + 1];
        const mx = (curr[0] + next[0]) / 2;
        const my = (curr[1] + next[1]) / 2;
        const mp = (pressures[i] + pressures[i + 1]) / 2;
        traceQuad(sx, sy, sp, curr[0], curr[1], pressures[i], mx, my, mp);
        sx = mx;
        sy = my;
        sp = mp;
      }
      const last = points[points.length - 1];
      const lp = pressures[points.length - 1];
      traceQuad(
        sx,
        sy,
        sp,
        (sx + last[0]) / 2,
        (sy + last[1]) / 2,
        (sp + lp) / 2,
        last[0],
        last[1],
        lp,
      );
    }
  }

  // Punch crisp world-stationary paper-tooth pores in device-pixel space.
  if (toothMask) {
    sctx.setTransform(1, 0, 0, 1, -sx, -sy);
    sctx.globalCompositeOperation = "destination-out";
    sctx.globalAlpha = 0.62;
    sctx.fillStyle = toothMask;
    sctx.fillRect(sx, sy, sw, sh);
  }
  sctx.restore();

  // Composite 1:1 in exact device pixels to avoid fractional scaling artifacts.
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(scratch.canvas, 0, 0, sw, sh, sx, sy, sw, sh);
  ctx.restore();

  // Cache the tight cropped bitmap for finished strokes so undo/replay is instant.
  const doc = ctx.canvas?.ownerDocument;
  if (finished && doc && sw > 0 && sh > 0) {
    const tile = doc.createElement("canvas");
    tile.width = sw;
    tile.height = sh;
    tile.getContext("2d")!.drawImage(scratch.canvas, 0, 0, sw, sh, 0, 0, sw, sh);
    pencilStrokeCache.set(stroke, { key: cacheKey, sx, sy, canvas: tile });
  }
}

function strokeOptions(
  stroke: Stroke,
  amount: number,
  size: number,
  finished: boolean,
): StrokeOptions {
  const start = stroke.points[0];
  const canTaper =
    start &&
    stroke.points.some(
      ([x, y]) => Math.hypot(x - start[0], y - start[1]) >= size * 2,
    );
  return {
    size: size * 1.3,
    thinning: 0.78,
    smoothing: Math.min(1, amount * 0.012),
    streamline: 0.24,
    simulatePressure: !stroke.pen,
    last: true,
    start: canTaper ? { taper: size * 0.8 } : undefined,
    end: canTaper && finished ? { taper: size * 1.8 } : undefined,
  };
}

function drawPen(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  amount: number,
  size: number,
  finished: boolean,
) {
  const first = stroke.points[0];
  if (!first) return;
  ctx.beginPath();
  if (stroke.points.every(([x, y]) => x === first[0] && y === first[1])) {
    ctx.arc(first[0], first[1], size / 2, 0, Math.PI * 2);
    ctx.fillStyle = inkColor;
    ctx.fill();
    return;
  }

  let curve: Point[];
  const key = finished ? `${amount}:${stroke.points.length}` : "";
  const cached = finished ? penCurveCache.get(stroke) : undefined;
  if (cached && cached.key === key) {
    curve = cached.curve;
  } else {
    curve = smoothCenterline(smoothTips(stroke.points, amount, finished), amount);
    if (finished) penCurveCache.set(stroke, { key, curve });
  }
  ctx.moveTo(curve[0][0], curve[0][1]);
  if (curve.length === 2) {
    ctx.lineTo(curve[1][0], curve[1][1]);
  } else {
    for (let i = 1; i < curve.length - 1; i++) {
      const [x, y] = curve[i];
      const [nx, ny] = curve[i + 1];
      ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    }
    const last = curve[curve.length - 1];
    ctx.lineTo(last[0], last[1]);
  }
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
}

export function drawStroke(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  amount: number,
  size: number,
  finished: boolean,
) {
  if (stroke.tool === "pen") {
    drawPen(ctx, stroke, amount, size, finished);
    return;
  }
  if (stroke.tool === "pencil") {
    // Fast-path finished pencil strokes directly from the per-stroke bitmap cache.
    if (finished) {
      const pxScale = ctx.getTransform().a || ctx.canvas.width / 400;
      const key = `${amount}:${size}:${pxScale.toFixed(4)}:${stroke.points.length}`;
      const cached = pencilStrokeCache.get(stroke);
      if (cached && cached.key === key) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(cached.canvas, cached.sx, cached.sy);
        ctx.restore();
        return;
      }
    }
    const tipCleaned = smoothTips(
      stroke.points,
      Math.min(100, amount * 0.9),
      finished,
    );
    const smoothed = smoothCenterline(tipCleaned, amount);
    drawPencil(ctx, stroke, smoothed, amount, size, finished);
    return;
  }
  let path: number[][];
  const brushKey = finished ? `${amount}:${size}:${stroke.points.length}` : "";
  const cachedBrush = finished ? brushOutlineCache.get(stroke) : undefined;
  if (cachedBrush && cachedBrush.key === brushKey) {
    path = cachedBrush.path;
  } else {
    const tipAmount = Math.min(100, amount * 1.1);
    const samples = smoothCenterline(
      smoothTips(stroke.points, tipAmount, finished),
      amount * 0.6,
    );
    path = getStroke(samples, strokeOptions(stroke, amount, size, finished));
    if (finished) brushOutlineCache.set(stroke, { key: brushKey, path });
  }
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
  ctx.fillStyle = inkColor;
  ctx.fill();
}
