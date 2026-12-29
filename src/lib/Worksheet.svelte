<script lang="ts">
  import { onMount, tick } from "svelte";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import Undo2 from "@lucide/svelte/icons/undo-2";
  import Eraser from "@lucide/svelte/icons/eraser";
  import ZoomIn from "@lucide/svelte/icons/zoom-in";
  import ZoomOut from "@lucide/svelte/icons/zoom-out";
  import Hand from "@lucide/svelte/icons/hand";
  import Settings2 from "@lucide/svelte/icons/settings-2";
  import Shuffle from "@lucide/svelte/icons/shuffle";
  import Search from "@lucide/svelte/icons/search";
  import X from "@lucide/svelte/icons/x";
  import { getLocale } from "./i18n/context.svelte";
  import IconButton from "./IconButton.svelte";
  import InkSettings from "./InkSettings.svelte";
  import RangeField from "./RangeField.svelte";
  import Pad from "./Pad.svelte";
  import Glyph from "./Glyph.svelte";
  import { takeInkUndo, type InkHistory } from "./ink-history";
  import {
    buildNotebookGrid,
    drawPracticeItem,
    hasJapanese,
    searchPracticeItems,
    worksheetOptions,
    type WorksheetItem,
  } from "./worksheet";
  import type { Index } from "./study";
  import type { InkTool, Stroke } from "./ink";

  let {
    nib = $bindable(),
    tool = $bindable(),
    character,
    index,
    close,
    smoothing = $bindable(),
    fingerEnabled,
    toggle,
  }: {
    nib: number;
    tool: InkTool;
    character: string;
    index?: Index;
    close: () => void;
    smoothing: number;
    fingerEnabled: boolean;
    toggle: () => void;
  } = $props();
  const locale = getLocale();
  let m = $derived(locale.messages);
  let f = $derived(locale.format);
  let heading: HTMLHeadingElement;
  let searchInput = $state<HTMLInputElement>();

  let anchorText = $state("");
  let activeText = $state("");
  let options = $state<WorksheetItem[]>([]);
  let guideOpacity = $state(42);

  let lastPropChar = "";
  $effect(() => {
    const next = character.trim();
    if (next !== lastPropChar) {
      lastPropChar = next;
      anchorText = next;
      activeText = next;
      options = worksheetOptions(next, index);
    } else if (index && options.length <= 1 && anchorText) {
      options = worksheetOptions(anchorText, index);
    }
  });

  let activeItem = $derived(
    options.find((item) => item.text === (activeText || character)) ??
      worksheetOptions(activeText || character, index)[0] ?? {
        text: activeText || character,
      },
  );
  let grid = $derived(
    buildNotebookGrid(activeText || character, guideOpacity / 100),
  );

  let pickerOpen = $state(false);
  let query = $state("");
  let searchResults = $derived(searchPracticeItems(query, index));

  const minScale = 0.5;
  const maxScale = 10;
  let strokes: Stroke[] = [];
  let pad: Pad;
  let history = $state<InkHistory>({ lifts: [], groupNext: true });
  let viewport: HTMLDivElement;
  let width = $state(0),
    height = $state(0);
  let scale = $state(1),
    settledScale = $state(1),
    gesturing = $state(false),
    x = $state(0),
    y = $state(0);
  let settleTimer = 0;

  // Fit the entire open notebook sheet (touching inner grid + generous outer paper margin).
  let unit = $derived(
    Math.max(
      0.05,
      Math.min(
        (width - 24) / grid.viewWidth,
        (height - 24) / grid.viewHeight,
      ),
    ),
  );
  // Keep layout box at `settledScale` during active gestures (pure GPU scale
  // for 120fps pinch-zoom), then commit `settledScale = scale` on release so
  // Safari re-rasterizes SVG guides and hairlines at full native Retina sharpness.
  let layoutW = $derived(grid.viewWidth * unit * settledScale);
  let layoutH = $derived(grid.viewHeight * unit * settledScale);
  let liveRatio = $derived(scale / settledScale);
  let cellPx = $derived(grid.cellSize * unit * scale);

  function commitScale() {
    window.clearTimeout(settleTimer);
    settledScale = scale;
    gesturing = false;
  }
  function scheduleCommit() {
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(commitScale, 120);
  }

  function fit() {
    window.clearTimeout(settleTimer);
    scale = 1;
    settledScale = 1;
    gesturing = false;
    x = (width - grid.viewWidth * unit) / 2;
    y = (height - grid.viewHeight * unit) / 2;
  }
  function clamp(position: number, span: number, available: number) {
    const visible = Math.min(cellPx, span / 2, available / 2);
    return Math.min(available - visible, Math.max(visible - span, position));
  }
  function zoom(
    next: number,
    cx = width / 2,
    cy = height / 2,
    panX = 0,
    panY = 0,
    immediate = false,
  ) {
    next = Math.max(minScale, Math.min(maxScale, next));
    const ratio = next / scale;
    x = clamp(cx + panX - (cx - x) * ratio, grid.viewWidth * unit * next, width);
    y = clamp(
      cy + panY - (cy - y) * ratio,
      grid.viewHeight * unit * next,
      height,
    );
    scale = next;
    if (immediate) {
      commitScale();
    } else if (!moving) {
      gesturing = true;
      scheduleCommit();
    }
  }

  function undo() {
    for (const [, count] of takeInkUndo(history)) {
      pad?.undo(count);
    }
  }
  function clear() {
    pad?.clear();
    history.lifts = [];
  }
  function selectFromStrip(next: string) {
    const cleaned = next.trim();
    if (!cleaned || cleaned === activeText) return;
    clear();
    activeText = cleaned;
    tick().then(() => fit());
  }
  function selectTarget(next: string) {
    const cleaned = next.trim();
    if (!cleaned) return;
    if (cleaned !== activeText || cleaned !== anchorText) {
      clear();
      anchorText = cleaned;
      activeText = cleaned;
      options = worksheetOptions(cleaned, index);
      tick().then(() => fit());
    }
    pickerOpen = false;
    query = "";
  }
  function shuffleWords() {
    if (!index || !anchorText) return;
    const previousWords = options.slice(1).map((item) => item.text);
    options = worksheetOptions(anchorText, index, {
      shuffle: true,
      exclude: previousWords,
    });
  }
  function drawNew(kind: "char" | "word") {
    if (!index) return;
    const item = drawPracticeItem(
      index,
      kind === "char" ? anchorText : activeText,
      kind,
    );
    if (item) selectTarget(item.text);
  }
  function submitCustom(event: SubmitEvent) {
    event.preventDefault();
    if (searchResults.length) {
      selectTarget(searchResults[0].text);
    } else if (hasJapanese(query)) {
      selectTarget(query);
    }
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
      gesturing = true;
      window.clearTimeout(settleTimer);
      pad?.cancelFinger();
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
    if (!contacts.size) {
      moving = false;
      commitScale();
    }
  }
  onMount(() => {
    const savedOpacity = Number(localStorage.getItem("kanken.sheetOpacity"));
    if (Number.isFinite(savedOpacity) && savedOpacity >= 10 && savedOpacity <= 100) {
      guideOpacity = savedOpacity;
    }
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
      window.clearTimeout(settleTimer);
      observer.disconnect();
      viewport.removeEventListener("wheel", wheel);
      viewport.removeEventListener("touchstart", cancelNativeGesture);
      viewport.removeEventListener("touchmove", cancelNativeGesture);
    };
  });
