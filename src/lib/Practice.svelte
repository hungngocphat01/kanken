<script lang="ts">
  import { getLocale } from "./i18n/context.svelte";
  import IconButton from "./IconButton.svelte";
  import RangeField from "./RangeField.svelte";
  import Dialog from "./Dialog.svelte";
  import Glyph from "./Glyph.svelte";
  import InkSettings from "./InkSettings.svelte";
  import type { InkTool } from "./ink";
  import Settings2 from "@lucide/svelte/icons/settings-2";
  import Columns2 from "@lucide/svelte/icons/columns-2";
  import Layers2 from "@lucide/svelte/icons/layers-2";
  import SkipForward from "@lucide/svelte/icons/skip-forward";
  import BadgeCheck from "@lucide/svelte/icons/badge-check";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import Undo2 from "@lucide/svelte/icons/undo-2";
  import Eraser from "@lucide/svelte/icons/eraser";
  import Eye from "@lucide/svelte/icons/eye";
  import Circle from "@lucide/svelte/icons/circle";
  import type { Attempt } from "./attempt.svelte";

  import X from "@lucide/svelte/icons/x";

  import DrawGrid from "./DrawGrid.svelte";
  import type { Snippet } from "svelte";
  import type { Task, Index, Answer } from "./study";
  let {
    showLabels,
    tool = $bindable(),
    nib = $bindable(),
    smoothing = $bindable(),
    padSize = $bindable(),
    overlay,
    setOverlay,
    practicing,
    practice,
    task,
    current,
    previous,
    canBack,
    attempt,
    index,
    save,
    fingerEnabled,
    toggle,
  }: {
    showLabels: boolean;
    tool: InkTool;
    nib: number;
    smoothing: number;
    padSize: number;
    overlay: boolean;
    setOverlay: (enabled: boolean) => void;
    practicing: boolean;
    practice: () => void;
    task: Task;
    current: number;
    previous: () => void;
    canBack: boolean;
    attempt: Attempt;
    index: Index;
    save: (answer: Answer) => void;
    fingerEnabled: boolean;
    toggle: () => void;
  } = $props();
  const locale = getLocale();
  let m = $derived(locale.messages);
  let f = $derived(locale.format);
  let settingsOpen = $state(false);
  let chars = $derived(task.ids.map((id) => index.chars.get(id)!));
  let word = $derived(index.words.get(task.word));
  let reveal = $derived(attempt.revealed);
  let confirmKnown = $state<HTMLDialogElement>();
  let canChoose = $derived(!practicing && (reveal || chars.length === 1));
  let writable = $derived(!reveal || practicing || overlay);
  let hasInk = $derived(
    reveal
      ? attempt.history.lifts.some((lift) => lift.cell === current)
      : attempt.history.lifts.length > 0,
  );
  let grid: DrawGrid;
  let cells = $derived(
    chars.map((char, i) => ({
      label: m.pad(i + 1),
      description:
        reveal && overlay && current === i ? m.answer(char.id) : undefined,
      strokes: attempt.ink[i],
      guide: reveal && overlay && current === i ? char.id : undefined,
      locked: !writable || (reveal && current !== i),
    })),
  );

  function undo() {
    grid.undo(reveal ? current : undefined);
  }

  function clear() {
    grid.clear(reveal ? current : undefined);
  }
</script>

<svelte:window
  onkeydown={(event) => {
    if (
      (event.metaKey || event.ctrlKey) &&
      !event.shiftKey &&
      event.key.toLowerCase() === "z" &&
      writable &&
      hasInk &&
      !confirmKnown?.open
    ) {
      event.preventDefault();
      undo();
    }
  }}
/>

<section
  class="practice"
  style:--scale={padSize / 100}
  class:multi={chars.length > 1}
  class:reveal
  class:side={reveal && !overlay}
