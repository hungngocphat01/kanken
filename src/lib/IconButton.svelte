<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";

  let {
    label,
    children,
    class: className = "",
    ...attributes
  }: Omit<HTMLButtonAttributes, "children"> & {
    label: string;
    children: Snippet;
  } = $props();
</script>

<button
  type="button"
  {...attributes}
  class="button icon-button {className}"
  aria-label={label}
>
  <span class="icon-content" aria-hidden="true">{@render children()}</span>
</button>
