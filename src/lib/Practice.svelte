<script lang="ts">
  import Undo2 from "@lucide/svelte/icons/undo-2";
  import Eraser from "@lucide/svelte/icons/eraser";
  import Eye from "@lucide/svelte/icons/eye";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import Check from "@lucide/svelte/icons/check";
  import X from "@lucide/svelte/icons/x";
  import PenTool from "@lucide/svelte/icons/pen-tool";
  import Pad from "./Pad.svelte";
  import type { Task, Index } from "./study";
  let {
    task,
    index,
    save,
    penOnly,
    toggle,
  }: {
    task: Task;
    index: Index;
    save: (answers: boolean[]) => void;
    penOnly: boolean;
    toggle: () => void;
  } = $props();
  let chars = $derived(task.ids.map((id) => index.chars.get(id)!));
  let word = $derived(index.words.get(task.word));
  let reveal = $state(false);
  let pads: Pad[] = [];
  let order = $state<number[]>([]);
  let answers = $state<Record<number, boolean>>({});
  function undo() {
    const i = order.pop();
    if (i !== undefined) pads[i].undo();
  }
  function clear() {
    pads.forEach((p) => p.clear());
    order = [];
  }
  function finish() {
    const result = chars.map((_, i) => answers[i]);
    if (result.every((x) => x !== undefined)) save(result);
  }
</script>

<section class="practice" class:multi={chars.length > 1} class:reveal>
  <div class="prompt">
    <h1>
      {chars
        .map((c) => c.hv?.replaceAll(" ", "/") || "—")
        .join(" · ")
        .toUpperCase()}
    </h1>
    <p>{word?.meaning ?? chars[0].meaning}</p>
    <strong lang="ja">{word?.reading ?? chars[0].reading}</strong>
  </div>
  {#if reveal}<div class="caption">
      <span>Bài viết của bạn</span><span>Đáp án</span>
    </div>{/if}
  <div class="targets">
    {#each chars as char, i}
      <div class="target">
        <Pad
          bind:this={pads[i]}
          locked={reveal}
          {penOnly}
          changed={() => order.push(i)}
          label={"Ô viết " + (i + 1)}
        />
        {#if reveal}
          <div class="square answer" lang="ja">{char.id}</div>
          <div class="details">
            {#if !word}<b lang="ja">{char.example}</b> · {char.translation}{:else}<b>
                {char.hv}
              </b>
              · {char.meaning}{/if}
            <div lang="ja">
              {[char.on, char.kun].filter(Boolean).join("　")}
            </div>
          </div>
          <div class="ratings">
            {#each [false, true] as yes}
              <button
                class:yes
                aria-pressed={answers[i] === yes}
                onclick={() => (answers[i] = yes)}
              >
                {#if yes}<Check size={18} />Nhớ{:else}<X size={18} />Không nhớ{/if}
              </button>
            {/each}
          </div>
        {/if}
      </div>
    {/each}
  </div>
  {#if reveal}
    {#if word}<strong lang="ja">{task.word}（{word.reading}）</strong>{/if}
    <button
      class="primary"
      disabled={Object.keys(answers).length !== chars.length}
      onclick={finish}
    >
      Tiếp tục <ArrowRight size={19} />
    </button>
  {:else}
    <div class="tools">
      <button onclick={undo} disabled={!order.length}>
        <Undo2 size={17} />Hoàn tác
      </button>
      <button onclick={clear} disabled={!order.length}>
        <Eraser size={17} />Xóa hết
      </button>
      <button aria-pressed={penOnly} onclick={toggle}>
        <PenTool size={17} />Chỉ bút
      </button>
    </div>
    <p class="hint">
      {penOnly
        ? "Đang dùng bút. Tắt “Chỉ bút” để viết bằng tay."
        : word
          ? "Viết từng chữ Kanji theo thứ tự, bỏ qua hiragana."
          : "Viết từ trí nhớ. Bạn có thể để trống nếu chưa nhớ."}
    </p>
    <button class="primary" onclick={() => (reveal = true)}>
      <Eye size={19} />Xem đáp án
    </button>
  {/if}
</section>

<style>
  .practice {
    width: min(100%, 480px);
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
  .targets {
    width: min(100%, 48dvh, 420px);
    display: grid;
    gap: 14px;
  }
  .multi:not(.reveal) .targets {
    width: 100%;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .multi {
    width: min(100%, 700px);
  }
  .reveal .targets,
  .caption {
    width: min(100%, 520px);
  }
  .multi.reveal .targets,
  .multi.reveal .caption {
    width: min(100%, 375px);
  }
  .target {
    display: grid;
    gap: 10px;
    grid-template-columns: minmax(0, 1fr);
  }
  .reveal .target,
  .caption,
  .ratings {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .details,
  .ratings {
    grid-column: 1/-1;
  }
  .details {
    font-size: 15px;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }
  .details div,
  .caption,
  .hint {
    font-size: 14px;
    color: var(--muted);
  }
  .answer {
    font-size: min(37vw, 210px);
    display: grid;
    place-items: center;
    line-height: 1;
  }
  .multi .answer {
    font-size: min(37vw, 140px);
  }
  .tools {
    display: flex;
    justify-content: space-between;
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
  .ratings button {
    background: white;
    border: 1px solid var(--line);
    border-radius: 12px;
    height: 52px;
  }
  .ratings button[aria-pressed="true"] {
    background: #fae7df;
    border-color: var(--red);
    color: var(--red);
  }
  .ratings .yes[aria-pressed="true"] {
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
    .hint {
      font-size: 12px;
    }
    .targets {
      width: min(100%, 43dvh);
    }
  }
</style>
