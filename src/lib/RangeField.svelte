<script lang="ts">
  let {
    label,
    name,
    display,
    value = $bindable(),
    min,
    max,
    step = 1,
    onchange,
  }: {
    label: string;
    name: string;
    display: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    onchange: () => void;
  } = $props();
  const id = $props.id();
</script>

<div class="range-field">
  <label for={id}>
    <span>{label}</span>
    <span class="field-value" aria-hidden="true">{display}</span>
  </label>
  <input {id} {name} type="range" {min} {max} {step} bind:value {onchange} />
</div>