>
  <div class="prompt">
    <h1 tabindex="-1">
      {chars
        .map((c) => c.hv?.replaceAll(" ", "/") || "—")
        .join(" · ")
        .toUpperCase()}
    </h1>
    <div class="prompt-line">
      <p>{word?.meaning ?? chars[0].meaning}</p>
      {#if reveal && word}
        <p class="word-answer">
          <strong lang="ja">{task.word}（{word.reading}）</strong>
          <span class="word-step">{f.fraction(current + 1, chars.length)}</span>
        </p>
      {:else}
        <strong lang="ja">{word?.reading ?? chars[0].reading}</strong>
      {/if}
    </div>
    {#if word && !reveal}<p class="hint">{m.wordHint}</p>{/if}
  </div>
  {#if reveal}
    <div class="segmented" role="group" aria-label={m.viewMode}>
      <button
        type="button"
        class="button"
        aria-pressed={!overlay}
        onclick={() => setOverlay(false)}
      >
        <Columns2 size={16} aria-hidden="true" />{m.side}
      </button>
      <button
        type="button"
        class="button"
        aria-pressed={overlay}
        onclick={() => setOverlay(true)}
      >
        <Layers2 size={16} aria-hidden="true" />{m.trace}
      </button>
    </div>
  {/if}
  <div class="board">
    <div class="writing">
      <div class="targets">
        {#snippet target(i: number, pad: Snippet)}
          {@const char = chars[i]}
          <div class="target" hidden={reveal && i !== current}>
            {@render pad()}
            {#if reveal && current === i}
              {#if !overlay}<div
                  class="square answer"
                  role="group"
                  aria-label={m.answer(char.id)}
                >
                  <span class="inner-box" aria-hidden="true"></span>
                  <Glyph character={char.id} />
                </div>{/if}
            {/if}
          </div>
        {/snippet}
        <DrawGrid
          bind:this={grid}
          bind:history={attempt.history}
          cell={target}
          {cells}
          {tool}
          {nib}
          {smoothing}
          {fingerEnabled}
        />
      </div>
      <div
        class="tool-bar rail"
        class:showLabels
        role="group"
        aria-label={m.studyTools}
      >
        <IconButton label={m.previous} disabled={!canBack} onclick={previous}>
          <ArrowLeft size={20} />
        </IconButton>
        {#if writable}
          <IconButton label={m.undo} disabled={!hasInk} onclick={undo}>
            <Undo2 size={19} />
          </IconButton>
          <IconButton label={m.clear} disabled={!hasInk} onclick={clear}>
            <Eraser size={19} />
          </IconButton>
        {/if}
        <span class="rail-divider" aria-hidden="true"></span>
        <IconButton
          label={m.bury}
          disabled={!canChoose}
          onclick={() => save("bury")}
        >
          <SkipForward size={19} />
        </IconButton>
        <IconButton
          label={m.mastered}
          disabled={!canChoose}
          onclick={() => confirmKnown?.showModal()}
        >
          <BadgeCheck size={20} />
        </IconButton>
        <span class="rail-divider" aria-hidden="true"></span>
        <IconButton
          label={m.pens}
          aria-expanded={settingsOpen}
          onclick={() => (settingsOpen = !settingsOpen)}
        >
          <Settings2 size={20} />
        </IconButton>
      </div>
    </div>
    {#if settingsOpen}
      <section class="panel pen-settings" aria-label={m.pens}>
        <header class="settings-heading">
          <h2>{m.pens}</h2>
          <IconButton
            label={m.closePens}
            onclick={() => (settingsOpen = false)}
          >
            <X size={18} />
          </IconButton>
        </header>
        <InkSettings bind:tool bind:smoothing bind:nib />
        <RangeField
          label={m.padSize}
          name="pad-size"
          display={f.percent(padSize / 100)}
          min={45}
          max={100}
          step={5}
          bind:value={padSize}
          onchange={() =>
            localStorage.setItem("kanken.padSize", String(padSize))}
        />
      </section>
    {/if}
  </div>
  <div class="study-actions">
    {#if reveal}
      {@const char = chars[current]}
      {#if practicing}
        <button
          type="button"
          class="button primary continue"
          onclick={() => save(false)}
        >
          {m.next}
        </button>
      {:else}
        <div class="ratings">
          {#each [false, true] as yes}
            <IconButton
              class={yes ? "rating yes" : "rating"}
              label={yes ? m.knew : m.forgot}
              onclick={() => (yes ? save(true) : practice())}
            >
              {#if yes}<Circle size={27} strokeWidth={2.3} />{:else}<X
                  size={31}
                  strokeWidth={2.3}
                />{/if}
            </IconButton>
          {/each}
        </div>
      {/if}
      <div class="details">
        <p class="details-main">
          {#if word}<b>{char.hv}</b> · {char.meaning}
          {:else}<b lang="ja">{char.example}</b> · {char.translation}{/if}
        </p>
        {#if char.on || char.kun}<p class="details-readings" lang="ja">
            {[char.on, char.kun].filter(Boolean).join("　")}
          </p>{/if}
      </div>
    {:else}
      <button
        type="button"
        class="button primary reveal-btn"
        onclick={() => (attempt.revealed = true)}
      >
        <Eye size={18} aria-hidden="true" />{m.reveal}
      </button>
    {/if}
    {#if writable}
      <button
        type="button"
        class="button finger-toggle"
        aria-pressed={fingerEnabled}
        onclick={toggle}
      >
        <span class="switch" aria-hidden="true"></span>{m.finger}
      </button>
    {/if}
  </div>
  <Dialog title={m.masteryTitle} bind:element={confirmKnown}>
    <p>{m.masteryText}</p>
    <div class="dialog-actions">
      <button
        type="button"
        class="button"
        onclick={() => confirmKnown?.close()}
      >
        {m.cancel}
      </button>
      <button
        type="button"
        class="button primary"
        onclick={() => {
          confirmKnown?.close();
          save("mastered");
        }}
      >
        {m.masteryConfirm}
      </button>
    </div>
  </Dialog>
</section>

<style>
  .practice {
    container-type: inline-size;
    width: min(100%, 60rem);
    margin-inline: auto;
    padding-block: 10px 8px;
    display: grid;
    justify-items: center;
    gap: 10px;
    text-align: center;
  }
  .prompt {
    display: grid;
    gap: 4px;
    width: min(100%, 38rem);
  }
  .prompt h1 {
    font-size: clamp(1.38rem, 5.4vw, 2.05rem);
    letter-spacing: 0.04em;
    font-weight: 700;
  }
  .prompt-line {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: baseline;
    gap: 2px 10px;
    font-size: 0.94rem;
    min-width: 0;
  }
  .prompt-line strong {
    font-size: 1.14rem;
    font-weight: 640;
    color: var(--ink);
  }
  .word-answer {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
  }
  .word-step {
    padding: 1px 6px;
    border-radius: var(--radius-small);
    background: var(--surface-tinted);
    font-size: 0.78rem;
    font-weight: 620;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .prompt .hint {
    font-size: 0.8rem;
    color: var(--muted);
  }
  .board {
    --rail-width: 48px;
    --gap: 10px;
    --hint-width: 0px;
    --board-width: min(100cqw, 46rem);
    --canvas-space: calc(
      var(--board-width) - var(--rail-width) - var(--gap) - var(--hint-width)
    );
    --single-limit: min(var(--canvas-space), 44svh, 21rem);
    --pad-limit: var(--single-limit);
    --pad: calc(var(--pad-limit) * var(--scale));
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: flex-start;
    gap: 14px;
  }
  .board:has(.showLabels) {
    --hint-width: 92px;
  }
  .multi:not(.reveal) .board {
    --pad-limit: min(
      var(--single-limit),
      calc((var(--canvas-space) - var(--gap)) / 2)
    );
  }
  .writing {
    width: var(--board-width);
    display: grid;
    grid-template-columns: minmax(0, auto) var(--rail-width);
    justify-content: center;
    align-items: start;
    gap: var(--gap);
    padding-inline-end: var(--hint-width);
  }
  .targets {
    display: grid;
    justify-content: center;
    grid-template-columns: minmax(0, var(--pad));
    width: var(--pad);
    gap: var(--gap);
  }
  .multi:not(.reveal) .targets {
    width: calc(2 * var(--pad) + var(--gap));
    grid-template-columns: repeat(2, minmax(0, var(--pad)));
  }
  .side .targets {
    width: min(var(--canvas-space), calc(2 * var(--pad) + var(--gap)));
    grid-template-columns: minmax(0, 1fr);
  }
  .target {
    display: grid;
    gap: var(--gap);
    justify-content: center;
    grid-template-columns: var(--pad);
  }
  .side .target {
    grid-template-columns: repeat(auto-fit, var(--pad));
  }
  .rail {
    display: grid;
    justify-items: center;
    width: var(--rail-width);
    padding: 3px 2px;
    gap: 2px;
    border-radius: var(--radius);
  }
  .rail-divider {
    width: 24px;
    height: 1px;
    margin: 2px 0;
    background: var(--line);
  }
  .rail :global(button) {
    position: relative;
    border-radius: var(--radius-small);
  }
  .showLabels :global(button)::after {
    content: attr(aria-label);
    position: absolute;
    left: calc(100% + 6px);
    width: 82px;
    padding: 4px 6px;
    color: var(--ink);
    background: var(--surface-elevated);
    border: 1px solid var(--line);
    border-radius: var(--radius-small);
    box-shadow: var(--shadow-sm);
    font-size: 0.74rem;
    font-weight: 560;
    line-height: 1.2;
    text-align: left;
    pointer-events: none;
    z-index: 2;
  }
  .pen-settings {
    width: min(100%, 22rem);
    display: grid;
    gap: 10px;
    padding: 10px 14px 14px;
    text-align: left;
    transform-origin: top left;
    animation: pop-in 180ms var(--ease-out);
  }
  .study-actions {
    width: min(100% - 2px, 32rem);
    display: grid;
    gap: 8px;
  }
  .reveal-btn,
  .continue {
    min-height: 50px;
    border-radius: var(--radius);
  }
  .ratings {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .ratings :global(button) {
    min-height: 50px;
  }
  .details {
    padding: 9px 14px;
    border-radius: var(--panel-radius);
    background: var(--surface);
    border: 1px solid var(--line);
    display: grid;
    gap: 3px;
  }
  .details p {
    font-size: 0.87rem;
    line-height: 1.45;
  }
  .details-main b {
    color: var(--ink);
  }
  .details-readings {
    font-size: 0.84rem;
    color: var(--muted);
  }
  .finger-toggle {
    justify-self: center;
  }
  @media (min-width: 680px) {
    .board {
      --single-limit: min(
        calc((var(--canvas-space) - var(--gap)) / 2),
        44svh,
        21rem
      );
    }
    .practice {
      padding-top: 18px;
      gap: 12px;
    }
  }
  @media (min-width: 760px) {
    .board:has(.pen-settings) {
      --board-width: min(calc(100cqw - 224px - 14px), 46rem);
    }
    .pen-settings {
      width: 224px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .pen-settings {
      animation-name: fade-only;
      animation-duration: 120ms;
    }
  }
</style>
