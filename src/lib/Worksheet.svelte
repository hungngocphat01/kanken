<script lang="ts">
  import { onMount } from "svelte";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import Undo2 from "@lucide/svelte/icons/undo-2";
  import Eraser from "@lucide/svelte/icons/eraser";
  import ZoomIn from "@lucide/svelte/icons/zoom-in";
  import ZoomOut from "@lucide/svelte/icons/zoom-out";
  import Scan from "@lucide/svelte/icons/scan";
  import Hand from "@lucide/svelte/icons/hand";
  import Nib from "./Nib.svelte";
  import Pad from "./Pad.svelte";
  import type { Stroke } from "./ink";

  let {
    nib = $bindable(),
    character,
    close,
    smoothing,
    fingerEnabled,
    toggle,
  }: {
    nib: number;
    character: string;
    close: () => void;
    smoothing: number;
    fingerEnabled: boolean;
    toggle: () => void;
  } = $props();
  const opacity = [0.42, 0.32, 0.23, 0.15, 0.08, 0.32, 0, 0, 0, 0];
  const ink: Stroke[][] = opacity.map(() => []);
  let pads: Pad[] = [];
  let order = $state<number[]>([]);
  let viewport: HTMLDivElement;
  let width = $state(0),
    height = $state(0);
  let scale = $state(1),
    x = $state(0),
    y = $state(0);
  let unit = $derived(
    Math.max(1, Math.min((width - 24) / 5, (height - 24) / 2)),
  );
  let cell = $derived(unit * scale);
  function fit() {
    scale = 1;
    x = (width - 5 * unit) / 2;
    y = (height - 2 * unit) / 2;
  }
  function clamp(position: number, span: number, available: number) {
    return span <= available
      ? (available - span) / 2
      : Math.min(0, Math.max(available - span, position));
  }
  function zoom(
    next: number,
    cx = width / 2,
    cy = height / 2,
    panX = 0,
    panY = 0,
  ) {
    next = Math.max(1, Math.min(10, next));
    const ratio = next / scale;
    x = clamp(cx + panX - (cx - x) * ratio, 5 * unit * next, width);
    y = clamp(cy + panY - (cy - y) * ratio, 2 * unit * next, height);
    scale = next;
  }
  type Point = { x: number; y: number };
  const contacts = new Map<number, Point>();
  let moving = false;
  let penDown = false;
  let nibOpen = $state(false);
  function position(e: PointerEvent | WheelEvent) {
    const rect = viewport.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function gesture() {
    const [a, b = a] = contacts.values();
    return {
      cx: (a.x + b.x) / 2,
      cy: (a.y + b.y) / 2,
      distance: Math.hypot(a.x - b.x, a.y - b.y),
    };
  }
  function down(e: PointerEvent) {
    if (e.pointerType === "pen") {
      penDown = true;
      return;
    }
    if (e.pointerType !== "touch") return;
    contacts.set(e.pointerId, position(e));
    if (contacts.size > 1 || !fingerEnabled) {
      moving = true;
      for (const pad of pads) pad.cancelFinger();
      for (const id of contacts.keys()) viewport.setPointerCapture(id);
      e.stopPropagation();
    }
  }
  function move(e: PointerEvent) {
    if (!contacts.has(e.pointerId)) return;
    const before = gesture();
    contacts.set(e.pointerId, position(e));
    if (!moving || penDown) return;
    const after = gesture();
    const ratio = before.distance > 0 ? after.distance / before.distance : 1;
    zoom(
      scale * ratio,
      before.cx,
      before.cy,
      after.cx - before.cx,
      after.cy - before.cy,
    );
  }
  function up(e: PointerEvent) {
    if (e.pointerType === "pen") penDown = false;
    contacts.delete(e.pointerId);
    if (!contacts.size) moving = false;
  }
  onMount(() => {
    const observer = new ResizeObserver(() => {
      width = viewport.clientWidth;
      height = viewport.clientHeight;
      fit();
    });
    observer.observe(viewport);
    function wheel(e: WheelEvent) {
      e.preventDefault();
      const point = position(e);
      if (e.ctrlKey || e.metaKey)
        zoom(scale * Math.exp(-e.deltaY * 0.01), point.x, point.y);
      else zoom(scale, 0, 0, -e.deltaX, -e.deltaY);
    }
    viewport.addEventListener("wheel", wheel, { passive: false });
    return () => {
      observer.disconnect();
      viewport.removeEventListener("wheel", wheel);
    };
  });
  function undo() {
    const i = order.pop();
    if (i !== undefined) pads[i].undo();
  }
  function clear() {
    pads.forEach((p) => p.clear());
    order = [];
  }
</script>

<section class="paper" aria-label="Luyện chữ">
  <header>
    <button aria-label="Quay lại" onclick={close}>
      <ArrowLeft size={22} />
    </button>
    <h1>Luyện chữ <span lang="ja">{character}</span></h1>
    <button
      aria-label="Cỡ ngòi bút"
      aria-expanded={nibOpen}
      onclick={() => (nibOpen = !nibOpen)}
    >
      <span class="tip" style:width={nib + "px"}></span>
    </button>
    <button aria-label="Hoàn tác nét" disabled={!order.length} onclick={undo}>
      <Undo2 size={20} />
    </button>
    <button aria-label="Xóa trang" disabled={!order.length} onclick={clear}>
      <Eraser size={20} />
    </button>
  </header>
  {#if nibOpen}<div class="nib"><Nib bind:nib /></div>{/if}
  <div
    class="viewport"
    bind:this={viewport}
    role="group"
    aria-label="Giấy luyện viết"
    onpointerdowncapture={down}
    onpointermovecapture={move}
    onpointerupcapture={up}
    onpointercancelcapture={up}
  >
    <div
      class="grid"
      style:--pad={cell + "px"}
      style:transform={"translate(" + x + "px," + y + "px)"}
    >
      {#each opacity as alpha, i}
        <div class="cell" style:--guide-opacity={alpha}>
          <Pad
            paper
            {nib}
            bind:this={pads[i]}
            strokes={ink[i]}
            {smoothing}
            guide={alpha ? character : undefined}
            locked={false}
            {fingerEnabled}
            label={"Ô luyện " + (i + 1)}
            changed={() => order.push(i)}
          />
        </div>
      {/each}
    </div>
  </div>
  <footer>
    <button
      aria-label="Thu nhỏ"
      disabled={scale === 1}
      onclick={() => zoom(scale / 1.4)}
    >
      <ZoomOut size={20} />
    </button>
    <button aria-label="Vừa trang" onclick={fit}>
      <Scan size={17} />{Math.round(scale * 100)}%
    </button>
    <button
      aria-label="Phóng to"
      disabled={scale === 10}
      onclick={() => zoom(scale * 1.4)}
    >
      <ZoomIn size={20} />
    </button>
    <button aria-pressed={fingerEnabled} onclick={toggle}>
      <Hand size={17} />Dùng ngón tay
    </button>
  </footer>
</section>

<style>
  .tip {
    border-radius: 50%;
    background: currentColor;
    aspect-ratio: 1;
  }
  .nib {
    position: absolute;
    z-index: 2;
    top: calc(60px + env(safe-area-inset-top));
    right: 12px;
    background: #fcfaf5;
    padding: 3px 16px 8px;
    border: 1px solid var(--line);
    border-radius: 12px;
    width: 220px;
  }
  .paper {
    position: fixed;
    inset: 0;
    background: white;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  header,
  footer {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 8px max(10px, env(safe-area-inset-left));
    background: #fcfaf5;
  }
  header {
    padding-top: max(8px, env(safe-area-inset-top));
    border-bottom: 1px solid var(--line);
  }
  footer {
    justify-content: center;
    padding-bottom: max(8px, env(safe-area-inset-bottom));
    border-top: 1px solid var(--line);
  }
  h1 {
    font-size: 17px;
    margin: 0 auto 0 6px;
    display: flex;
    align-items: center;
    gap: 10px;
    letter-spacing: 0;
  }
  h1 span {
    font-size: 30px;
  }
  button {
    min-width: 44px;
    font-size: 14px;
    font-variant-numeric: tabular-nums;
    border-radius: 10px;
  }
  footer button:last-child {
    padding: 0 10px;
    margin-left: 14px;
  }
  button[aria-pressed="true"] {
    background: #fae7df;
    color: var(--red);
  }
  .viewport {
    overflow: hidden;
    touch-action: none;
    position: relative;
  }
  .grid {
    position: absolute;
    top: 0;
    left: 0;
    display: grid;
    grid-template-columns: repeat(5, var(--pad));
    outline: 1px solid #bbb;
  }
  .cell {
    width: var(--pad);
    height: var(--pad);
    position: relative;
  }
  .cell:after {
    content: "";
    position: absolute;
    inset: 0;
    border: 1px solid #ced2d4;
    pointer-events: none;
  }
  @media (max-width: 380px) {
    footer {
      gap: 0;
      padding-inline: 2px;
    }
    footer button:last-child {
      margin-left: 2px;
      padding: 0 4px;
      font-size: 13px;
    }
  }
</style>
