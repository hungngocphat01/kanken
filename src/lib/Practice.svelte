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
  let lastStroke = $derived(
    reveal ? attempt.order.lastIndexOf(current) : attempt.order.length - 1,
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
          <span>{f.fraction(current + 1, chars.length)}</span>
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
        <Columns2 size={17} aria-hidden="true" />{m.side}
      </button>
      <button
        type="button"
        class="button"
        aria-pressed={overlay}
        onclick={() => setOverlay(true)}
      >
        <Layers2 size={17} aria-hidden="true" />{m.trace}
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
                  <Glyph character={char.id} />
                </div>{/if}
            {/if}
          </div>
        {/snippet}
        <DrawGrid
          bind:this={grid}
          bind:order={attempt.order}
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
          <ArrowLeft size={21} />
        </IconButton>
        {#if writable}
          <IconButton label={m.undo} disabled={lastStroke < 0} onclick={undo}>
            <Undo2 size={20} />
          </IconButton>
          <IconButton label={m.clear} disabled={lastStroke < 0} onclick={clear}>
            <Eraser size={20} />
          </IconButton>
        {/if}
        <IconButton
          label={m.bury}
          disabled={!canChoose}
          onclick={() => save("bury")}
        >
          <SkipForward size={20} />
        </IconButton>
        <IconButton
          label={m.mastered}
          disabled={!canChoose}
          onclick={() => confirmKnown?.showModal()}
        >
          <BadgeCheck size={21} />
        </IconButton>
        <IconButton
          label={m.pens}
          aria-expanded={settingsOpen}
          onclick={() => (settingsOpen = !settingsOpen)}
        >
          <Settings2 size={21} />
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
              {#if yes}<Circle size={28} />{:else}<X size={32} />{/if}
            </IconButton>
          {/each}
        </div>
      {/if}
      <div class="details">
        <p>
          {#if word}<b>{char.hv}</b> · {char.meaning}
          {:else}<b lang="ja">{char.example}</b> · {char.translation}{/if}
        </p>
        {#if char.on || char.kun}<p lang="ja">
            {[char.on, char.kun].filter(Boolean).join("　")}
          </p>{/if}
      </div>
    {:else}
      <button
        type="button"
        class="button primary"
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
    padding-block: 12px 8px;
    display: grid;
    justify-items: center;
    gap: 9px;
    text-align: center;
  }
  .prompt {
    display: grid;
    gap: 4px;
    width: min(100%, 36rem);
  }
  .prompt h1 {
    font-size: clamp(1.35rem, 5.6vw, 2rem);
    letter-spacing: 0.025em;
  }
  .prompt-line {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: baseline;
    gap: 0 10px;
    font-size: 0.92rem;
    min-width: 0;
  }
  .prompt-line strong {
    font-size: 1.13rem;
    font-weight: 640;
  }
  .word-answer span,
  .prompt .hint {
    font-size: 0.8rem;
    color: var(--muted);
  }
  .word-answer span {
    margin-inline-start: 4px;
    font-variant-numeric: tabular-nums;
  }
  .board {
    --rail-width: 46px;
    --gap: 8px;
    --hint-width: 0px;
    --board-width: min(100cqw, 45rem);
    --canvas-space: calc(
      var(--board-width) - var(--rail-width) - var(--gap) - var(--hint-width)
    );
    --single-limit: min(var(--canvas-space), 49svh, 25rem);
    --pad-limit: var(--single-limit);
    --pad: calc(var(--pad-limit) * var(--scale));
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: flex-start;
    gap: 12px;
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
    width: var(--rail-width);
  }
  .rail :global(button) {
    position: relative;
  }
  .showLabels :global(button)::after {
    content: attr(aria-label);
    position: absolute;
    left: calc(100% + 5px);
    width: 83px;
    padding: 3px;
    color: var(--muted);
    background: var(--surface);
    border-radius: var(--radius-small);
    font-size: 0.75rem;
    font-weight: 500;
    line-height: 1.2;
    text-align: left;
    pointer-events: none;
    z-index: 2;
  }
  .pen-settings {
    width: min(100%, 22rem);
    display: grid;
    gap: 7px;
    padding: 8px 12px 12px;
    text-align: left;
  }
  .study-actions {
    width: min(100% - 2px, 32rem);
    display: grid;
    gap: 6px;
  }
  .ratings {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .ratings :global(button) {
    min-height: 49px;
  }
  .details {
    padding-block: 4px;
  }
  .details p {
    font-size: 0.85rem;
    line-height: 1.45;
  }
  .details b {
    color: var(--ink);
  }
  .finger-toggle {
    justify-self: center;
  }
  @media (min-width: 680px) {
    .board {
      --single-limit: min(
        calc((var(--canvas-space) - var(--gap)) / 2),
        49svh,
        25rem
      );
    }
    .practice {
      padding-top: 20px;
    }
  }
  @media (min-width: 760px) {
    .board:has(.pen-settings) {
      --board-width: min(calc(100cqw - 216px - 12px), 45rem);
    }
    .pen-settings {
      width: 216px;
    }
  }
</style>