</script>

{#snippet notebookGrid()}
  <div
    class="notebook-grid"
    style:inset={`${(grid.margin / grid.viewHeight) * 100}% ${(grid.margin / grid.viewWidth) * 100}%`}
    style:grid-template-columns={`repeat(${grid.cols}, minmax(0, 1fr))`}
    style:grid-template-rows={`repeat(${grid.rows}, minmax(0, 1fr))`}
  >
    {#each grid.cells as item (item.index)}
      <div
        class="notebook-cell"
        class:word-break={item.wordStart && item.col > 0}
        role="img"
        aria-label={m.sheetCell(item.index + 1)}
      >
        {#if item.character && item.opacity > 0}
          <span class="guide" style:--guide-opacity={item.opacity}>
            <Glyph
              character={item.character}
              size={item.isKana ? 248 : 308}
            />
          </span>
        {/if}
      </div>
    {/each}
  </div>
{/snippet}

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
        disabled={!history.lifts.length}
        onclick={undo}
      >
        <Undo2 size={20} />
      </IconButton>
      <IconButton
        label={m.sheetClear}
        disabled={!history.lifts.length}
        onclick={clear}
      >
        <Eraser size={20} />
      </IconButton>
      <IconButton
        label={m.zoomOut}
        disabled={scale === minScale}
        onclick={() => zoom(scale / 1.4, width / 2, height / 2, 0, 0, true)}
      >
        <ZoomOut size={20} />
      </IconButton>
      <button type="button" class="button fit" aria-label={m.fit} onclick={fit}>
        {f.percent(scale)}
      </button>
      <IconButton
        label={m.zoomIn}
        disabled={scale === maxScale}
        onclick={() => zoom(scale * 1.4, width / 2, height / 2, 0, 0, true)}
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
        <RangeField
          label={m.sheetGuideOpacity}
          name="guide-opacity"
          display={f.percent(guideOpacity / 100)}
          min={10}
          max={100}
          step={2}
          bind:value={guideOpacity}
          onchange={() =>
            localStorage.setItem("kanken.sheetOpacity", String(guideOpacity))}
        />
      </section>
    {/if}
  </div>
{/snippet}

<svelte:window
  onkeydown={(event) => {
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (event.key === "Escape") {
      if (pickerOpen) {
        pickerOpen = false;
        return;
      }
      close();
    } else if (
      tag !== "INPUT" &&
      tag !== "TEXTAREA" &&
      (event.metaKey || event.ctrlKey) &&
      !event.shiftKey &&
      event.key.toLowerCase() === "z" &&
      history.lifts.length
    ) {
      event.preventDefault();
      undo();
    }
  }}
/>

<section class="paper" aria-label={m.sheet}>
  <header>
    <div class="worksheet-heading">
      <IconButton label={m.back} onclick={close}>
        <ArrowLeft size={22} />
      </IconButton>
      <div class="title-block">
        <h1 tabindex="-1" bind:this={heading}>
          {m.sheetTitle(activeItem.text)}
        </h1>
        {#if activeItem.reading || activeItem.meaning}
          <p class="title-meta">
            {#if activeItem.reading}<span lang="ja">{activeItem.reading}</span>{/if}
            {#if activeItem.reading && activeItem.meaning}<span aria-hidden="true">·</span>{/if}
            {#if activeItem.meaning}<span>{activeItem.meaning}</span>{/if}
          </p>
        {/if}
      </div>
      <div class="heading-actions">
        {#if index}
          <IconButton
            label={m.sheetDrawNext}
            onclick={() => drawNew("char")}
          >
            <Shuffle size={19} />
          </IconButton>
        {/if}
        <IconButton
          label={m.sheetPicker}
          aria-expanded={pickerOpen}
          onclick={() => {
            pickerOpen = !pickerOpen;
            if (pickerOpen) tick().then(() => searchInput?.focus());
          }}
        >
          {#if pickerOpen}<X size={19} />{:else}<Search size={19} />{/if}
        </IconButton>
      </div>
    </div>

    {#if options.length > 1}
      <div class="word-strip" role="group" aria-label={m.sheetWords}>
        {#each options as option (option.text)}
          <button
            type="button"
            class="button word-tab"
            aria-pressed={option.text === activeItem.text}
            onclick={() => selectFromStrip(option.text)}
          >
            <span lang="ja">{option.text}</span>
          </button>
        {/each}
        {#if index}
          <IconButton
            class="word-shuffle"
            label={m.sheetShuffleWords}
            onclick={shuffleWords}
          >
            <Shuffle size={16} />
          </IconButton>
        {/if}
      </div>
    {/if}

    {#if pickerOpen}
      <section class="panel picker-panel" aria-label={m.sheetPicker}>
        <form class="picker-form" onsubmit={submitCustom}>
          <input
            bind:this={searchInput}
            type="search"
            name="practice-query"
            autocomplete="off"
            enterkeyhint="go"
            aria-label={m.sheetPicker}
            placeholder={m.sheetSearchPlaceholder}
            bind:value={query}
          />
        </form>
        {#if index}
          <div class="picker-draws">
            <button
              type="button"
              class="button secondary"
              onclick={() => drawNew("char")}
            >
              <Shuffle size={15} aria-hidden="true" />{m.sheetRandomChar}
            </button>
            <button
              type="button"
              class="button secondary"
              onclick={() => drawNew("word")}
            >
              <Shuffle size={15} aria-hidden="true" />{m.sheetRandomWord}
            </button>
          </div>
        {/if}
        {#if searchResults.length}
          <div class="picker-results">
            {#each searchResults as item (item.text)}
              <button
                type="button"
                class="button picker-row"
                onclick={() => selectTarget(item.text)}
              >
                <strong lang="ja">{item.text}</strong>
                <span class="picker-meta">
                  {[item.reading, item.meaning].filter(Boolean).join(" · ")}
                </span>
              </button>
            {/each}
          </div>
        {:else}
          <p class="fine-print">{m.sheetCustomHint}</p>
        {/if}
      </section>
    {/if}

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
      class="sheet"
      class:gesturing
      style:width={layoutW + "px"}
      style:height={layoutH + "px"}
      style:transform={liveRatio === 1
        ? `translate3d(${x}px, ${y}px, 0)`
        : `translate3d(${x}px, ${y}px, 0) scale(${liveRatio})`}
    >
      <Pad
        bind:this={pad}
        paper
        viewWidth={grid.viewWidth}
        viewHeight={grid.viewHeight}
        {strokes}
        {tool}
        {nib}
        {smoothing}
        {fingerEnabled}
        locked={false}
        label={m.sheetPaper}
        background={notebookGrid}
        changed={(at) => {
          history.lifts.push({ cell: 0, at });
          history.groupNext = true;
        }}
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
    background: #eceae1;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    overscroll-behavior: none;
  }
  header,
  footer {
    padding: 6px max(6px, env(safe-area-inset-left), env(safe-area-inset-right));
    background: var(--background);
  }
  header {
    padding-top: max(6px, env(safe-area-inset-top));
    border-bottom: 1px solid var(--line);
    display: grid;
    gap: 5px;
    position: relative;
  }
  footer {
    padding-bottom: max(6px, env(safe-area-inset-bottom));
    border-top: 1px solid var(--line);
  }
  .worksheet-heading {
    width: min(100%, 46rem);
    margin-inline: auto;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .title-block {
    min-width: 0;
    flex: 1;
    display: grid;
    gap: 1px;
  }
  .worksheet-heading h1 {
    font-size: 1.02rem;
    font-weight: 650;
    letter-spacing: -0.01em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .title-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 6px;
    font-size: 0.78rem;
    color: var(--muted);
    line-height: 1.25;
  }
  .heading-actions {
    display: flex;
    align-items: center;
    gap: 2px;
    flex: none;
  }
  .word-strip {
    width: min(100%, 46rem);
    margin-inline: auto;
    display: flex;
    align-items: center;
    gap: 4px;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    padding-bottom: 2px;
  }
  .word-tab {
    flex: none;
    min-height: 36px;
    padding: 4px 10px;
    border: 1px solid var(--line);
    border-radius: var(--radius-small);
    background: var(--surface);
    font-size: 0.9rem;
    font-weight: 540;
  }
  .word-tab[aria-pressed="true"] {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent);
  }
  .word-strip :global(.word-shuffle) {
    min-height: 36px;
    height: 36px;
    width: 36px;
    border: 1px solid var(--line);
    border-radius: var(--radius-small);
    background: var(--surface);
    color: var(--muted);
  }
  .picker-panel {
    width: min(calc(100% - 8px), 30rem);
    margin-inline: auto;
    padding: 12px;
    display: grid;
    gap: 10px;
    box-shadow: var(--shadow);
    user-select: text;
    -webkit-user-select: text;
  }
  .picker-form input {
    width: 100%;
    min-height: 44px;
    padding: 8px 12px;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius);
    background: var(--surface-elevated);
    color: var(--ink);
  }
  .picker-draws {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .picker-draws .button {
    min-height: 38px;
    padding: 6px 11px;
    font-size: 0.84rem;
  }
  .picker-results {
    display: grid;
    max-height: 220px;
    overflow-y: auto;
    overscroll-behavior: contain;
    border-top: 1px solid var(--line);
  }
  .picker-row {
    width: 100%;
    min-height: 44px;
    justify-content: flex-start;
    gap: 10px;
    padding: 6px 8px;
    border-radius: var(--radius-small);
    text-align: left;
  }
  .picker-row + .picker-row {
    border-top: 1px solid var(--line);
  }
  .picker-row strong {
    font-size: 1.08rem;
    font-weight: 600;
    flex: none;
  }
  .picker-meta {
    font-size: 0.82rem;
    font-weight: 450;
    color: var(--muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .worksheet-tools {
    position: relative;
    display: grid;
    justify-items: center;
  }
  .worksheet-tools .tool-bar {
    display: flex;
    gap: 1px;
    padding: 2px;
    align-items: center;
    max-width: 100%;
    border-radius: var(--radius);
  }
  .worksheet-tools .tool-bar :global(.button) {
    border-radius: var(--radius-small);
  }
  .fit,
  .finger {
    min-width: 44px;
    padding-inline: 6px;
    font-size: 0.84rem;
  }
  .finger-label {
    padding-inline-end: 4px;
  }
  .pen-settings {
    position: absolute;
    z-index: 2;
    top: calc(100% + 8px);
    width: min(248px, 100%);
    padding: 14px;
    display: grid;
    gap: 10px;
    box-shadow: var(--shadow);
    transform-origin: top center;
    animation: pop-in 160ms var(--ease-out);
  }
  .bottom .pen-settings {
    top: auto;
    bottom: calc(100% + 8px);
    transform-origin: bottom center;
  }
  .viewport {
    overflow: hidden;
    touch-action: none;
    position: relative;
  }
  /* Open notebook paper sheet: generous outer writable white paper margin
     around a touching grid of inner character squares. */
  .sheet {
    position: absolute;
    inset: 0 auto auto 0;
    transform-origin: 0 0;
    background: #ffffff;
    outline: 1px solid var(--line-strong);
    box-shadow: var(--shadow);
  }
  .sheet.gesturing {
    will-change: transform;
  }
  .notebook-grid {
    position: absolute;
    display: grid;
    border-top: 1px solid rgb(37 75 58 / 0.24);
    border-left: 1px solid rgb(37 75 58 / 0.24);
    pointer-events: none;
  }
  .notebook-cell {
    position: relative;
    border-right: 1px solid rgb(37 75 58 / 0.24);
    border-bottom: 1px solid rgb(37 75 58 / 0.24);
  }
  .notebook-cell.word-break {
    box-shadow: inset 1px 0 0 rgb(37 75 58 / 0.2);
  }
  .notebook-cell::before,
  .notebook-cell::after {
    content: "";
    position: absolute;
    pointer-events: none;
  }
  .notebook-cell::before {
    top: 50%;
    inset-inline: 0;
    border-top: 1px dashed var(--guide-line);
  }
  .notebook-cell::after {
    left: 50%;
    inset-block: 0;
    border-left: 1px dashed var(--guide-line);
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
  @media (max-width: 460px) {
    .finger-label {
      display: none;
    }
    .worksheet-tools .tool-bar {
      border: 0;
      padding: 0;
      gap: 0;
      background: transparent;
      box-shadow: none;
    }
    .fit {
      padding-inline: 1px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .pen-settings {
      animation-name: fade-only;
      animation-duration: 120ms;
    }
  }
</style>
