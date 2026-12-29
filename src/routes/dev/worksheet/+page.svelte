<script lang="ts">
  import { onMount } from "svelte";
  import Worksheet from "$lib/Worksheet.svelte";
  import { getLocale } from "$lib/i18n/context.svelte";
  import { makeIndex, type Index } from "$lib/study";
  import type { InkTool } from "$lib/ink";

  const character = "激";
  const locale = getLocale();
  let index = $state.raw<Index>();
  let open = $state(true);
  let nib = $state(10);
  let tool = $state<InkTool>("pen");
  let smoothing = $state(72);
  let fingerEnabled = $state(false);
  onMount(() => {
    fetch("/catalog.json")
      .then((r) => r.json())
      .then((data) => (index = makeIndex(data)))
      .catch(() => {});
  });
</script>

<main id="main-content">
  {#if open}
    <Worksheet
      {character}
      {index}
      bind:nib
      bind:tool
      bind:smoothing
      {fingerEnabled}
      toggle={() => (fingerEnabled = !fingerEnabled)}
      close={() => (open = false)}
    />
  {:else}
    <div class="page-container page-stack">
      <h1>{locale.messages.sheetTitle(character)}</h1>
      <button type="button" class="button primary" onclick={() => (open = true)}>
        {locale.messages.worksheetFor}
      </button>
    </div>
  {/if}
</main>
