<script lang="ts">
  import { INK_TOOLS, type InkTool } from "./ink";
  import { getLocale } from "./i18n/context.svelte";
  import RangeField from "./RangeField.svelte";

  const locale = getLocale();
  let m = $derived(locale.messages);
  let {
    tool = $bindable(),
    smoothing = $bindable(),
    nib = $bindable(),
  }: { tool: InkTool; smoothing: number; nib: number } = $props();
</script>

<label class="field">
  <span>{m.penType}</span>
  <select
    name="pen-type"
    bind:value={tool}
    onchange={(event) =>
      localStorage.setItem("kanken.inkTool", event.currentTarget.value)}
  >
    {#each INK_TOOLS as value (value)}
      <option {value}>{m.tools[value]}</option>
    {/each}
  </select>
</label>
<RangeField
  label={m.smoothing}
  name="smoothing"
  display={locale.format.percent(smoothing / 100)}
  min={0}
  max={100}
  bind:value={smoothing}
  onchange={() => localStorage.setItem("kanken.smoothing", String(smoothing))}
/>
<RangeField
  label={m.nib}
  name="nib"
  display={locale.format.number(nib)}
  min={3}
  max={22}
  bind:value={nib}
  onchange={() => localStorage.setItem("kanken.nib", String(nib))}
/>
