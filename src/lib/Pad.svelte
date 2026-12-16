<script lang="ts">
  import { onMount } from "svelte";
  import { getStroke } from "perfect-freehand";
  let {
    locked,
    penOnly,
    changed,
    label,
  }: { locked: boolean; penOnly: boolean; changed: () => void; label: string } =
    $props();
  let surface: HTMLDivElement, base: HTMLCanvasElement, live: HTMLCanvasElement;
  type Point = [number, number, number, number];
  type Stroke = { points: Point[]; pen: boolean };
  const strokes: Stroke[] = [];
  let active: Stroke | undefined,
    pointer = -1,
    frame = 0,
    box: DOMRect;
  function erase(canvas: HTMLCanvasElement) {
    canvas.getContext("2d")!.clearRect(0, 0, 400, 400);
  }
  function draw(canvas: HTMLCanvasElement, stroke: Stroke, last = true) {
    const ctx = canvas.getContext("2d")!;
    const path = getStroke(stroke.points, {
      size: 10,
      thinning: 0.36,
      smoothing: 0.45,
      streamline: 0.24,
      simulatePressure: !stroke.pen,
      last,
    });
    ctx.fillStyle = "#172d39";
    ctx.beginPath();
    for (const [x, y] of path) ctx.lineTo(x, y);
    ctx.fill();
  }
  function replay() {
    erase(base);
    for (const s of strokes) draw(base, s);
  }
  function cancel() {
    cancelAnimationFrame(frame);
    frame = 0;
    active = undefined;
    pointer = -1;
    erase(live);
  }
  function resize() {
    cancel();
    const size = Math.max(
      1,
      Math.round(surface.getBoundingClientRect().width * devicePixelRatio),
    );
    for (const canvas of [base, live]) {
      canvas.width = canvas.height = size;
      canvas.getContext("2d")!.scale(size / 400, size / 400);
    }
    replay();
  }
  onMount(() => {
    const observer = new ResizeObserver(resize);
    observer.observe(surface);
    resize();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  });
  $effect(() => {
    if (locked) cancel();
  });
  function sample(e: PointerEvent) {
    const s = active!;
    s.points.push([
      ((e.clientX - box.left) * 400) / box.width,
      ((e.clientY - box.top) * 400) / box.height,
      e.pressure || 0.5,
      e.timeStamp,
    ]);
  }
  function start(e: PointerEvent) {
    if (
      locked ||
      active ||
      e.button !== 0 ||
      (penOnly && e.pointerType !== "pen")
    )
      return;
    box = surface.getBoundingClientRect();
    pointer = e.pointerId;
    surface.setPointerCapture(pointer);
    active = { points: [], pen: e.pointerType === "pen" };
    sample(e);
    draw(live, active, false);
  }
  function move(e: PointerEvent) {
    if (pointer !== e.pointerId || !active) return;
    const samples = e.getCoalescedEvents?.();
    if (samples?.length) samples.forEach(sample);
    else sample(e);
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        erase(live);
        if (active) draw(live, active, false);
      });
  }
  function end(e: PointerEvent) {
    if (pointer !== e.pointerId || !active) return;
    sample(e);
    strokes.push(active);
    draw(base, active);
    cancel();
    changed();
  }
  function abort(e: PointerEvent) {
    if (pointer === e.pointerId) cancel();
  }
  export function undo() {
    cancel();
    strokes.pop();
    replay();
    return strokes.length;
  }
  export function clear() {
    cancel();
    strokes.length = 0;
    replay();
  }
</script>

<div
  class="square"
  class:locked
  bind:this={surface}
  role="img"
  aria-label={label}
  onpointerdown={start}
  onpointermove={move}
  onpointerup={end}
  onpointercancel={abort}
  onlostpointercapture={abort}
>
  <canvas bind:this={base}></canvas><canvas bind:this={live}></canvas>
</div>

<style>
  .square {
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    cursor: crosshair;
  }
  .locked {
    touch-action: auto;
    cursor: auto;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
</style>
