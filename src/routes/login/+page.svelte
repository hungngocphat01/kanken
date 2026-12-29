<script lang="ts">
  import { enhance } from "$app/forms";
  import Brand from "$lib/Brand.svelte";
  import { getLocale } from "$lib/i18n/context.svelte";
  import type { ActionData } from "./$types";
  let { form }: { form: ActionData } = $props();
  const locale = getLocale();
  let m = $derived(locale.messages);
</script>

<main class="page-container auth-page" id="main-content" tabindex="-1">
  <section class="page-stack">
    <div class="auth-header">
      <Brand size={44} wordmark />
      <h1>{m.login}</h1>
    </div>
    <form class="panel form-panel" method="POST" use:enhance>
      <label class="field">
        <span>{m.username}</span>
        <input
          name="username"
          autocomplete="username"
          autocapitalize="none"
          autocorrect="off"
          spellcheck="false"
          enterkeyhint="next"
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
          enterkeyhint="done"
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
