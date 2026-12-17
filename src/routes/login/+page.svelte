<script lang="ts">
  import { enhance } from "$app/forms";
  import Brand from "$lib/Brand.svelte";
  import { getLocale } from "$lib/i18n/context.svelte";
  import type { ActionData } from "./$types";
  let { form }: { form: ActionData } = $props();
  const locale = getLocale();
  let m = $derived(locale.messages);
</script>

<main class="page-container" id="main-content" tabindex="-1">
  <section class="page-stack">
    <Brand />
    <h1>{m.login}</h1>
    <form class="panel form-panel" method="POST" use:enhance>
      <label class="field">
        <span>{m.username}</span>
        <input
          name="username"
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          required
          maxlength="48"
        />
      </label>
      <label class="field">
        <span>{m.password}</span>
        <input
          type="password"
          name="password"
          autocomplete="current-password"
          required
          maxlength="256"
        />
      </label>
      {#if form?.code}<p class="error notice" role="alert">
          {m.loginErrors[form.code]}
        </p>{/if}
      <button class="button primary">{m.login}</button>
    </form>
  </section>
</main>
