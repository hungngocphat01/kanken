<script lang="ts">
  import Glyph from "./Glyph.svelte";
  import { onMount } from "svelte";
  import { drawStroke, type InkTool, type Stroke } from "./ink";
  let {
    nib,
    tool,
    smoothing,
    guide,
    paper = false,
    strokes,
    locked,
    fingerEnabled,
    changed,
    label,
    description,
  }: {
    nib: number;
    tool: InkTool;
    smoothing: number;
    guide?: string;
    paper?: boolean;
    strokes: Stroke[];
    locked: boolean;
    fingerEnabled: boolean;
    changed: () => void;
    label: string;
    description?: string;
  } = $props();
  const descriptionId = $props.id();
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
    drawStroke(canvas.getContext("2d")!, stroke, amount, size, canvas === base);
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
      surface.addEventListener(name, touchInput, { passive: false });
    resize();
    return () => {
      for (const name of events) surface.removeEventListener(name, touchInput);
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
    active = { points: [], pen, tool };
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

  function touchInput(e: TouchEvent) {
    if (locked) return;
    // Cancel Safari's selection gesture before it takes over the study pad.
    if (
      !paper &&
      e.cancelable &&
      (e.type === "touchstart" || e.type === "touchmove")
    )
      e.preventDefault();
    // Safari can identify a Pencil independently of PointerEvent.pointerType.
    // Once identified, use one touch stream through lift, ignoring duplicate pointers.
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
  aria-describedby={description ? descriptionId : undefined}
  onpointerdown={start}
  onpointermove={move}
  onpointerup={end}
  onpointercancel={abort}
  onlostpointercapture={abort}
>
  {#if description}<span id={descriptionId} hidden>{description}</span>{/if}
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
