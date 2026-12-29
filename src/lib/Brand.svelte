<script lang="ts">
  let {
    size = 34,
    wordmark = false,
  }: { size?: number; wordmark?: boolean } = $props();
</script>

<span class="brand-lockup" translate="no">
  <img
    class="brand"
    src="/kanken-icon.png"
    width={size}
    height={size}
    alt={wordmark ? "" : "Kanken"}
  />
  {#if wordmark}<span class="brand-name">Kanken</span>{/if}
</span>

<style>
  .brand-lockup {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    flex: none;
  }
  .brand {
    display: block;
    flex: none;
    border-radius: 22%;
    box-shadow:
      0 1px 2px rgb(27 40 34 / 0.14),
      0 0 0 1px rgb(27 40 34 / 0.06);
  }
  .brand-name {
    font-size: 1.02rem;
    font-weight: 680;
    letter-spacing: -0.025em;
    color: var(--ink);
  }
</style>
