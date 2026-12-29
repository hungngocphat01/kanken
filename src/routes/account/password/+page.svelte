<script lang="ts">
  import { enhance } from "$app/forms";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import { getLocale } from "$lib/i18n/context.svelte";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();
  const locale = getLocale();
  let m = $derived(locale.messages);
  let pending = $state(false);
</script>

<main class="page-container" id="main-content" tabindex="-1">
  <section class="page-stack">
    <a href="/" class="button page-back">
      <ArrowLeft size={17} aria-hidden="true" />{m.back}
    </a>
    <div class="page-heading">
      <h1>{m.changePassword}</h1>
      <p translate="no">{data.username}</p>
    </div>
    <form
      class="panel form-panel"
      method="POST"
      use:enhance={() => {
        pending = true;
        return async ({ update }) => {
          try {
            await update();
          } finally {
            pending = false;
          }
        };
      }}
    >
      <input type="hidden" name="account" value={data.account} />
      <label class="field">
        <span>{m.currentPassword}</span>
        <input
          name="current"
          type="password"
          autocomplete="current-password"
          enterkeyhint="next"
          maxlength="256"
          required
        />
      </label>
      <label class="field">
        <span>{m.newPassword}</span>
        <input
          name="next"
          type="password"
          autocomplete="new-password"
          enterkeyhint="next"
          minlength="12"
          maxlength="256"
          aria-describedby="password-length"
          required
        />
      </label>
      <p class="fine-print" id="password-length">{m.passwordErrors.length}</p>
      <label class="field">
        <span>{m.confirmPassword}</span>
        <input
          name="confirm"
          type="password"
          autocomplete="new-password"
          enterkeyhint="done"
          minlength="12"
          maxlength="256"
          required
        />
      </label>
      {#if form?.code}<p class="error notice" role="alert">
          {m.passwordErrors[form.code]}
        </p>{/if}
      {#if form?.saved}<p class="status-ok" role="status">
          {m.passwordSaved}
        </p>{/if}
      <button class="button primary" disabled={pending}>
        {pending ? m.loading : m.changePassword}
      </button>
    </form>
  </section>
</main>
