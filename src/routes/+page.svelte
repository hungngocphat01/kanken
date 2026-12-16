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
  import Clock3 from "@lucide/svelte/icons/clock-3";
  import "@fontsource-variable/inter/index.css";
  import "./style.css";
  import { Attempt } from "$lib/attempt.svelte";
  import Practice from "$lib/Practice.svelte";
  import {
    makeIndex,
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
  let ready = $state(false);
  let profile = $state(1),
    menu = $state(false),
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
    !!active?.answers.length || !!attempts[results.length - 1],
  );

  function enterSession() {
    if (!active) {
      const drafts = new Array<Attempt>(results.length);
      attempts = drafts.concat(p!.queue.map((task) => new Attempt(task)));
    }
    go("practice");
  }
  function previous() {
    if (active?.answers.length) {
      active.answers.pop();
      return;
    }
    if (!canBack || !p) return;
    if (persist(reopen(p))) go("practice");
  }
  let outcomes = $derived(
    results.flatMap((e) => e.ids.map((id, i) => ({ id, ok: e.answers[i] }))),
  );
  let missed = $derived(outcomes.filter((x) => !x.ok));
  let setup = $derived(page === "grade" || page === "goal" || page === "home");
  function go(to: Page) {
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
    fingerEnabled = localStorage.getItem("kanken.finger") === "true";
    fetch("/catalog.json")
      .then((r) => r.json())
      .then((data) => (index = makeIndex(data)))
      .catch(() => (error = "Không tải được dữ liệu. Hãy thử tải lại trang."));
    const timer = setInterval(() => (now = new Date()), 10000);
    return () => clearInterval(timer);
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
      if (persist(begin(next, plan(index, next, new Date()).exercises)))
        enterSession();
    }
  }
  function save(answers: boolean[]) {
    const next = submit(p!, answers, new Date());
    if (persist(next)) go(next.queue.length ? "practice" : "done");
  }
  function start() {
    if (!p || !planned) return;
    if (!p.queue.length) {
      if (!persist(begin(p, planned.exercises))) return;
      attempts = [];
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
    <main>
      <header>
        {#if page === "goal" || (page === "grade" && p)}
          <button
            onclick={() => {
              if (page === "goal") go("grade");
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
                <input type="checkbox" bind:checked={draft.revisit} />Ôn cả chữ
                lớp dưới trong buổi đầu
              </label>
            {/if}
            <div class="guide">
              <b>Cách luyện viết</b>
              <p>
                Đọc gợi ý, viết từ trí nhớ rồi so với đáp án. Bạn tự đánh giá
                từng chữ là “Nhớ” (○) hoặc “Không nhớ” (×).
              </p>
            </div>
            <button class="primary" disabled={!index} onclick={configure}>
              {!index ? "Đang tải…" : p ? "Lưu thay đổi" : "Bắt đầu luyện viết"}
              <ArrowRight size={19} />
            </button>
          {:else if p && planned}
            <div class="step">
              Lớp {p.settings.grade} · {p.settings.budget} chữ mới mỗi ngày
            </div>
            <h1>{p.queue.length ? "Tiếp tục buổi học" : "Hôm nay"}</h1>
            {#if p.queue.length}
              <p>
                Bạn đã hoàn thành {results.length} bài. Còn {p.queue.length} bài trong
                buổi học này.
              </p>
            {:else}
              <p>
                {planned.counts.reviews} chữ cần ôn · {planned.counts.new} chữ mới
              </p>
              <h2>Chế độ luyện viết</h2>
              <div class="choices">
                {#each Object.entries(modes) as [mode, title]}<button
                    aria-pressed={p.settings.mode === mode}
                    onclick={() => changeMode(mode as Mode)}
                  >
                    {title}
                  </button>{/each}
              </div>
              <p class="info">
                {p.settings.mode === "mixed"
                  ? "Ưu tiên từ ghép khi có đủ chữ phù hợp, sau đó luyện từng chữ."
                  : p.settings.mode === "compound"
                    ? "Mỗi từ ghép có tối đa một chữ mới. Các chữ còn lại phải đến hạn ôn."
                    : "Viết và tự chấm từng chữ một."}
              </p>
            {/if}
            {#if p.queue.length || planned.exercises.length}
              <button class="primary" onclick={start}>
                {p.queue.length ? "Tiếp tục" : "Bắt đầu luyện viết"}
                <ArrowRight size={19} />
              </button>
            {:else}
              {#if p.settings.mode === "compound"}
                <p>Chưa có từ ghép phù hợp.</p>
                <button class="primary" onclick={() => changeMode("mixed")}>
                  Chuyển sang kết hợp
                </button>
              {:else}
                <p>Bạn đã hoàn thành mục tiêu hôm nay.</p>
              {/if}
              {#if planned.upcoming}<div class="next">
                  <Clock3 size={17} />Lượt ôn tiếp theo · {planned.upcoming.toLocaleString(
                    "vi-VN",
                    {
                      hour: "2-digit",
                      minute: "2-digit",
                      day: "numeric",
                      month: "numeric",
                    },
                  )}
                </div>{/if}
            {/if}
            <button
              class="settings"
              onclick={() => {
                draft = { ...p!.settings };
                go("grade");
              }}
            >
              <SlidersHorizontal size={17} />Điều chỉnh mục tiêu
            </button>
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
      {@render backButton()}
      <button aria-label="Tạm dừng" onclick={() => go("home")}>
        <X size={22} />
      </button>
      <progress value={results.length} max={results.length + p.queue.length}
      ></progress>
      <span>{results.length + 1} / {results.length + p.queue.length}</span>
    </header>
    {#key p.events.length}
      <Practice
        attempt={active}
        task={p.queue[0]}
        {index}
        {save}
        {fingerEnabled}
        {toggle}
      />
    {/key}
  </div>
{:else if page === "done" && index}
  <section class="form summary">
    <header>{@render backButton()}{@render brand()}</header>
    <div class="step">
      <Check size={19} />Đã hoàn thành {results.length} bài
    </div>
    <h1>Bạn nhớ {outcomes.length - missed.length}/{outcomes.length} chữ</h1>
    {#if missed.length}
      <h2><RotateCcw size={17} />Chữ cần ôn lại</h2>
      {#each missed as row}
        {@const c = index.chars.get(row.id)!}
        <details>
          <summary>
            <strong lang="ja">{c.id}</strong>{c.hv}
            <ChevronRight size={18} />
          </summary>
          <p>{c.meaning}</p>
          <p lang="ja">{c.example} · {c.reading}<br />{c.on}　{c.kun}</p>
        </details>
      {/each}
    {:else}<p>Bạn đã nhớ tất cả các chữ trong buổi học này.</p>{/if}
    <button class="primary" onclick={() => go("home")}>
      Về hôm nay <ArrowRight size={18} />
    </button>
  </section>
{/if}
