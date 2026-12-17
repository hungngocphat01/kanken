<script lang="ts">
  import { getLocale } from "./i18n/context.svelte";
  import { studyAnalytics } from "./analytics";
  import type { Progress } from "./study";

  let { progress, now }: { progress: Progress; now: Date } = $props();
  const locale = getLocale();
  let m = $derived(locale.messages);
  let f = $derived(locale.format);
  let duration = $state<7 | 30>(7);
  let data = $derived(studyAnalytics(progress, now, duration));
  let date = $derived(
    new Intl.DateTimeFormat(locale.language, {
      month: "short",
      day: "numeric",
    }),
  );
  let weekday = $derived(
    new Intl.DateTimeFormat(locale.language, {
      weekday: "short",
    }),
  );
  let reviewed = $derived(
    data.days.reduce((sum, day) => sum + day.reviewed, 0),
  );
  let remembered = $derived(
    data.days.reduce((sum, day) => sum + day.remembered, 0),
  );
  let learningPeak = $derived(
    Math.max(1, ...data.days.flatMap((day) => [day.introduced, day.graduated])),
  );
  let forecastPeak = $derived(
    Math.max(1, data.dueNow, ...data.forecast.map((day) => day.count)),
  );
  let anyStudy = $derived(
    data.days.some((day) => day.introduced || day.graduated || day.reviewed),
  );

  type Column = {
    label: string;
    tick: string;
    values: (number | null)[];
    detail?: string;
  };
  let historyLabels = $derived(
    data.days.map(({ date: day }, i) => ({
      label: date.format(day),
      tick:
        duration === 7 || i % 5 === 0 || i === duration - 1
          ? date.format(day)
          : "",
    })),
  );
  let activity = $derived(
    data.days.map((day, i) => ({
      ...historyLabels[i],
      values: [day.introduced, day.graduated],
    })),
  );
  let recall = $derived(
    data.days.map((day, i) => ({
      ...historyLabels[i],
      values: [day.reviewed ? day.remembered / day.reviewed : null],
      detail: day.reviewed
        ? f.fraction(day.remembered, day.reviewed)
        : undefined,
    })),
  );
  let upcoming = $derived([
    { label: m.dueNow, tick: m.dueNow, values: [data.dueNow] },
    ...data.forecast.map((day, i) => ({
      label: i ? date.format(day.date) : m.laterToday,
      tick: i ? weekday.format(day.date) : m.today,
      values: [day.count],
    })),
  ]);
</script>

