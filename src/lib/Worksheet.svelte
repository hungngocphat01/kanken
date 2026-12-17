<script lang="ts">
  import { onMount } from "svelte";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import Undo2 from "@lucide/svelte/icons/undo-2";
  import Eraser from "@lucide/svelte/icons/eraser";
  import ZoomIn from "@lucide/svelte/icons/zoom-in";
  import ZoomOut from "@lucide/svelte/icons/zoom-out";
  import Hand from "@lucide/svelte/icons/hand";
  import Settings2 from "@lucide/svelte/icons/settings-2";
  import { getLocale } from "./i18n/context.svelte";
  import IconButton from "./IconButton.svelte";
  import InkSettings from "./InkSettings.svelte";
  import DrawGrid from "./DrawGrid.svelte";
  import type { Snippet } from "svelte";
  import type { InkTool, Stroke } from "./ink";

  let {
    nib = $bindable(),
    tool = $bindable(),
    character,
    close,
    smoothing = $bindable(),
    fingerEnabled,
    toggle,
  }: {
    nib: number;
    tool: InkTool;
    character: string;
    close: () => void;
    smoothing: number;
    fingerEnabled: boolean;
    toggle: () => void;
  } = $props();
  const locale = getLocale();
  let m = $derived(locale.messages);
  let f = $derived(locale.format);
  let heading: HTMLHeadingElement;
  const opacity = [0.42, 0.23, 0.13, 0.075, 0.045, 0.045, 0, 0, 0, 0];
  const minScale = 0.5;
  const maxScale = 10;
  const ink: Stroke[][] = opacity.map(() => []);
  let grid: DrawGrid;
  let cells = $derived(
    opacity.map((alpha, i) => ({
      label: m.sheetCell(i + 1),
      strokes: ink[i],
      guide: alpha ? character : undefined,
    })),
  );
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
    const visible = Math.min(cell, span / 2, available / 2);
    return Math.min(available - visible, Math.max(visible - span, position));
  }
  function zoom(
    next: number,
    cx = width / 2,
    cy = height / 2,
    panX = 0,
    panY = 0,
  ) {
    next = Math.max(minScale, Math.min(maxScale, next));
    const ratio = next / scale;
    x = clamp(cx + panX - (cx - x) * ratio, 5 * unit * next, width);
    y = clamp(cy + panY - (cy - y) * ratio, 2 * unit * next, height);
    scale = next;
  }
  type Point = { x: number; y: number };
  const contacts = new Map<number, Point>();
  let moving = false;
  let penDown = false;
  let settingsAt = $state<"top" | "bottom" | null>(null);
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
      grid.cancelFinger();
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
    // The result list becomes inert while the sheet fills the viewport.
    heading.focus({ preventScroll: true });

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
    function cancelNativeGesture(e: TouchEvent) {
      if (e.cancelable) e.preventDefault();
    }
    viewport.addEventListener("wheel", wheel, { passive: false });
    viewport.addEventListener("touchstart", cancelNativeGesture, {
      passive: false,
    });
    viewport.addEventListener("touchmove", cancelNativeGesture, {
      passive: false,
    });
    return () => {
      observer.disconnect();
      viewport.removeEventListener("wheel", wheel);
      viewport.removeEventListener("touchstart", cancelNativeGesture);
      viewport.removeEventListener("touchmove", cancelNativeGesture);
    };
  });
</script>

