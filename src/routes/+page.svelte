<script lang="ts">
  import { onMount, tick } from "svelte";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import Check from "@lucide/svelte/icons/check";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
  import UserRound from "@lucide/svelte/icons/user-round";
  import X from "@lucide/svelte/icons/x";
  import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
  import Plus from "@lucide/svelte/icons/plus";
  import Clock3 from "@lucide/svelte/icons/clock-3";
  import "@fontsource-variable/inter/index.css";
  import "./style.css";
  import { Attempt } from "$lib/attempt.svelte";
  import Info from "@lucide/svelte/icons/info";
  import Worksheet from "$lib/Worksheet.svelte";
  import PenLine from "@lucide/svelte/icons/pen-line";
  import Practice from "$lib/Practice.svelte";
  import {
    makeIndex,
    addExtra,
    timeLeft,
    type Answer,
    begin,
    plan,
    profileKey,
    submit,
    reopen,
    type Index,
    type Progress,
    type Settings,
  } from "$lib/study";
  import type { Mode } from "$lib/retrieve";
  type Page = "grade" | "goal" | "home" | "practice" | "done";
  const samples = [
    "山 川 日",
    "春 海 時",
    "物 旅 意",
    "機 選 愛",
    "経 質 識",
    "権 論 優",
  ];
  const modes: Record<Mode, string> = {
    mixed: "Kết hợp",
    individual: "Từng chữ",
    compound: "Từ ghép",
  };
  const defaults: Settings = {
    grade: 1,
    revisit: true,
    budget: 10,
    mode: "mixed",
  };
  let dialog = $state<HTMLDialogElement>();
  let extra = $state(5);
  let ready = $state(false);
  let sheet = $state("");
  let nib = $state(10);
  let smoothing = $state(72);
  let padSize = $state(90);
  let showLabels = $state(false);
  let labelTimer: number;
  function explainTools() {
    window.clearTimeout(labelTimer);
    showLabels = true;
    labelTimer = window.setTimeout(() => (showLabels = false), 2000);
  }
  let profile = $state(1),
    menu = $state(false),
    overlay = $state(false),
    fingerEnabled = $state(false);
  let page = $state<Page>("grade"),
    draft = $state({ ...defaults });
  let index = $state.raw<Index>();
  let p = $state.raw<Progress>();
  let now = $state(new Date());
  let error = $state("");
  let planned = $derived(
    index && p && page === "home" ? plan(index, p, now) : null,
  );
  let results = $derived(
    p?.events.filter((e) => e.session === p!.session) ?? [],
  );
  let attempts = $state.raw<Attempt[]>([]);
  let active = $derived(attempts[results.length]);
  let canBack = $derived(
    p?.practicing || !!p?.partial?.length || !!attempts[results.length - 1],
  );

  function enterSession() {
    if (!active) {
      const drafts = new Array<Attempt>(results.length);
      attempts = drafts.concat(p!.queue.map((task) => new Attempt(task)));
      if (p!.practicing || p!.partial?.length)
        attempts[results.length].revealed = true;
    }
    go("practice");
  }
  function previous() {
    if (p?.practicing) {
      persist({ ...p, practicing: false });
      return;
    }
    if (p?.partial?.length) {
      persist({ ...p, partial: p.partial.slice(0, -1) });
      return;
    }
    if (!canBack || !p) return;
    if (persist(reopen(p))) go("practice");
  }
  let outcomes = $derived(
    results.flatMap((e) => e.ids.map((id, i) => ({ id, ok: e.answers[i] }))),
  );
  let missed = $derived(outcomes.filter((x) => x.ok === false));
  let graded = $derived(
    outcomes.filter((x) => typeof x.ok === "boolean").length,
  );
  let buried = $derived(outcomes.filter((x) => x.ok === "bury").length);
  let mastered = $derived(outcomes.filter((x) => x.ok === "mastered").length);
  let setup = $derived(page === "grade" || page === "goal" || page === "home");
  function go(to: Page) {
    if (to !== "practice") showLabels = false;
    page = to;
    menu = false;
    now = new Date();
    tick().then(() => window.scrollTo(0, 0));
  }
  function select(id: number) {
    try {
      const stored = localStorage.getItem(profileKey(id));
      const data = stored ? JSON.parse(stored) : undefined;
      localStorage.setItem("kanken.profile", String(id));
      attempts = [];
      profile = id;
      p = data;
      draft = { ...defaults, ...p?.settings };
      error = "";
      go(p ? "home" : "grade");
    } catch {
      error = "Không mở được hồ sơ trên thiết bị này.";
    }
  }
  onMount(() => {
    ready = true;
    select(Number(localStorage.getItem("kanken.profile")) === 2 ? 2 : 1);
    nib = Number(localStorage.getItem("kanken.nib") ?? 10);
    smoothing = Number(localStorage.getItem("kanken.smoothing") ?? 72);
    padSize = Number(localStorage.getItem("kanken.padSize") ?? 90);
    overlay = localStorage.getItem("kanken.overlay") === "true";
    fingerEnabled = localStorage.getItem("kanken.finger") === "true";
    fetch("/catalog.json")
      .then((r) => r.json())
      .then((data) => (index = makeIndex(data)))
      .catch(() => (error = "Không tải được dữ liệu. Hãy thử tải lại trang."));
    const timer = setInterval(() => (now = new Date()), 10000);
    return () => {
      clearInterval(timer);
      window.clearTimeout(labelTimer);
    };
  });
  function persist(next: Progress) {
    try {
      const key = profileKey(profile);
      if (localStorage.getItem(key) !== (p ? JSON.stringify(p) : null)) {
        error = "Hồ sơ đã thay đổi ở thẻ khác. Vui lòng tải lại trang.";
        return false;
      }
      localStorage.setItem(key, JSON.stringify(next));
      p = next;
      error = "";
      return true;
    } catch {
      error = "Không thể lưu. Kiểm tra dung lượng rồi thử lại.";
      return false;
    }
  }
  function configure() {
    if (!index) return;
    const settings = { ...draft, revisit: draft.grade > 1 && draft.revisit };
    if (p) {
      if (persist({ ...p, settings })) go("home");
    } else {
      const next = { settings, queue: [], session: -1, events: [] };
      if (persist(begin(next, plan(index, next, new Date()).exercises))) {
        enterSession();
        explainTools();
      }
    }
  }
  function increase() {
    if (!p) return;
    const date = new Date();
    if (persist(addExtra(p, extra, date))) {
      now = date;
      dialog?.close();
    }
  }
  function save(answer: Answer) {
    const answers = [...(p!.partial ?? []), answer];
    if (answers.length < p!.queue[0].ids.length) {
      persist({ ...p!, partial: answers, practicing: false });
      return;
    }
    const next = submit(p!, answers, new Date());
    if (persist(next)) go(next.queue.length ? "practice" : "done");
  }
  function start() {
    if (!p || !planned) return;
    if (!p.queue.length) {
      if (!persist(begin(p, planned.exercises))) return;
      attempts = [];
      explainTools();
    }
    enterSession();
  }
  function changeMode(mode: Mode) {
    if (p) persist({ ...p, settings: { ...p.settings, mode } });
  }
  function toggle() {
    fingerEnabled = !fingerEnabled;
    localStorage.setItem("kanken.finger", String(fingerEnabled));
  }
