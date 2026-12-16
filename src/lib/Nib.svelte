<script lang="ts">
  let { nib = $bindable() }: { nib: number } = $props();
</script>

<label for="nib">Cỡ ngòi bút <span>{nib}</span></label>
<input
  id="nib"
  aria-label="Cỡ ngòi bút"
  type="range"
  min="3"
  max="22"
  bind:value={nib}
  onchange={() => localStorage.setItem("kanken.nib", String(nib))}
/>

<style>
  label {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin: 10px 0 0;
    font-size: 14px;
    font-weight: 500;
    white-space: nowrap;
  }
  span {
    color: var(--red);
    font-variant-numeric: tabular-nums;
  }
  input {
    width: 100%;
    margin: 0;
    height: 40px;
    accent-color: var(--red);
  }
</style>
