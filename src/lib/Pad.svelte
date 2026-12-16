<script lang="ts">
  import Glyph from "./Glyph.svelte";
  import { onMount } from "svelte";
  import { smoothTips, type Stroke } from "./ink";
  import { getStroke } from "perfect-freehand";
  let {
    nib,
    smoothing,
    guide,
    paper = false,
    strokes,
    locked,
    fingerEnabled,
    changed,
    label,
  }: {
    nib: number;
    smoothing: number;
    guide?: string;
    paper?: boolean;
    strokes: Stroke[];
    locked: boolean;
    fingerEnabled: boolean;
    changed: () => void;
    label: string;
  } = $props();
  let surface: HTMLDivElement, base: HTMLCanvasElement, live: HTMLCanvasElement;
  let active: Stroke | undefined,
    pointer = -1,
    stylus: number | undefined,
    frame = 0,
    box: DOMRect;
  function erase(canvas: HTMLCanvasElement) {
    canvas.getContext("2d")!.clearRect(0, 0, 400, 400);
  }
  function draw(
    canvas: HTMLCanvasElement,
    stroke: Stroke,
    amount = smoothing,
    size = nib,
  ) {
    const ctx = canvas.getContext("2d")!;
    const samples = smoothTips(stroke.points, amount, canvas === base);
    const path = getStroke(samples, {
      size,
      thinning: 0.36,
      smoothing: amount / 100,
      streamline: 0.1,
      simulatePressure: !stroke.pen,
      // Let the live tip reach the latest sample even when smoothing.
      last: true,
    });
    ctx.fillStyle = "#172d39";
    ctx.beginPath();
    if (!path.length) return;
    const [firstX, firstY] = path[0];
    const [lastX, lastY] = path[path.length - 1];
    ctx.moveTo((firstX + lastX) / 2, (firstY + lastY) / 2);
    for (let i = 0; i < path.length; i++) {
      const [x, y] = path[i];
      const [nx, ny] = path[(i + 1) % path.length];
      ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    }
    ctx.fill();
  }
  function replay(amount = smoothing, size = nib) {
    erase(base);
    for (const s of strokes) draw(base, s, amount, size);
  }
  function cancel() {
    cancelAnimationFrame(frame);
    frame = 0;
    active = undefined;
    pointer = -1;
    stylus = undefined;
    erase(live);
  }
  function resize() {
    const size = Math.max(
      1,
      paper
        ? 640
        : Math.round(surface.getBoundingClientRect().width * devicePixelRatio),
    );
    if (base.width === size && base.height === size) return;
    if (active) box = surface.getBoundingClientRect();
    for (const canvas of [base, live]) {
      canvas.width = canvas.height = size;
      canvas.getContext("2d")!.scale(size / 400, size / 400);
    }
    replay();
    if (active) draw(live, active);
  }
  onMount(() => {
    live.getContext("2d", { desynchronized: true });
    const observer = new ResizeObserver(resize);
    observer.observe(surface);
    const events = [
      "touchstart",
      "touchmove",
      "touchend",
      "touchcancel",
    ] as const;
    for (const name of events)
      surface.addEventListener(name, pencil, { passive: false });
    resize();
    return () => {
      for (const name of events) surface.removeEventListener(name, pencil);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  });
  $effect(() => {
    if (locked) cancel();
  });
  $effect(() => {
    // Re-render from the original samples so adjusting the slider is reversible.
    if (base) replay(smoothing, nib);
  });
  function sample(e: PointerEvent | Touch, time: number) {
    const pressure = "pressure" in e ? e.pressure : e.force;
    active!.points.push([
      ((e.clientX - box.left) * 400) / box.width,
      ((e.clientY - box.top) * 400) / box.height,
      pressure || 0.5,
      time,
    ]);
  }
  function begin(pen: boolean) {
    if (active) {
      // A resting hand or an unfinished contact must not block a new tip-down.
      if (pointer !== -1 && surface.hasPointerCapture(pointer))
        surface.releasePointerCapture(pointer);
      cancel();
    }
    box = surface.getBoundingClientRect();
    active = { points: [], pen };
  }
  function paint() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        erase(live);
        if (active) draw(live, active);
      });
  }
  function finish() {
    if (!active) return;
    strokes.push(active);
    draw(base, active);
    cancel();
    changed();
  }
  function start(e: PointerEvent) {
    const pen = e.pointerType === "pen";
    if (
      locked ||
      stylus !== undefined ||
      (!pen && (!fingerEnabled || active || e.button !== 0))
    )
      return;
    if (pen && e.button !== 0 && !(e.buttons & 1)) return;
    e.preventDefault();
    begin(pen);
    pointer = e.pointerId;
    surface.setPointerCapture(pointer);
    sample(e, e.timeStamp);
    draw(live, active!);
  }
  function move(e: PointerEvent) {
    // Recover a missed down from the earliest buffered contact, never hover.
    if (
      pointer !== e.pointerId &&
      e.pointerType === "pen" &&
      e.buttons & 1 &&
      !locked &&
      stylus === undefined
    ) {
      begin(true);
      pointer = e.pointerId;
      surface.setPointerCapture(pointer);
    }
    if (pointer !== e.pointerId || !active) return;
    const samples = e.getCoalescedEvents?.();
    if (samples?.length) {
      for (const point of samples) sample(point, point.timeStamp);
    } else sample(e, e.timeStamp);
    paint();
  }
  function end(e: PointerEvent) {
    if (pointer !== e.pointerId || !active) return;
    sample(e, e.timeStamp);
    finish();
  }
  function abort(e: PointerEvent) {
    if (pointer === e.pointerId) cancel();
  }

  // Safari can identify a Pencil independently of PointerEvent.pointerType.
  // Once identified, use one touch stream through lift, ignoring duplicate pointers.
  function pencil(e: TouchEvent) {
    if (locked) return;
    for (const t of e.changedTouches) {
      if (e.type === "touchstart") {
        if ((t as Touch & { touchType?: string }).touchType !== "stylus")
          continue;
        begin(true);
        stylus = t.identifier;
      }
      if (t.identifier !== stylus) continue;
      if (e.cancelable) e.preventDefault();
      if (e.type === "touchcancel") {
        cancel();
        return;
      }
      sample(t, e.timeStamp);
      if (e.type === "touchend") finish();
      else if (e.type === "touchstart") draw(live, active!);
      else paint();
      return;
    }
  }
  export function cancelFinger() {
    if (active && !active.pen) cancel();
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
  class:paper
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
  {#if guide}<span class="guide"><Glyph character={guide} /></span>{/if}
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
  .guide {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;

    line-height: 1;
    opacity: var(--guide-opacity, 0.2);
    pointer-events: none;
  }
  .paper {
    background: white;
    border: none;
    border-radius: 0;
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