{#snippet chart(
  columns: Column[],
  labels: string[],
  ceiling: number,
  variant: "activity" | "recall" | "forecast",
)}
  <div class="plot" aria-hidden="true">
    <div class="scale">
      <span>
        {variant === "recall" ? f.percent(ceiling) : f.number(ceiling)}
      </span>
      <span>{f.number(0)}</span>
    </div>
    <div class="chart-overflow">
      <div
        class="chart"
        class:long={columns.length > 9}
        class:activity={variant === "activity"}
        class:recall={variant === "recall"}
        class:forecast={variant === "forecast"}
        style:--columns={columns.length}
      >
        {#each columns as column}
          <div
            class="column"
            title={`${column.label} · ${column.values
              .map((value) =>
                value === null
                  ? m.analyticsNoReviews
                  : variant === "recall"
                    ? `${f.percent(value)} (${column.detail})`
                    : f.number(value),
              )
              .join(" / ")}`}
          >
            <div class="bars">
              {#each column.values as value}
                {#if value !== null}
                  <span
                    class="bar"
                    class:zero={value === 0 && variant === "recall"}
                    style:--height={`${(100 * value) / ceiling}%`}
                  ></span>
                {/if}
              {/each}
            </div>
            <span class="tick">{column.tick}</span>
          </div>
        {/each}
      </div>
    </div>
  </div>
  <details class="chart-data">
    <summary>{m.analyticsData}</summary>
    <div class="chart-overflow">
      <table>
        <thead>
          <tr>
            <th scope="col">{m.analyticsDate}</th>
            {#each labels as label}<th scope="col">{label}</th>{/each}
          </tr>
        </thead>
        <tbody>
          {#each columns as column}
            <tr>
              <th scope="row">{column.label}</th>
              {#each column.values as value}
                <td>
                  {#if value === null}{m.analyticsNoReviews}
                  {:else if variant === "recall"}{f.percent(value)} · {column.detail}
                  {:else}{f.number(value)}
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </details>
{/snippet}

<div class="page-heading">
  <h1 tabindex="-1">{m.analytics}</h1>
  <div class="segmented range" role="group" aria-label={m.analyticsRange}>
    {#each [7, 30] as const as days}
      <button
        class="button"
        type="button"
        aria-pressed={duration === days}
        onclick={() => (duration = days)}
      >
        {m.analyticsDays(days)}
      </button>
    {/each}
  </div>
</div>

<section class="panel analytics-card">
  <h2>{m.analyticsProgress}</h2>
  {#if anyStudy}
    <div class="legend">
      <span>{m.analyticsIntroduced}</span><span>{m.analyticsGraduated}</span>
    </div>
    {@render chart(
      activity,
      [m.analyticsIntroduced, m.analyticsGraduated],
      learningPeak,
      "activity",
    )}
  {:else}
    <p>{m.analyticsEmpty}</p>
  {/if}
</section>

<section class="panel analytics-card">
  <h2>{m.analyticsRecall}</h2>
  <p>{m.analyticsRecallHelp}</p>
  {#if reviewed}
    <p class="stat">
      <strong>{f.percent(remembered / reviewed)}</strong> · {f.fraction(
        remembered,
        reviewed,
      )}
    </p>
    {@render chart(recall, [m.analyticsRecall], 1, "recall")}
  {:else}
    <p>{m.analyticsNoReviews}</p>
  {/if}
</section>

<section class="panel analytics-card">
  <h2>{m.analyticsForecast}</h2>
  <p>{m.analyticsForecastHelp}</p>
  {@render chart(upcoming, [m.analyticsScheduled], forecastPeak, "forecast")}
</section>

<style>
  .range {
    justify-self: start;
  }
  .analytics-card {
    padding: clamp(12px, 4vw, 20px);
    min-width: 0;
    display: grid;
    gap: 10px;
  }
  .analytics-card p,
  .legend,
  .chart-data {
    font-size: 0.85rem;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 14px;
  }
  .legend span::before {
    content: "";
    display: inline-block;
    width: 0.65em;
    height: 0.65em;
    margin-inline-end: 0.4em;
    background: var(--ochre);
  }
  .legend span + span::before {
    background: var(--accent);
  }
  .stat strong {
    color: var(--accent);
    font-size: 1.15rem;
  }
  .chart-overflow {
    overflow-x: auto;
  }
  .plot {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 5px;
  }
  .scale {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: end;
    height: 108px;
    color: var(--muted);
    font-size: 0.72rem;
    font-variant-numeric: tabular-nums;
  }
  .chart {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(36px, 1fr));
    min-width: calc(var(--columns) * 36px);
  }
  .chart.forecast {
    grid-template-columns: repeat(var(--columns), minmax(30px, 1fr));
    min-width: calc(var(--columns) * 30px);
  }
  .chart.long {
    grid-template-columns: repeat(var(--columns), minmax(6px, 1fr));
    min-width: calc(var(--columns) * 6px);
  }
  .bars {
    height: 108px;
    display: flex;
    align-items: end;
    justify-content: center;
    gap: 2px;
    border-bottom: 1px solid var(--line-strong);
    background: repeating-linear-gradient(
      to top,
      transparent 0 calc(25% - 1px),
      var(--line) calc(25% - 1px) 25%
    );
  }
  .bar {
    width: min(30%, 18px);
    height: var(--height);
    background: var(--accent);
    border-radius: 3px 3px 0 0;
  }
  .activity .bar:first-child {
    background: var(--ochre);
  }
  .forecast .column:first-child .bar {
    background: var(--danger);
  }
  .bar.zero {
    min-height: 2px;
  }
  .tick {
    display: block;
    padding: 3px 1px;
    line-height: 1.2;
    text-align: center;
    color: var(--muted);
    font-size: 0.68rem;
  }
  .long .tick {
    position: relative;
    left: 50%;
    width: max-content;
    transform: translateX(-50%);
  }
  .long .column:first-child .tick {
    left: 0;
    transform: none;
  }
  .long .column:last-child .tick {
    left: 100%;
    transform: translateX(-100%);
  }
  .chart-data summary {
    color: var(--accent);
    width: fit-content;
    cursor: pointer;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-block-start: 5px;
    font-variant-numeric: tabular-nums;
  }
  th,
  td {
    text-align: start;
    padding: 5px;
    border-bottom: 1px solid var(--line);
  }
</style>
