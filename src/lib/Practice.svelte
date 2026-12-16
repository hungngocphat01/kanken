<script lang="ts">
  import Undo2 from "@lucide/svelte/icons/undo-2";
  import Eraser from "@lucide/svelte/icons/eraser";
  import Eye from "@lucide/svelte/icons/eye";
  import Circle from "@lucide/svelte/icons/circle";
  import type { Attempt } from "./attempt.svelte";

  import X from "@lucide/svelte/icons/x";

  import Pad from "./Pad.svelte";
  import type { Task, Index } from "./study";
  let {
    task,
    attempt,
    index,
    save,
    fingerEnabled,
    toggle,
  }: {
    task: Task;
    attempt: Attempt;
    index: Index;
    save: (answers: boolean[]) => void;
    fingerEnabled: boolean;
    toggle: () => void;
  } = $props();
  let chars = $derived(task.ids.map((id) => index.chars.get(id)!));
  let word = $derived(index.words.get(task.word));
  let reveal = $derived(attempt.revealed);
  let current = $derived(attempt.answers.length);
  let pads: Pad[] = [];

  function undo() {
    const i = attempt.order.pop();
    if (i !== undefined) pads[i].undo();
  }
  function clear() {
    pads.forEach((p) => p.clear());
    attempt.order = [];
  }
  function rate(yes: boolean) {
    const answers = [...attempt.answers, yes];
    if (answers.length === chars.length) save(answers);
    else attempt.answers.push(yes);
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
      <div class="target" hidden={reveal && i !== current}>
        <Pad
          bind:this={pads[i]}
          strokes={attempt.ink[i]}
          locked={reveal}
          {fingerEnabled}
          changed={() => attempt.order.push(i)}
          label={"Ô viết " + (i + 1)}
        />
        {#if reveal && current === i}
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
                aria-label={yes ? "Nhớ" : "Không nhớ"}
                onclick={() => rate(yes)}
              >
                {#if yes}<Circle size={30} />{:else}<X size={36} />{/if}
              </button>
            {/each}
          </div>
        {/if}
      </div>
    {/each}
  </div>
  {#if reveal}
    {#if word}<strong lang="ja">
        {task.word}（{word.reading}） · {current + 1}/{chars.length}
      </strong>{/if}
  {:else}
    <div class="tools">
      <button onclick={undo} disabled={!attempt.order.length}>
        <Undo2 size={17} />Hoàn tác
      </button>
      <button onclick={clear} disabled={!attempt.order.length}>
        <Eraser size={17} />Xóa hết
      </button>
      <button aria-pressed={fingerEnabled} onclick={toggle}>
        <span class="switch" aria-hidden="true"></span>Dùng ngón tay
      </button>
    </div>
    <p class="hint">
      {!fingerEnabled
        ? "Viết bằng bút hoặc bật “Dùng ngón tay”."
        : word
          ? "Viết từng chữ Kanji theo thứ tự, bỏ qua hiragana."
          : "Viết từ trí nhớ. Bạn có thể để trống nếu chưa nhớ."}
    </p>
    <button class="primary" onclick={() => (attempt.revealed = true)}>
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
  .reveal .target[hidden] {
    display: none;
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
    .hint {
      font-size: 12px;
    }
    .targets {
      width: min(100%, 43dvh);
    }
  }
</style>
