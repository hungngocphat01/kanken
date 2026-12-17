<script lang="ts">
  import { onMount } from "svelte";
  let { character }: { character: string } = $props();
  let ready = $state(false);
  onMount(() => {
    document.fonts.load("320px Yomogi").then(() => (ready = true));
  });
  // Center the actual ink, not the font's line box. The fixed viewBox keeps
  // glyph, grid and normalized pen samples aligned at every zoom level.
  let origin = $derived.by(() => {
    if (!ready) return { x: 40, y: 320 };
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font = "320px Yomogi";
    ctx.textAlign = "left";
    const m = ctx.measureText(character);
    return {
      x: 200 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2,
      y: 200 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
    };
  });
</script>

<svg class="handwriting" viewBox="0 0 400 400" lang="ja" aria-hidden="true">
  <text x={origin.x} y={origin.y} font-size="320" fill="currentColor">
    {character}
  </text>
</svg>

<style>
  svg {
    display: block;
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    font-weight: 400;
  }
</style>
