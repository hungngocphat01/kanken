<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    title,
    element = $bindable(),
    children,
  }: {
    title: string;
    element?: HTMLDialogElement;
    children: Snippet;
  } = $props();
  const heading = $props.id();
</script>

<dialog bind:this={element} class="dialog" aria-labelledby={heading}>
  <h2 id={heading}>{title}</h2>
  {@render children()}
</dialog>
