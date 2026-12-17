<script lang="ts">
  import UserRound from "@lucide/svelte/icons/user-round";
  import Languages from "@lucide/svelte/icons/languages";
  import Brand from "./Brand.svelte";
  import { languages, type Language } from "./i18n";
  import { getLocale } from "./i18n/context.svelte";

  let { username, logout }: { username: string; logout: () => void } = $props();
  const locale = getLocale();
  let m = $derived(locale.messages);
</script>

<header class="app-bar">
  <div class="app-bar-inner">
    <Brand />
    <div class="app-controls">
      <label class="language-control">
        <Languages size={17} aria-hidden="true" />
        <span class="sr-only">{m.language}</span>
        <select
          name="interface-language"
          value={locale.language}
          onchange={(event) =>
            locale.select(event.currentTarget.value as Language)}
        >
          {#each Object.entries(languages) as [language, name] (language)}
            <option value={language} lang={language}>{name}</option>
          {/each}
        </select>
      </label>
      <span class="profile" translate="no">
        <UserRound size={16} aria-hidden="true" />{username}
      </span>
      <a href="/account/password" class="button">{m.changePassword}</a>
      <button class="button" type="button" onclick={logout}>{m.logout}</button>
    </div>
  </div>
</header>

<style>
  a {
    text-decoration: none;
  }
  .profile {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    overflow-wrap: anywhere;
    font-size: 0.82rem;
  }
  .app-controls {
    flex-wrap: wrap;
    justify-content: flex-end;
    min-width: 0;
  }
</style>
