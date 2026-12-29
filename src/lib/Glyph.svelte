<script lang="ts">
  import { onMount } from "svelte";
  let { character, size = 228 }: { character: string; size?: number } = $props();
  let ready = $state(false);
  onMount(() => {
    document.fonts.load(`${size}px Yomogi`).then(() => (ready = true));
  });
  // Center the actual ink inside the 400-unit viewBox so glyph, grid and
  // normalized pen samples stay aligned at every scale.
  let origin = $derived.by(() => {
    if (!ready) return { x: 200 - size / 2, y: 200 + size * 0.36 };
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font = `${size}px Yomogi`;
    ctx.textAlign = "left";
    const m = ctx.measureText(character);
    return {
      x: 200 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2,
      y: 200 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
    };
  });
</script>

<svg class="handwriting" viewBox="0 0 400 400" lang="ja" aria-hidden="true">
  <text x={origin.x} y={origin.y} font-size={size} fill="currentColor">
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
