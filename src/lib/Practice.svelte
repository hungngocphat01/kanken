<script lang="ts">
  import Glyph from "./Glyph.svelte";
  import Nib from "./Nib.svelte";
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

  import Pad from "./Pad.svelte";
  import type { Task, Index, Answer } from "./study";
  let {
    showLabels,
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
  let settingsOpen = $state(false);
  let chars = $derived(task.ids.map((id) => index.chars.get(id)!));
  let word = $derived(index.words.get(task.word));
  let reveal = $derived(attempt.revealed);
  let confirmKnown: HTMLDialogElement;
  let canChoose = $derived(!practicing && (reveal || chars.length === 1));
  let writable = $derived(!reveal || practicing || overlay);
  let lastStroke = $derived(
    reveal ? attempt.order.lastIndexOf(current) : attempt.order.length - 1,
  );
  let pads: Pad[] = [];

  function undo() {
    const [i] = attempt.order.splice(lastStroke, 1);
    if (i !== undefined) pads[i].undo();
  }
  function clear() {
    if (reveal) {
      pads[current].clear();
      attempt.order = attempt.order.filter((i) => i !== current);
      return;
    }
    pads.forEach((p) => p.clear());
    attempt.order = [];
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
    <div>
      <h1>
        {chars
          .map((c) => c.hv?.replaceAll(" ", "/") || "—")
          .join(" · ")
          .toUpperCase()}
      </h1>
      <p>{word?.meaning ?? chars[0].meaning}</p>
      <strong lang="ja">{word?.reading ?? chars[0].reading}</strong>
      {#if word && !reveal}<p class="hint">
          Viết từng chữ Kanji theo thứ tự, bỏ qua hiragana.
        </p>{/if}
    </div>
  </div>
  {#if reveal}
    <div class="modes" role="group" aria-label="Kiểu đáp án">
      <button aria-pressed={!overlay} onclick={() => setOverlay(false)}>
        <Columns2 size={17} />Cạnh nhau
      </button>
      <button aria-pressed={overlay} onclick={() => setOverlay(true)}>
        <Layers2 size={17} />Viết đè
      </button>
    </div>
  {/if}
  <div class="board">
    <div class="writing">
      <div class="targets">
        {#each chars as char, i}
          <div class="target" hidden={reveal && i !== current}>
            <Pad
              bind:this={pads[i]}
              {nib}
              {smoothing}
              strokes={attempt.ink[i]}
              guide={reveal && overlay && current === i ? char.id : undefined}
              locked={!writable || (reveal && current !== i)}
              {fingerEnabled}
              changed={() => attempt.order.push(i)}
              label={"Ô viết " + (i + 1)}
            />
            {#if reveal && current === i}
              {#if !overlay}<div class="square answer" lang="ja">
                  <Glyph character={char.id} />
                </div>{/if}
              <div class="details">
                {#if !word}<b lang="ja">{char.example}</b> · {char.translation}{:else}<b>
                    {char.hv}
                  </b>
                  · {char.meaning}{/if}
                <div lang="ja">
                  {[char.on, char.kun].filter(Boolean).join("　")}
                </div>
              </div>
              {#if practicing}
                <button class="primary continue" onclick={() => save(false)}>
                  Tiếp tục
                </button>
              {:else}
                <div class="ratings">
                  {#each [false, true] as yes}
                    <button
                      class:yes
                      aria-label={yes ? "Nhớ" : "Không nhớ"}
                      onclick={() => (yes ? save(true) : practice())}
                    >
                      {#if yes}<Circle size={30} />{:else}<X size={36} />{/if}
                    </button>
                  {/each}
                </div>
              {/if}
            {/if}
          </div>
        {/each}
      </div>
      <div class="side-tools">
        <div
          class="rail"
          class:showLabels
          role="group"
          aria-label="Công cụ luyện viết"
        >
          <button
            aria-label="Quay lại chữ trước"
            title="Quay lại chữ trước"
            disabled={!canBack}
            onclick={previous}
          >
            <ArrowLeft size={22} />
          </button>
          {#if writable}
            <button
              aria-label="Hoàn tác"
              title="Hoàn tác nét cuối"
              disabled={lastStroke < 0}
              onclick={undo}
            >
              <Undo2 size={21} />
            </button>
            <button
              aria-label="Xóa hết"
              title="Xóa hết"
              disabled={lastStroke < 0}
              onclick={clear}
            >
              <Eraser size={21} />
            </button>
          {/if}
          <button
            aria-label="Để buổi sau"
            title="Để buổi sau"
            disabled={!canChoose}
            onclick={() => save("bury")}
          >
            <SkipForward size={21} />
          </button>
          <button
            class="known"
            aria-label="Đã thuộc vĩnh viễn"
            title="Đã thuộc vĩnh viễn"
            disabled={!canChoose}
            onclick={() => confirmKnown.showModal()}
          >
            <BadgeCheck size={23} />
          </button>
          <button
            aria-label="Cài đặt bút"
            aria-expanded={settingsOpen}
            onclick={() => (settingsOpen = !settingsOpen)}
          >
            <Settings2 size={21} />
          </button>
        </div>
      </div>
    </div>
    {#if settingsOpen}
      <section class="pen-settings" aria-label="Cài đặt bút">
        <header>
          <b>Cài đặt bút</b><button
            aria-label="Đóng cài đặt bút"
            onclick={() => (settingsOpen = false)}
          >
            <X size={18} />
          </button>
        </header>
        <label for="smoothing">Độ mượt <span>{smoothing}%</span></label>
        <input
          id="smoothing"
          aria-label="Độ mượt"
          type="range"
          min="0"
          max="100"
          bind:value={smoothing}
          onchange={() =>
            localStorage.setItem("kanken.smoothing", String(smoothing))}
        />
        <Nib bind:nib />
        <label for="pad-size">Kích thước ô <span>{padSize}%</span></label>
        <input
          id="pad-size"
          aria-label="Kích thước ô"
          type="range"
          min="45"
          max="100"
          step="5"
          bind:value={padSize}
          onchange={() =>
            localStorage.setItem("kanken.padSize", String(padSize))}
        />
      </section>
    {/if}
  </div>
  <dialog bind:this={confirmKnown} aria-labelledby="known-title">
    <h2 id="known-title">Đã thuộc vĩnh viễn?</h2>
    <p>
      Chữ {reveal ? chars[current].id : "này"} sẽ không xuất hiện lại trong bài luyện,
      kể cả từ ghép.
    </p>
    <div class="actions">
      <button onclick={() => confirmKnown.close()}>Hủy</button>
      <button
        class="primary"
        onclick={() => {
          confirmKnown.close();
          save("mastered");
        }}
      >
        Đã thuộc
      </button>
    </div>
  </dialog>
  {#if reveal}
    {#if word}<strong lang="ja">
        {task.word}（{word.reading}） · {current + 1}/{chars.length}
      </strong>{/if}
  {/if}
  {#if writable}
    <div class="tools">
      <button aria-pressed={fingerEnabled} onclick={toggle}>
        <span class="switch" aria-hidden="true"></span>Dùng ngón tay
      </button>
    </div>
    {#if !reveal}
      <button class="primary" onclick={() => (attempt.revealed = true)}>
        <Eye size={19} />Xem đáp án
      </button>
    {/if}
  {/if}
</section>

<style>
  .practice {
    --available: calc(100vw - 100px);
    --max-pad: min(var(--available), 55svh, 520px);
    --pad: calc(var(--max-pad) * var(--scale));
    width: 100%;
    margin: auto;
    text-align: center;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    justify-items: center;
  }
  .prompt h1 {
    font-size: clamp(26px, 4.6vh, 38px);
    overflow-wrap: anywhere;
    letter-spacing: 0.025em;
    color: var(--red);
    margin: 0;
  }
  .prompt p {
    color: inherit;
    margin: 4px 0;
    font-size: 18px;
  }
  strong {
    font-size: 21px;
    font-weight: 500;
  }
  .modes {
    display: flex;
    border-radius: 13px;
    background: #eae7df;
    padding: 3px;
  }
  .modes button {
    padding: 0 13px;
    font-size: 14px;
    min-height: 42px;
    border-radius: 11px;
  }
  .modes [aria-pressed="true"] {
    background: white;
    box-shadow: 0 1px 3px #0001;
  }
  .side-tools {
    display: grid;
    justify-items: center;
    gap: 10px;
    align-self: center;
  }
  .pen-settings {
    width: min(100%, 235px);
    background: #fffefa;
    border: 1px solid var(--line);
    border-radius: 16px;
    padding: 6px 18px 14px;
    text-align: left;
  }
  .pen-settings header,
  .pen-settings label {
    display: flex;
    justify-content: space-between;
  }
  .pen-settings header button {
    width: 44px;
    margin-right: -12px;
    color: var(--muted);
  }
  .pen-settings label {
    margin: 10px 0 0;
    font-weight: 500;
    font-size: 14px;
  }
  .pen-settings span {
    font-variant-numeric: tabular-nums;
    color: var(--red);
  }
  .pen-settings input {
    width: 100%;
    margin: 0;
    height: 40px;
    accent-color: var(--red);
  }
  .board {
    flex-wrap: wrap;
    gap: 20px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
  }
  /* Keep the sliders stationary throughout a drag, even as the pad grows. */
  @media (max-width: 1400px) {
    .side .board,
    .multi .board {
      flex-direction: column;
    }
  }
  @media (max-width: 680px) {
    .board {
      flex-direction: column;
    }
  }
  @media (min-width: 681px) {
    .practice:not(.side):not(.multi) .writing:has(+ .pen-settings) {
      width: calc(var(--max-pad) + 64px);
    }
  }
  .writing {
    max-width: 100%;
    flex-wrap: wrap;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
  }
  .rail {
    flex: none;
    display: grid;
    background: #fffefa;
    border: 1px solid var(--line);
    border-radius: 14px;
    gap: 2px;
    padding: 3px;
  }
  .rail button {
    width: 44px;
    border-radius: 10px;
  }
  .rail button:active {
    background: #f3e9df;
  }
  .rail button.known {
    color: #206346;
  }
  .rail button[aria-expanded="true"] {
    color: var(--red);
    background: #fff2e9;
  }
  .rail button:disabled {
    color: #b6bab9;
    opacity: 1;
  }
  .rail button {
    position: relative;
  }
  .showLabels {
    margin-right: 96px;
  }
  .practice:is(.multi, .side):has(.showLabels) {
    --available: calc(100vw - 196px);
  }
  @media (max-width: 680px) {
    .practice:has(.showLabels) {
      --available: calc(100vw - 196px);
    }
  }
  @media (min-width: 681px) {
    .practice:not(.side):not(.multi)
      .writing:has(.showLabels):has(+ .pen-settings) {
      width: calc(var(--max-pad) + 160px);
    }
  }
  .writing:has(.showLabels) .targets {
    flex-shrink: 0;
  }
  .showLabels button::after {
    content: attr(aria-label);
    position: absolute;
    left: calc(100% + 10px);
    width: 90px;
    text-align: left;
    line-height: 1.3;
    color: #68716fd9;
    background: #fcfaf5ee;
    padding: 3px;
    border-radius: 6px;
    font-size: 13px;
    font-weight: 500;
    pointer-events: none;
    z-index: 2;
  }
  .prompt {
    display: flex;
    align-items: center;
    gap: 18px;
  }

  .targets {
    display: grid;
    width: var(--pad);
    gap: 10px;
  }
  .multi {
    --max-pad: min(calc((var(--available) - 10px) / 2), 360px);
  }
  @media (min-width: 681px) {
    .practice:not(.multi) {
      --max-pad: min(calc((var(--available) - 10px) / 2), 55svh, 520px);
    }
  }
  .multi:not(.reveal) .targets {
    width: calc(2 * var(--pad) + 10px);
    grid-template-columns: 1fr 1fr;
  }
  .target {
    display: grid;
    gap: 10px;
    grid-template-columns: var(--pad);
    align-items: center;
  }
  .target[hidden] {
    display: none;
  }
  .side .targets {
    width: min(var(--available), calc(2 * var(--pad) + 10px));
  }
  .side .target {
    grid-template-columns: repeat(auto-fit, var(--pad));
    justify-content: center;
  }
  .ratings {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .ratings,
  .details,
  .continue {
    grid-column: 1/-1;
    width: min(100%, 480px);
    justify-self: center;
  }
  @media (max-width: 680px) {
    .pen-settings {
      width: 100%;
      max-width: 400px;
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 0 18px;
      padding-bottom: 5px;
    }
    .pen-settings header {
      grid-column: 1/-1;
    }
    .pen-settings label,
    .pen-settings :global(label) {
      margin: 0;
      font-size: 13px;
    }
    .board {
      gap: 10px;
    }
  }
  .details {
    font-size: 15px;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }
  .details div,
  .prompt .hint {
    font-size: 14px;
    color: var(--muted);
  }
  .answer {
    display: grid;
    place-items: center;
    line-height: 1;
  }

  .tools {
    display: flex;
    justify-content: center;
    width: min(100%, 400px);
  }
  .tools button {
    font-size: 14px;
    padding: 6px;
    color: var(--muted);
  }
  .tools button[aria-pressed="true"] {
    color: var(--red);
  }
  .switch {
    display: flex;
    align-items: center;
    background: #aaa;
    width: 30px;
    height: 18px;
    padding: 3px;
    border-radius: 20px;
  }
  .switch::before {
    content: "";
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: white;
  }
  [aria-pressed="true"] .switch {
    background: var(--red);
    justify-content: flex-end;
  }
  @media (max-width: 420px) {
    .tools button {
      font-size: 13px;
      gap: 5px;
      padding: 2px;
    }
  }
  .ratings button {
    border: 1px solid var(--red);
    border-radius: 12px;
    height: 64px;
    background: #fae7df;
    color: var(--red);
  }
  .ratings .yes {
    background: #e1efe7;
    color: #206346;
    border-color: #206346;
  }
  .primary {
    max-width: 480px;
  }
  @media (max-height: 730px) {
    .practice {
      gap: 7px;
    }
    .prompt .hint {
      font-size: 12px;
    }
  }
</style>
