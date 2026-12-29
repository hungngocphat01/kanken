<script lang="ts">
  import type { Snippet } from "svelte";
  import Glyph from "./Glyph.svelte";
  import { onMount } from "svelte";
  import { appendInkSample, drawStroke, type InkTool, type Stroke } from "./ink";
  let {
    nib,
    tool,
    smoothing,
    guide,
    paper = false,
    viewWidth = 400,
    viewHeight = 400,
    strokes,
    locked,
    fingerEnabled,
    changed,
    label,
    description,
    background,
  }: {
    nib: number;
    tool: InkTool;
    smoothing: number;
    guide?: string;
    paper?: boolean;
    viewWidth?: number;
    viewHeight?: number;
    strokes: Stroke[];
    locked: boolean;
    fingerEnabled: boolean;
    changed: (liftedAt: number) => void;
    label: string;
    description?: string;
    background?: Snippet;
  } = $props();
  const descriptionId = $props.id();
  let surface: HTMLDivElement, base: HTMLCanvasElement, live: HTMLCanvasElement;
  let active: Stroke | undefined,
    pointer = -1,
    stylus: number | undefined,
    frame = 0,
    box: DOMRect,
    lastViewW = 0,
    lastViewH = 0,
    liveBounds: [number, number, number, number] | null = null;
  function erase(canvas: HTMLCanvasElement) {
    if (canvas === live && liveBounds) {
      const [x0, y0, x1, y1] = liveBounds;
      canvas.getContext("2d")!.clearRect(x0, y0, x1 - x0, y1 - y0);
      liveBounds = null;
      return;
    }
    canvas.getContext("2d")!.clearRect(0, 0, viewWidth, viewHeight);
    if (canvas === live) liveBounds = null;
  }
  function trackLiveBounds(stroke: Stroke, size = nib) {
    if (!stroke.points.length) return;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const [x, y] of stroke.points) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    const pad = size * 2 + 16;
    const x0 = Math.max(0, Math.floor(minX - pad));
    const y0 = Math.max(0, Math.floor(minY - pad));
    const x1 = Math.min(viewWidth, Math.ceil(maxX + pad));
    const y1 = Math.min(viewHeight, Math.ceil(maxY + pad));
    if (liveBounds) {
      liveBounds = [
        Math.min(liveBounds[0], x0),
        Math.min(liveBounds[1], y0),
        Math.max(liveBounds[2], x1),
        Math.max(liveBounds[3], y1),
      ];
    } else {
      liveBounds = [x0, y0, x1, y1];
    }
  }
  function draw(
    canvas: HTMLCanvasElement,
    stroke: Stroke,
    amount = smoothing,
    size = nib,
  ) {
    if (canvas === live) trackLiveBounds(stroke, size);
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
    let w: number;
    let h: number;
    if (paper) {
      // Crisp fixed buffer (~5.5MP cap) balances Retina sharpness with fast
      // 120fps live canvas compositing on iPad Safari.
      const scale = Math.min(
        1.35,
        Math.sqrt(5_500_000 / Math.max(1, viewWidth * viewHeight)),
      );
      w = Math.max(1, Math.round(viewWidth * scale));
      h = Math.max(1, Math.round(viewHeight * scale));
    } else {
      const size = Math.max(
        1,
        Math.round(surface.getBoundingClientRect().width * devicePixelRatio),
      );
      w = size;
      h = size;
    }
    if (
      base.width === w &&
      base.height === h &&
      lastViewW === viewWidth &&
      lastViewH === viewHeight
    )
      return;
    lastViewW = viewWidth;
    lastViewH = viewHeight;
    if (active) box = surface.getBoundingClientRect();
    for (const canvas of [base, live]) {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      canvas
        .getContext("2d")!
        .setTransform(w / viewWidth, 0, 0, h / viewHeight, 0, 0);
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
  $effect(() => {
    void viewWidth;
    void viewHeight;
    if (base) resize();
  });
  function sample(e: PointerEvent | Touch, time: number, released = false) {
    const pressure = "pressure" in e ? e.pressure : e.force;
    appendInkSample(
      active!,
      [
        ((e.clientX - box.left) * viewWidth) / box.width,
        ((e.clientY - box.top) * viewHeight) / box.height,
        pressure,
        time,
      ],
      released,
    );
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
  function finish(liftedAt: number) {
    if (!active) return;
    strokes.push(active);
    draw(base, active);
    cancel();
    changed(liftedAt);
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
    sample(e, e.timeStamp, true);
    finish(e.timeStamp);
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
      sample(t, e.timeStamp, e.type === "touchend");
      if (e.type === "touchend") finish(e.timeStamp);
      else if (e.type === "touchstart") draw(live, active!);
      else paint();
      return;
    }
  }
  export function cancelFinger() {
    if (active && !active.pen) cancel();
  }
  export function undo(count: number) {
    cancel();
    strokes.splice(-count);
    replay();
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
  style:aspect-ratio={paper ? `${viewWidth} / ${viewHeight}` : undefined}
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
  {#if background}
    {@render background()}
  {:else}
    <span class="inner-box" aria-hidden="true"></span>
    {#if guide}<span class="guide"><Glyph character={guide} /></span>{/if}
  {/if}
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
    width: 100%;
    height: 100%;
    background: #ffffff;
    border: none;
    border-radius: 0;
    box-shadow: none;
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
