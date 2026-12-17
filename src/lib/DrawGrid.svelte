<script lang="ts">
  import type { Snippet } from "svelte";
  import Pad from "./Pad.svelte";
  import type { InkTool, Stroke } from "./ink";

  let {
    cells,
    cell,
    order = $bindable(),
    tool,
    nib,
    smoothing,
    fingerEnabled,
    paper = false,
  }: {
    cells: {
      label: string;
      description?: string;
      strokes: Stroke[];
      guide?: string;
      locked?: boolean;
    }[];
    cell: Snippet<[number, Snippet]>;
    order: number[];
    tool: InkTool;
    nib: number;
    smoothing: number;
    fingerEnabled: boolean;
    paper?: boolean;
  } = $props();

  let pads: Pad[] = [];

  export function undo(index?: number) {
    const last =
      index === undefined ? order.length - 1 : order.lastIndexOf(index);
    if (last < 0) return;
    const [changed] = order.splice(last, 1);
    pads[changed].undo();
  }

  export function clear(index?: number) {
    if (index === undefined) {
      pads.forEach((pad) => pad.clear());
      order = [];
      return;
    }
    pads[index].clear();
    order = order.filter((changed) => changed !== index);
  }

  export function cancelFinger() {
    pads.forEach((pad) => pad.cancelFinger());
  }
</script>

{#each cells as state, i}
  {#snippet pad()}
    <Pad
      bind:this={pads[i]}
      {paper}
      {tool}
      {nib}
      {smoothing}
      {fingerEnabled}
      label={state.label}
      description={state.description}
      strokes={state.strokes}
      guide={state.guide}
      locked={state.locked ?? false}
      changed={() => order.push(i)}
    />
  {/snippet}
  {@render cell(i, pad)}
{/each}