{#snippet tools(side: "top" | "bottom")}
  <div class="worksheet-tools" class:bottom={side === "bottom"}>
    <div
      class="tool-bar"
      role="group"
      aria-label={side === "top" ? m.sheetTop : m.sheetBottom}
    >
      <IconButton
        label={m.pens}
        aria-expanded={settingsAt === side}
        onclick={() => (settingsAt = settingsAt === side ? null : side)}
      >
        <Settings2 size={20} />
      </IconButton>
      <IconButton
        label={m.sheetUndo}
        disabled={!order.length}
        onclick={() => grid.undo()}
      >
        <Undo2 size={20} />
      </IconButton>
      <IconButton
        label={m.sheetClear}
        disabled={!order.length}
        onclick={() => grid.clear()}
      >
        <Eraser size={20} />
      </IconButton>
      <IconButton
        label={m.zoomOut}
        disabled={scale === minScale}
        onclick={() => zoom(scale / 1.4)}
      >
        <ZoomOut size={20} />
      </IconButton>
      <button type="button" class="button fit" aria-label={m.fit} onclick={fit}>
        {f.percent(scale)}
      </button>
      <IconButton
        label={m.zoomIn}
        disabled={scale === maxScale}
        onclick={() => zoom(scale * 1.4)}
      >
        <ZoomIn size={20} />
      </IconButton>
      <button
        type="button"
        class="button finger"
        aria-label={m.finger}
        aria-pressed={fingerEnabled}
        onclick={toggle}
      >
        <Hand size={19} aria-hidden="true" /><span class="finger-label">
          {m.finger}
        </span>
      </button>
    </div>
    {#if settingsAt === side}
      <section class="panel pen-settings" aria-label={m.pens}>
        <InkSettings bind:tool bind:smoothing bind:nib />
      </section>
    {/if}
  </div>
{/snippet}

<svelte:window
  onkeydown={(event) => {
    if (event.key === "Escape") close();
  }}
/>

<section class="paper" aria-label={m.sheet}>
  <header>
    <div class="worksheet-heading">
      <IconButton label={m.back} onclick={close}>
        <ArrowLeft size={22} />
      </IconButton>
      <h1 tabindex="-1" bind:this={heading}>{m.sheetTitle(character)}</h1>
    </div>
    {@render tools("top")}
  </header>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (Focus the sheet to pan with arrow keys.) -->
  <div
    class="viewport"
    tabindex="0"
    aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
    onkeydown={(event) => {
      const delta = {
        ArrowLeft: [40, 0],
        ArrowRight: [-40, 0],
        ArrowUp: [0, 40],
        ArrowDown: [0, -40],
      }[event.key];
      if (!delta) return;
      event.preventDefault();
      zoom(scale, 0, 0, delta[0], delta[1]);
    }}
    bind:this={viewport}
    role="group"
    aria-label={m.sheetPaper}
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
      {#snippet worksheetCell(i: number, pad: Snippet)}
        <div class="cell" style:--guide-opacity={opacity[i]}>
          {@render pad()}
        </div>
      {/snippet}
      <DrawGrid
        bind:this={grid}
        bind:order
        cell={worksheetCell}
        {cells}
        {tool}
        {nib}
        {smoothing}
        {fingerEnabled}
        paper
      />
    </div>
  </div>
  <footer>
    {@render tools("bottom")}
  </footer>
</section>

<style>
  .paper {
    position: fixed;
    inset: 0;
    z-index: 5;
    background: white;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    overscroll-behavior: contain;
  }
  header,
  footer {
    padding: 5px max(4px, env(safe-area-inset-left), env(safe-area-inset-right));
    background: var(--background);
  }
  header {
    padding-top: max(5px, env(safe-area-inset-top));
    border-bottom: 1px solid var(--line);
  }
  footer {
    padding-bottom: max(5px, env(safe-area-inset-bottom));
    border-top: 1px solid var(--line);
  }
  .worksheet-heading {
    width: min(100%, 42rem);
    margin-inline: auto;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .worksheet-heading h1 {
    font-size: 1.06rem;
    letter-spacing: 0;
  }
  .worksheet-tools {
    position: relative;
    display: grid;
    justify-items: center;
  }
  .worksheet-tools .tool-bar {
    display: flex;
    gap: 0;
    align-items: center;
    max-width: 100%;
  }
  .fit,
  .finger {
    min-width: 44px;
    padding-inline: 5px;
  }
  .finger-label {
    padding-inline-end: 5px;
  }
  .pen-settings {
    position: absolute;
    z-index: 2;
    top: calc(100% + 8px);
    width: min(240px, 100%);
    padding: 12px;
    display: grid;
    gap: 6px;
    box-shadow: var(--shadow);
  }
  .bottom .pen-settings {
    top: auto;
    bottom: calc(100% + 8px);
  }
  .viewport {
    overflow: hidden;
    touch-action: none;
    position: relative;
  }
  .grid {
    position: absolute;
    inset: 0 auto auto 0;
    display: grid;
    grid-template-columns: repeat(5, var(--pad));
    outline: 1px solid var(--line-strong);
  }
  .cell {
    width: var(--pad);
    height: var(--pad);
  }
  .cell :global(.square) {
    border: 1px solid var(--guide-line);
  }
  @media (max-width: 460px) {
    .finger-label {
      display: none;
    }
    .worksheet-tools .tool-bar {
      border: 0;
    }
    .fit {
      padding-inline: 1px;
    }
  }
</style>
