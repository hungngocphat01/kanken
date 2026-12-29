<script lang="ts">
  import type { Snippet } from "svelte";
  import Pad from "./Pad.svelte";
  import type { InkTool, Stroke } from "./ink";
  import { takeInkUndo, type InkHistory } from "./ink-history";

  let {
    cells,
    cell,
    history = $bindable(),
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
    history: InkHistory;
    tool: InkTool;
    nib: number;
    smoothing: number;
    fingerEnabled: boolean;
    paper?: boolean;
  } = $props();

  let pads: Pad[] = [];

  export function undo(index?: number) {
    for (const [cell, count] of takeInkUndo(history, index)) {
      pads[cell].undo(count);
    }
  }

  export function clear(index?: number) {
    if (index === undefined) {
      pads.forEach((pad) => pad.clear());
      history.lifts = [];
      return;
    }
    pads[index].clear();
    history.lifts = history.lifts.filter((lift) => lift.cell !== index);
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
      changed={(at) => {
        history.lifts.push({ cell: i, at });
        history.groupNext = true;
      }}
    />
  {/snippet}
  {@render cell(i, pad)}
{/each}
