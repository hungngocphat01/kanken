<script lang="ts">
  import { onMount, tick } from "svelte";
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import Check from "@lucide/svelte/icons/check";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import ChartColumn from "@lucide/svelte/icons/chart-column";
  import X from "@lucide/svelte/icons/x";
  import Plus from "@lucide/svelte/icons/plus";
  import Clock3 from "@lucide/svelte/icons/clock-3";
  import AppBar from "$lib/AppBar.svelte";
  import Analytics from "$lib/Analytics.svelte";
  import Brand from "$lib/Brand.svelte";
  import IconButton from "$lib/IconButton.svelte";
  import Dialog from "$lib/Dialog.svelte";
  import { getLocale } from "$lib/i18n/context.svelte";
  import { timeLeft } from "$lib/i18n";
  import PencilLine from "@lucide/svelte/icons/pencil-line";
  import { Attempt } from "$lib/attempt.svelte";
  import Info from "@lucide/svelte/icons/info";
  import Worksheet from "$lib/Worksheet.svelte";
  import { drawPracticeItem } from "$lib/worksheet";
  import PenLine from "@lucide/svelte/icons/pen-line";
  import NotebookPen from "@lucide/svelte/icons/notebook-pen";
  import Practice from "$lib/Practice.svelte";
  import { INK_TOOLS, type InkTool } from "$lib/ink";
  import {
    makeIndex,
    addExtra,
    type Answer,
    begin,
    plan,
    submit,
    reopen,
    nextLearning,
    resumeLearning,
    graduatedToday,
    sessionCounts,
    type Index,
    type Progress,
    type Settings,
  } from "$lib/study";
  import { revisionGrades, type Mode } from "$lib/retrieve";
  import {
    connectProgress,
    type Snapshot,
    type SyncStatus,
    type SyncError,
  } from "$lib/snapshot";
  import type { PageData } from "./$types";
  let { data }: { data: PageData } = $props();
  let sync: ReturnType<typeof connectProgress>;
  let syncStatus = $state<SyncStatus>("synced");
  let conflict = $state<{ localAt: string; cloud: Snapshot }>();
  let syncError = $state<SyncError>("server");
  let exiting = $state(false);
  type Page =
    | "grade"
    | "goal"
    | "home"
    | "practice"
    | "waiting"
    | "done"
    | "analytics"
    | "todayPractice";
  const samples = [
    "山 川 日",
    "春 海 時",
    "物 旅 意",
    "機 選 愛",
    "経 質 識",
    "権 論 優",
  ];
  const locale = getLocale();
  let dateTime = $derived(
    new Intl.DateTimeFormat(locale.language, {
      dateStyle: "medium",
      timeStyle: "short",
    }),
  );
  let m = $derived(locale.messages);
  let f = $derived(locale.format);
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
  let worksheetOpener: HTMLButtonElement;

  function closeWorksheet() {
    sheet = "";
    tick().then(() => worksheetOpener?.focus({ preventScroll: true }));
  }
  let nib = $state(10);
  let tool = $state<InkTool>("pen");
  let smoothing = $state(72);
  let padSize = $state(90);
  let showLabels = $state(false);
  let labelTimer: number;
  function explainTools() {
    window.clearTimeout(labelTimer);
    showLabels = true;
    labelTimer = window.setTimeout(() => (showLabels = false), 2000);
  }
  let overlay = $state(false),
    fingerEnabled = $state(false);
  let page = $state<Page>("grade"),
    draft = $state({ ...defaults });
  let index = $state.raw<Index>();
  let p = $state.raw<Progress>();
  let now = $state(new Date());
  let todayDate = $derived(
    new Intl.DateTimeFormat(locale.language, {
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(now),
  );
  let error = $state<"profileError" | "catalogError" | "logoutBlocked" | "">(
    "",
  );
  let planned = $derived(
    index && p && page === "home" ? plan(index, p, now) : null,
  );
  let waitingUntil = $derived(page === "waiting" && p ? nextLearning(p) : null);
  let counts = $derived(
    p && (page === "practice" || page === "waiting" || page === "done")
      ? sessionCounts(p)
      : null,
  );
  let todayPractice = $derived(
    page === "todayPractice" && p ? graduatedToday(p, now) : [],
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
    const task = p!.queue[0];
    if (!task) {
      go(nextLearning(p!) ? "waiting" : "done");
      return;
    }
    const saved = active?.task;
    if (
      saved?.word !== task.word ||
      saved?.retry !== task.retry ||
      saved?.ids.join("") !== task.ids.join("")
    ) {
      const drafts = attempts.slice(0, results.length);
      const attempt = new Attempt(task);
      attempt.revealed = !!(p!.practicing || p!.partial?.length);
      drafts[results.length] = attempt;
      attempts = drafts;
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
    if (persist(reopen(p))) enterSession();
  }
  let answers = $derived(
    results.flatMap((e) => e.ids.map((id, i) => ({ id, ok: e.answers[i] }))),
  );
  let outcomes = $derived.by(() => {
    const first = new Map<string, (typeof answers)[number]>();
    for (const answer of answers) {
      if (!first.has(answer.id)) first.set(answer.id, answer);
    }
    return [...first.values()];
  });
  let missed = $derived(outcomes.filter((x) => x.ok === false));
  let graded = $derived(
    outcomes.filter((x) => typeof x.ok === "boolean").length,
  );
  let buried = $derived(answers.filter((x) => x.ok === "bury").length);
  let mastered = $derived(answers.filter((x) => x.ok === "mastered").length);
  let setup = $derived(page === "grade" || page === "goal" || page === "home");
  function go(to: Page) {
    if (to !== "practice") showLabels = false;
    const changed = page !== to;
    page = to;
    now = new Date();
    tick().then(() => {
      window.scrollTo(0, 0);
      if (changed)
        document
          .querySelector<HTMLElement>("#main-content h1")
          ?.focus({ preventScroll: true });
    });
  }
  function loadProgress(progress: Progress | null) {
    sheet = "";
    attempts = [];
    p = progress ?? undefined;
    draft = { ...defaults, ...p?.settings };
    go(p ? "home" : "grade");
  }

  function reconnect() {
    if (page === "home") void sync?.refresh();
    else void sync?.flush();
  }

  async function logout() {
    if (!sync || exiting) return;
    exiting = true;
    try {
      if (!(await sync.flush())) {
        error = "logoutBlocked";
        return;
      }
      const response = await fetch("/logout", {
        method: "POST",
        headers: { "x-kanken-account": data.user.id },
      });
      if (!response.ok) throw Error("Sign out failed");
      location.assign("/login");
    } catch {
      error = "logoutBlocked";
    } finally {
      exiting = false;
    }
  }

  onMount(() => {
    try {
      sync = connectProgress(
        data.user.id,
        data.snapshot,
        loadProgress,
        (value, state, failure) => {
          syncStatus = value;
          conflict = state;
          if (failure) syncError = failure;
        },
      );
      loadProgress(sync.progress);
      void sync.flush();
      ready = true;
    } catch {
      error = "profileError";
      return;
    }
    window.addEventListener("online", reconnect);
    window.addEventListener("focus", reconnect);
    nib = Number(localStorage.getItem("kanken.nib") ?? 10);
    const savedTool = localStorage.getItem("kanken.inkTool");
    if (savedTool && INK_TOOLS.includes(savedTool as InkTool))
      tool = savedTool as InkTool;
    smoothing = Number(localStorage.getItem("kanken.smoothing") ?? 72);
    padSize = Number(localStorage.getItem("kanken.padSize") ?? 90);
    overlay = localStorage.getItem("kanken.overlay") === "true";
    fingerEnabled = localStorage.getItem("kanken.finger") === "true";
    fetch("/catalog.json")
      .then((r) => r.json())
      .then((data) => (index = makeIndex(data)))
      .catch(() => (error = "catalogError"));
    const timer = setInterval(() => {
      const date = new Date();
      if (!waitingUntil && +date - +now < 10000) return;
      now = date;
      if (p && waitingUntil && waitingUntil <= now) {
        const next = resumeLearning(p, now);
        if (next !== p && persist(next)) enterSession();
      }
    }, 1000);
    return () => {
      window.removeEventListener("online", reconnect);
      window.removeEventListener("focus", reconnect);
      clearInterval(timer);
      window.clearTimeout(labelTimer);
    };
  });
  function persist(next: Progress) {
    if (exiting || !sync.save(next)) return false;
    p = next;
    error = "";
    return true;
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
    const date = new Date();
    const next = resumeLearning(submit(p!, answers, date), date);
    if (persist(next)) enterSession();
  }
  function start() {
    if (!p || !planned) return;
    if (!p.queue.length) {
      if (planned.exercises.length) {
        const next = resumeLearning(begin(p, planned.exercises), new Date());
        if (!persist(next)) return;
        attempts = [];
        explainTools();
      } else if (planned.nextLearning) {
        const next = resumeLearning(p, new Date());
        if (next !== p && !persist(next)) return;
      }
    }
    enterSession();
  }
  function changeMode(mode: Mode) {
    if (p) persist({ ...p, settings: { ...p.settings, mode } });
  }
  function editOptions() {
    if (!p) return;
    draft = { ...p.settings };
    go("goal");
  }
  function toggle() {
    fingerEnabled = !fingerEnabled;
    localStorage.setItem("kanken.finger", String(fingerEnabled));
  }
</script>

{#snippet counters()}
  {#if counts}
    <div class="session-counters" role="group" aria-label={m.sessionProgress}>
      {#each ([["new", m.counterNew], ["learning", m.counterLearning], ["review", m.counterReview]] as const) as [kind, label]}
        <span class={kind} title={label}>
          <span class="sr-only">{label} </span>{f.number(counts[kind])}
        </span>
      {/each}
    </div>
  {/if}
{/snippet}

{#snippet openSheet(id: string)}
  <button
    type="button"
    class="button result-practice"
    onclick={(event) => {
      worksheetOpener = event.currentTarget;
      sheet = id;
    }}
  >
    <PenLine size={16} aria-hidden="true" />{m.worksheetFor}
  </button>
{/snippet}

{#if error}<div class="notice error" role="alert">{m[error]}</div>{/if}
{#if conflict}
  <section class="notice panel sync-notice" aria-label={m.syncLabel}>
    <h2>{m.conflict}</h2>
    <p>{m.localCopy} · {dateTime.format(new Date(conflict.localAt))}</p>
    <p>
      {m.cloudCopy} · {conflict.cloud.updatedAt
        ? dateTime.format(new Date(conflict.cloud.updatedAt))
        : m.noData}
    </p>
    <div class="dialog-actions">
      <button class="button secondary" onclick={() => sync.resolve("cloud")}>
        {m.keepCloud}
      </button>
      <button class="button primary" onclick={() => sync.resolve("local")}>
        {m.keepLocal}
      </button>
    </div>
  </section>
{:else if syncStatus === "uploading"}
  <progress class="sync-progress" aria-label={m.syncLabel}></progress>
{:else if syncStatus !== "synced" && (page !== "practice" || syncStatus !== "pending")}
  <div class="notice sync-notice">
    <span role="status">
      {syncStatus === "pending"
        ? m.pending
        : syncStatus === "reauth"
          ? m.reauth
          : m.syncErrors[syncError]}
    </span>
    {#if syncStatus === "reauth"}
      <a href="/login" data-sveltekit-reload>{m.login}</a>
    {:else if syncStatus === "error"}
      <button
        class="button secondary"
        onclick={() =>
          syncError === "anotherTab" ? location.reload() : reconnect()}
      >
        {m.retry}
      </button>
    {/if}
  </div>
{/if}
{#if !ready}
  <main class="loading" id="main-content" tabindex="-1" aria-busy="true">
    <Brand />
  </main>
{:else if setup}
  <div class="shell">
    <AppBar username={data.user.username} {logout}
      options={page === "home" && p ? editOptions : undefined}
    />
    <main class="page-container" id="main-content" tabindex="-1">
      {#if page === "goal" || (page === "grade" && p)}
        <button
          type="button"
          class="button page-back"
          onclick={() => go(p ? "home" : "grade")}
        >
          <ArrowLeft size={17} aria-hidden="true" />{m.back}
        </button>
      {/if}
      {#key page}
        {#if page === "grade"}
          <section class="page-stack">
            <div class="page-heading">
              <div class="step-track" aria-hidden="true">
                <span class="active"></span><span></span>
              </div>
              <p class="eyebrow">{m.setupStep(1)}</p>
              <h1 tabindex="-1">{m.gradeTitle}</h1>
              <p>{m.gradeIntro}</p>
            </div>
            <div class="grade-grid" role="group" aria-label={m.startGrade}>
              {#each samples as sample, i (sample)}
                <button
                  type="button"
                  class="button grade-option"
                  aria-pressed={draft.grade === i + 1}
                  onclick={() => (draft.grade = i + 1)}
                >
                  <b>{m.grade(i + 1)}</b><span lang="ja">{sample}</span>
                  {#if draft.grade === i + 1}<Check
                      class="choice-check"
                      size={17}
                      aria-hidden="true"
                    />{/if}
                </button>
              {/each}
            </div>
            <div class="page-actions">
              <button
                type="button"
                class="button primary"
                onclick={() => go("goal")}
              >
                {m.next}<ArrowRight size={18} aria-hidden="true" />
              </button>
              <p class="fine-print">{m.gradeNote}</p>
            </div>
          </section>
        {:else if page === "goal"}
          <section class="page-stack">
            <div class="page-heading">
              {#if !p}
                <div class="step-track" aria-hidden="true">
                  <span class="active"></span><span class="active"></span>
                </div>
                <p class="eyebrow">{m.setupStep(2)}</p>
              {/if}
              <h1 tabindex="-1">{p ? m.settings : m.rhythm}</h1>
              {#if !p}<p>{m.rhythmIntro(draft.grade)}</p>{/if}
            </div>
            <form
              class="page-stack"
              onsubmit={(event) => {
                event.preventDefault();
                configure();
              }}
            >
              <div class="panel form-panel">
                {#if p}
                  <label class="field">
                    <span>{m.mode}</span>
                    <select name="mode" bind:value={draft.mode}>
                      {#each Object.entries(m.modes) as [mode, title] (mode)}
                        <option value={mode}>{title}</option>
                      {/each}
                    </select>
                  </label>
                  <label class="field">
                    <span>{m.startGrade}</span>
                    <select name="grade" bind:value={draft.grade}>
                      {#each samples as sample, i (sample)}
                        <option value={i + 1}>
                          {m.grade(i + 1)} · {sample}
                        </option>
                      {/each}
                    </select>
                  </label>
                  <label class="field">
                    <span>{m.dailyBudget}</span>
                    <input
                      name="budget"
                      type="number"
                      inputmode="numeric"
                      autocomplete="off"
                      min="0"
                      max="1026"
                      required
                      aria-describedby="budget-note"
                      bind:value={draft.budget}
                    />
                  </label>
                  <p class="fine-print" id="budget-note">{m.budgetNote}</p>
                {:else}
                  {@const lowerGrades = revisionGrades(draft.grade)}
                  <fieldset class="field">
                    <legend>{m.dailyBudget}</legend>
                    <div class="choice-grid">
                      {#each [5, 10, 15, 20] as n (n)}
                        <button
                          type="button"
                          class="button choice"
                          aria-pressed={draft.budget === n}
                          onclick={() => (draft.budget = n)}
                        >
                          {f.number(n)}
                        </button>
                      {/each}
                    </div>
                  </fieldset>
                  {#if lowerGrades.length}
                    <label class="checkbox-field">
                      <input
                        name="revisit"
                        type="checkbox"
                        bind:checked={draft.revisit}
                      />
                      <span>{m.revisit(lowerGrades)}</span>
                    </label>
                  {/if}
                {/if}
              </div>
              {#if !p}
                <div class="study-tip">
                  <PencilLine size={20} aria-hidden="true" />
                  <div>
                    <h2>{m.how}</h2>
                    <p>{m.howText}</p>
                  </div>
                </div>
              {/if}
              <div class="page-actions">
                <button class="button primary" disabled={!index}>
                  {!index ? m.loading : p ? m.save : m.start}
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              </div>
            </form>
          </section>
        {:else if p && planned}
          {@const readyToStudy =
            p.queue.length > 0 ||
            !!planned.nextLearning ||
            planned.exercises.length > 0}
          {@const noPair =
            !readyToStudy &&
            p.settings.mode === "compound" &&
            (planned.remaining.length > 0 ||
              Object.keys(planned.selected).length > 0)}
          {@const target = p.settings.budget + planned.extra}
          <section class="page-stack today">
            <div class="page-heading today-heading">
              <p class="today-date">{todayDate}</p>
              <h1 tabindex="-1">{m.today}</h1>
            </div>
            <div class="panel today-card">
              <div class="today-hero">
                <h2 class="today-headline">
                  {#if !readyToStudy && !noPair}<Check
                      size={22}
                      aria-hidden="true"
                    />{/if}
                  {#if p.queue.length}{m.remaining(p.queue.length)}
                  {:else if planned.exercises.length}
                    {#if planned.counts.reviews}{m.due(planned.counts.reviews)}
                    {:else}{m.newCards(planned.counts.new)}{/if}
                  {:else if planned.nextLearning}
                    {planned.nextLearning <= now
                      ? m.dueNow
                      : m.upcoming(timeLeft(planned.nextLearning, now, m))}
                  {:else if noPair}{m.noPair}
                  {:else}{m.dailyDone}{/if}
                </h2>
                {#if readyToStudy}
                  <button type="button" class="button primary" onclick={start}>
                    {p.queue.length || !planned.exercises.length ? m.next : m.start}<ArrowRight
                      size={18}
                      aria-hidden="true"
                    />
                  </button>
                {:else if noPair}
                  <button
                    type="button"
                    class="button primary"
                    onclick={() => changeMode("mixed")}
                  >
                    {m.switchMixed}
                  </button>
                {/if}
              </div>
              {#if target || planned.learning || planned.graduated.length || (planned.upcoming && (planned.exercises.length > 0 || !planned.nextLearning))}
                <div class="today-summary">
                  {#if target}
                    <div class="daily-progress">
                      <p id="daily-progress-label">
                        {m.dailyProgress(planned.today, target)}
                      </p>
                      <progress
                        aria-labelledby="daily-progress-label"
                        value={planned.today}
                        max={target}
                      ></progress>
                    </div>
                  {/if}
                  {#if planned.learning || planned.graduated.length}
                    <p class="today-meta">
                      <span>{m.learningCount(planned.learning)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{m.graduatedCount(planned.graduated.length)}</span>
                    </p>
                  {/if}
                  {#if planned.upcoming && (planned.exercises.length > 0 || !planned.nextLearning)}
                    <p class="next-review">
                      <Clock3 size={16} aria-hidden="true" />
                      <span>{m.upcoming(timeLeft(planned.upcoming, now, m))}</span>
                    </p>
                  {/if}
                </div>
              {/if}
            </div>
            <div class="panel today-list">
              {#if planned.graduated.length}
                <button
                  type="button"
                  class="button today-row"
                  onclick={() => go("todayPractice")}
                >
                  <PenLine size={18} aria-hidden="true" />
                  <span class="today-row-label">{m.practiceToday}</span>
                  <ChevronRight class="today-row-chevron" size={17} aria-hidden="true" />
                </button>
              {/if}
              {#if index}
                <button
                  type="button"
                  class="button today-row"
                  onclick={(event) => {
                    worksheetOpener = event.currentTarget;
                    const first =
                      planned.graduated[0] ??
                      drawPracticeItem(index!, "", "char")?.text ??
                      "学";
                    sheet = first;
                  }}
                >
                  <NotebookPen size={18} aria-hidden="true" />
                  <span class="today-row-label">{m.freePractice}</span>
                  <ChevronRight class="today-row-chevron" size={17} aria-hidden="true" />
                </button>
              {/if}
              <button
                type="button"
                class="button today-row"
                onclick={() => {
                  extra = 5;
                  dialog?.showModal();
                }}
              >
                <Plus size={18} aria-hidden="true" />
                <span class="today-row-label">{m.extra}</span>
                <ChevronRight class="today-row-chevron" size={17} aria-hidden="true" />
              </button>
              <button
                type="button"
                class="button today-row"
                onclick={() => go("analytics")}
              >
                <ChartColumn size={18} aria-hidden="true" />
                <span class="today-row-label">{m.analytics}</span>
                <ChevronRight class="today-row-chevron" size={17} aria-hidden="true" />
              </button>
            </div>
          </section>
          <Dialog title={m.extra} bind:element={dialog}>
            <form
              class="form-panel"
              onsubmit={(event) => {
                event.preventDefault();
                increase();
              }}
            >
              <p>{m.extraNote(p.settings.budget)}</p>
              {#if p.queue.length}<p>{m.extraPending}</p>{/if}
              <label class="field">
                <span>{m.extraCount}</span>
                <input
                  name="extra"
                  type="number"
                  required
                  min="1"
                  max="1026"
                  inputmode="numeric"
                  autocomplete="off"
                  bind:value={extra}
                />
              </label>
              <div class="dialog-actions">
                <button
                  class="button"
                  type="button"
                  onclick={() => dialog?.close()}
                >
                  {m.cancel}
                </button>
                <button class="button primary">{m.add}</button>
              </div>
            </form>
          </Dialog>
        {:else}
          <p role="status">{m.loading}</p>
        {/if}
      {/key}
    </main>
  </div>
{:else if page === "practice" && p && index}
  <main class="workspace" id="main-content" tabindex="-1">
    <header class="session-bar">
      <IconButton label={m.pause} onclick={() => go("home")}>
        <X size={22} />
      </IconButton>
      <progress
        aria-label={m.sessionProgress}
        value={results.length}
        max={results.length + p.queue.length}
      ></progress>
      {@render counters()}
      <IconButton label={m.showTools} onclick={explainTools}>
        <Info size={21} />
      </IconButton>
    </header>
    {#key p.events.length}
      <Practice
        attempt={active}
        {showLabels}
        bind:tool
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
  </main>
{:else if page === "waiting" && waitingUntil}
  <main class="page-container summary" id="main-content" tabindex="-1">
    <section class="page-stack">
      <header class="summary-bar">
        <IconButton label={m.previous} disabled={!canBack} onclick={previous}>
          <ArrowLeft size={22} />
        </IconButton>
        <Brand />
      </header>
      <div class="page-heading">
        {@render counters()}
        <h1 tabindex="-1">{m.learningPause}</h1>
        <p>{m.upcoming(timeLeft(waitingUntil, now, m))}</p>
      </div>
      <div class="page-actions">
        <button type="button" class="button secondary" onclick={() => go("home")}>
          {m.goHome}
        </button>
      </div>
    </section>
  </main>
{:else if page === "analytics" && p}
  <main class="page-container" id="main-content" tabindex="-1">
    <section class="page-stack">
      <header class="summary-bar">
        <IconButton label={m.goHome} onclick={() => go("home")}><ArrowLeft size={22} /></IconButton>
        <Brand />
      </header>
      <Analytics progress={p} {now} />
    </section>
  </main>
{:else if page === "todayPractice" && index}
  <main class="page-container summary" id="main-content" tabindex="-1" inert={!!sheet}>
    <section class="page-stack">
      <header class="summary-bar">
        <IconButton label={m.goHome} onclick={() => go("home")}><ArrowLeft size={22} /></IconButton>
        <Brand />
      </header>
      <div class="page-heading"><h1 tabindex="-1">{m.practiceToday}</h1></div>
      <div class="panel result-list">
        {#each todayPractice as id (id)}
          <div class="result-row">
            <div class="today-kanji-row">
              <strong class="result-kanji" lang="ja">{id}</strong>
              <span class="result-hv">{index.chars.get(id)?.hv}</span>
            </div>
            {@render openSheet(id)}
          </div>
        {/each}
      </div>
    </section>
  </main>
{:else if page === "done" && index}
  <main class="page-container summary" id="main-content" tabindex="-1">
    <section class="page-stack" inert={!!sheet}>
      <header class="summary-bar">
        <IconButton label={m.previous} disabled={!canBack} onclick={previous}>
          <ArrowLeft size={22} />
        </IconButton>
        <Brand />
      </header>
      <div class="page-heading results-heading">
        {@render counters()}
        <p class="eyebrow">
          <Check size={17} aria-hidden="true" />{m.finished(results.length)}
        </p>
        <h1 tabindex="-1">
          {graded ? m.score(graded - missed.length, graded) : m.sessionDone}
        </h1>
        {#if buried}<p>{m.summaryBury(buried)}</p>{/if}
        {#if mastered}<p>{m.summaryMastered(mastered)}</p>{/if}
      </div>
      {#each [false, true] as remembered (remembered)}
        {@const rows = outcomes.filter((o) => o.ok === remembered)}
        {#if rows.length}
          <section class="result-group">
            <h2>{remembered ? m.remembered : m.missed}</h2>
            <div class="panel result-list">
              {#each rows as row}
                {@const c = index.chars.get(row.id)!}
                <div class="result-row">
                  <details>
                    <summary>
                      <strong class="result-kanji" lang="ja">{c.id}</strong>
                      <span class="result-hv">{c.hv}</span>
                      <ChevronRight size={16} aria-hidden="true" />
                    </summary>
                    <div class="result-detail-body">
                      <p>{c.meaning}</p>
                      <p lang="ja">
                        {c.example} · {c.reading}<br />{c.on}　{c.kun}
                      </p>
                    </div>
                  </details>
                  {@render openSheet(c.id)}
                </div>
              {/each}
            </div>
          </section>
        {/if}
      {/each}
      <div class="page-actions">
        <button type="button" class="button primary" onclick={() => go("home")}>
          {m.goHome}<ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </section>
  </main>
{/if}
{#if sheet}
  <Worksheet
    character={sheet}
    {index}
    bind:tool
    bind:smoothing
    bind:nib
    {fingerEnabled}
    {toggle}
    close={closeWorksheet}
  />
{/if}