</script>

{#snippet backButton()}
  <button
    aria-label="Quay lại chữ trước"
    disabled={!canBack}
    onclick={previous}
  >
    <ArrowLeft size={23} />
  </button>
{/snippet}
{#snippet brand()}
  <div class="brand">
    <img src="/seal.svg" width="38" height="38" alt="" />Kanken
  </div>
{/snippet}
{#if error}<div class="error" role="alert">{error}</div>{/if}
{#if !ready}
  <div class="loading">{@render brand()}</div>
{:else if setup}
  <div class="shell">
    <aside>{@render brand()}</aside>
    <main class:home={page === "home"}>
      <header>
        {#if page === "goal" || (page === "grade" && p)}
          <button
            onclick={() => {
              if (!p) go("grade");
              else go("home");
            }}
          >
            <ArrowLeft size={18} />Quay lại
          </button>
        {/if}
        <div class="profiles">
          <button
            class="profile"
            aria-expanded={menu}
            onclick={() => (menu = !menu)}
          >
            <UserRound size={17} />Hồ sơ {profile}<ChevronDown size={15} />
          </button>
          {#if menu}
            <div class="menu">
              <small>Chỉ trên thiết bị này</small>
              {#each [1, 2] as id}
                <button onclick={() => select(id)}>
                  Hồ sơ {id}{#if profile === id}<Check size={16} />{/if}
                </button>
              {/each}
            </div>
          {/if}
        </div>
      </header>
      {#key page}
        <section class="form">
          {#if page === "grade"}
            <div class="step"><i></i><i class="off"></i>Bước 1 / 2</div>
            <h1>Bắt đầu từ lớp nào?</h1>
            <p>
              Chọn nhóm Kanji bạn muốn luyện viết theo chương trình tiểu học
              Nhật Bản.
            </p>
            <div class="grades">
              {#each samples as sample, i}
                <button
                  aria-pressed={draft.grade === i + 1}
                  onclick={() => (draft.grade = i + 1)}
                >
                  <b>Lớp {i + 1}</b><span lang="ja">{sample}</span>
                  {#if draft.grade === i + 1}<em>
                      <Check size={13} strokeWidth={3} />
                    </em>{/if}
                </button>
              {/each}
            </div>
            <button class="primary" onclick={() => go("goal")}>
              Tiếp tục <ArrowRight size={20} />
            </button>
            <p class="note">Bạn có thể thay đổi lựa chọn này bất cứ lúc nào.</p>
          {:else if page === "goal"}
            {#if p}
              <h1>Tùy chọn</h1>
              <label for="mode">Chế độ luyện viết</label>
              <select id="mode" bind:value={draft.mode}>
                {#each Object.entries(modes) as [mode, title]}
                  <option value={mode}>{title}</option>
                {/each}
              </select>
              <label for="grade">Lớp bắt đầu</label>
              <select id="grade" bind:value={draft.grade}>
                {#each samples as sample, i}<option value={i + 1}>
                    Lớp {i + 1} · {sample}
                  </option>{/each}
              </select>
              <label for="budget">Số chữ mới mỗi ngày</label>
              <input
                id="budget"
                type="number"
                inputmode="numeric"
                min="0"
                max="1026"
                bind:value={draft.budget}
              />
              <p class="info">
                Đặt 0 để chỉ ôn tập. Thay đổi áp dụng từ buổi tiếp theo.
              </p>
            {:else}
              <div class="step"><i></i><i></i>Bước 2 / 2</div>
              <h1>Nhịp học của bạn</h1>
              <p>
                Lớp {draft.grade} là mốc tham khảo. Bài tập có thể gồm chữ ở lớp khác
                và sẽ thích ứng với những chữ bạn hay quên.
              </p>
              <h2>Số chữ mới mỗi ngày</h2>
              <div class="choices">
                {#each [5, 10, 15, 20] as n}<button
                    aria-pressed={draft.budget === n}
                    onclick={() => (draft.budget = n)}
                  >
                    {n}
                  </button>{/each}
              </div>
              {#if draft.grade > 1 && !p}
                <label>
                  <input type="checkbox" bind:checked={draft.revisit} />Ôn cả
                  chữ lớp dưới trong buổi đầu
                </label>
              {/if}
              <div class="guide">
                <b>Cách luyện viết</b>
                <p>
                  Đọc gợi ý, viết từ trí nhớ rồi so với đáp án. Bạn tự đánh giá
                  từng chữ là “Nhớ” (○) hoặc “Không nhớ” (×).
                </p>
              </div>
            {/if}
            <button
              class="primary"
              disabled={!index ||
                !Number.isInteger(draft.budget) ||
                draft.budget < 0 ||
                draft.budget > 1026}
              onclick={configure}
            >
              {!index ? "Đang tải…" : p ? "Lưu thay đổi" : "Bắt đầu luyện viết"}
              <ArrowRight size={19} />
            </button>
          {:else if p && planned}
            {@const readyToStudy =
              p.queue.length > 0 || planned.exercises.length > 0}
            {@const noPair =
              !readyToStudy &&
              p.settings.mode === "compound" &&
              (planned.remaining.length > 0 ||
                Object.keys(planned.selected).length > 0)}
            {@const target = p.settings.budget + planned.extra}
            <div class="today">
              <h1>Hôm nay</h1>
              <div class="progress-line">
                {#if p.queue.length}
                  <span>Còn {p.queue.length} bài trong buổi học</span>
                {:else if noPair}
                  <span>Chưa có từ ghép phù hợp</span>
                {:else if !readyToStudy}
                  <span><Check size={18} /> Đã hoàn thành</span>
                {:else if planned.counts.reviews}
                  <span>{planned.counts.reviews} chữ cần ôn</span>
                {:else}
                  <span>Còn {planned.counts.new} chữ mới</span>
                {/if}
                {#if target}<small>
                    {planned.today}/{target} chữ mới hôm nay
                  </small>{/if}
              </div>
              {#if target}
                <progress
                  aria-label="Tiến độ chữ mới"
                  value={planned.today}
                  max={target}
                ></progress>
              {/if}
              {#if readyToStudy}
                <button class="primary" onclick={start}>
                  {p.queue.length ? "Tiếp tục" : "Bắt đầu luyện viết"}
                  <ArrowRight size={19} />
                </button>
              {:else if noPair}
                <button class="primary" onclick={() => changeMode("mixed")}>
                  Chuyển sang kết hợp
                </button>
              {/if}
              {#if planned.upcoming}
                <div class="next">
                  <Clock3 size={17} />Lượt ôn tiếp theo · còn {timeLeft(
                    planned.upcoming,
                    now,
                  )}
                </div>
              {/if}
              <div class="actions">
                <button
                  class:primary={!readyToStudy && !noPair}
                  class:settings={readyToStudy || noPair}
                  onclick={() => {
                    extra = 5;
                    dialog?.showModal();
                  }}
                >
                  <Plus size={17} />Học thêm hôm nay
                </button>
                <button
                  class="settings"
                  onclick={() => {
                    draft = { ...p!.settings };
                    go("goal");
                  }}
                >
                  <SlidersHorizontal size={17} />Tùy chọn
                </button>
              </div>
            </div>
            <dialog bind:this={dialog} aria-labelledby="extra-title">
              <form
                onsubmit={(e) => {
                  e.preventDefault();
                  increase();
                }}
              >
                <h2 id="extra-title">Học thêm hôm nay</h2>
                <p>
                  Chỉ tăng hạn mức hôm nay. Ngày mai bạn sẽ học tối đa {p
                    .settings.budget} chữ mới.
                </p>
                {#if p.queue.length}<p>
                    Hoàn thành buổi hiện tại để bắt đầu học thêm.
                  </p>{/if}
                <label for="extra">Số chữ mới muốn thêm</label>
                <input
                  id="extra"
                  type="number"
                  required
                  min="1"
                  max="1026"
                  inputmode="numeric"
                  bind:value={extra}
                />
                <div class="actions">
                  <button type="button" onclick={() => dialog?.close()}>
                    Hủy
                  </button><button class="primary">Thêm chữ</button>
                </div>
              </form>
            </dialog>
          {:else}
            <p>Đang tải bài học…</p>
          {/if}
        </section>
      {/key}
    </main>
  </div>
{:else if page === "practice" && p && index}
  <div class="workspace">
    <header>
      <button aria-label="Tạm dừng" onclick={() => go("home")}>
        <X size={22} />
      </button>
      <progress value={results.length} max={results.length + p.queue.length}
      ></progress>
      <span>{results.length + 1} / {results.length + p.queue.length}</span>
      <button aria-label="Hiện tên công cụ" onclick={explainTools}>
        <Info size={21} />
      </button>
    </header>
    {#key p.events.length}
      <Practice
        attempt={active}
        {showLabels}
        bind:nib
        bind:smoothing
        bind:padSize
        current={p.partial?.length ?? 0}
        practicing={!!p.practicing}
        practice={() => persist({ ...p!, practicing: true })}
        {canBack}
        {previous}
        task={p.queue[0]}
        {index}
        {save}
        {overlay}
        setOverlay={(enabled) => {
          overlay = enabled;
          localStorage.setItem("kanken.overlay", String(enabled));
        }}
        {fingerEnabled}
        {toggle}
      />
    {/key}
  </div>
{:else if page === "done" && index}
  <section class="form summary" inert={!!sheet}>
    <header>{@render backButton()}{@render brand()}</header>
    <div class="step">
      <Check size={19} />Đã hoàn thành {results.length} bài
    </div>
    <h1>
      {graded
        ? "Bạn nhớ " + (graded - missed.length) + "/" + graded + " chữ"
        : "Kết thúc buổi học"}
    </h1>
    {#if buried}<p>Để buổi sau · {buried} chữ</p>{/if}
    {#if mastered}<p>Đã thuộc vĩnh viễn · {mastered} chữ</p>{/if}
    {#each [false, true] as remembered}
      {@const rows = outcomes.filter((o) => o.ok === remembered)}
      {#if rows.length}
        <h2>
          {#if remembered}<Check size={17} />Chữ đã nhớ{:else}<RotateCcw
              size={17}
            />Chữ cần ôn lại{/if}
        </h2>
        {#each rows as row}
          {@const c = index.chars.get(row.id)!}
          <div class="result-row">
            <details>
              <summary>
                <strong lang="ja">{c.id}</strong>{c.hv}<ChevronRight
                  size={18}
                />
              </summary>
              <p>{c.meaning}</p>
              <p lang="ja">{c.example} · {c.reading}<br />{c.on}　{c.kun}</p>
            </details>
            <button onclick={() => (sheet = c.id)}>
              <PenLine size={16} />Luyện chữ này
            </button>
          </div>
        {/each}
      {/if}
    {/each}
    <button class="primary" onclick={() => go("home")}>
      Về hôm nay <ArrowRight size={18} />
    </button>
  </section>
  {#if sheet}
    <Worksheet
      character={sheet}
      {smoothing}
      bind:nib
      {fingerEnabled}
      {toggle}
      close={() => (sheet = "")}
    />
  {/if}
{/if}
