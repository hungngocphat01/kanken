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

<dialog
  bind:this={element}
  class="dialog"
  aria-labelledby={heading}
  onclick={(event) => {
    if (event.target === event.currentTarget) element?.close();
  }}
>
  <div class="dialog-body">
    <h2 id={heading}>{title}</h2>
    {@render children()}
  </div>
</dialog>
