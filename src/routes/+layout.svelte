<script lang="ts">
  import "@fontsource-variable/inter/wght.css";
  import interLatin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
  import interVietnamese from "@fontsource-variable/inter/files/inter-vietnamese-wght-normal.woff2?url";
  import "./style.css";
  import { initLocale } from "$lib/i18n/context.svelte";

  const locale = initLocale();
  let { children } = $props();
</script>

<svelte:head>
  <title>{locale.messages.title}</title>
  <link
    rel="preload"
    href={interLatin}
    as="font"
    type="font/woff2"
    crossorigin="anonymous"
  />
  {#if locale.language === "vi"}
    <link
      rel="preload"
      href={interVietnamese}
      as="font"
      type="font/woff2"
      crossorigin="anonymous"
    />
  {/if}
</svelte:head>

<a class="skip-link" href="#main-content">{locale.messages.skip}</a>
{@render children()}
