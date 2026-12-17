<script lang="ts">
  let { size = 36 }: { size?: number } = $props();
</script>

<img
  class="brand"
  src="/kanken-icon.png"
  width={size}
  height={size}
  alt="Kanken"
  translate="no"
/>
