<script lang="ts">
  import UserRound from "@lucide/svelte/icons/user-round";
  import Languages from "@lucide/svelte/icons/languages";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import Brand from "./Brand.svelte";
  import { languages, type Language } from "./i18n";
  import { getLocale } from "./i18n/context.svelte";

  let {
    username,
    logout,
    options,
  }: {
    username: string;
    logout: () => void;
    options?: () => void;
  } = $props();
  const locale = getLocale();
  let m = $derived(locale.messages);
  let profile: HTMLDetailsElement;
  let trigger: HTMLElement;

  function close() {
    profile.open = false;
  }
</script>

<svelte:window
  onclick={(event) => {
    if (profile?.open && !event.composedPath().includes(profile)) close();
  }}
  onkeydown={(event) => {
    if (
      event.key === "Escape" &&
      profile?.open &&
      event.composedPath().includes(profile)
    ) {
      close();
      trigger.focus();
    }
  }}
/>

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
      <details class="profiles" bind:this={profile}>
        <summary class="button profile" bind:this={trigger}>
          <UserRound size={16} aria-hidden="true" />
          <span translate="no">{username}</span>
          <ChevronDown size={14} aria-hidden="true" />
        </summary>
        <div class="panel profile-menu">
          {#if options}
            <button
              type="button"
              class="button"
              onclick={() => {
                close();
                options?.();
              }}
            >
              {m.settings}
            </button>
          {/if}
          <a href="/account/password" class="button" onclick={close}>
            {m.changePassword}
          </a>
          <button
            class="button"
            type="button"
            onclick={() => {
              close();
              trigger.focus();
              logout();
            }}
          >
            {m.logout}
          </button>
        </div>
      </details>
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
    max-width: min(46vw, 13rem);
    font-size: 0.82rem;
    list-style: none;
  }
  .profile::-webkit-details-marker {
    display: none;
  }
  .profile span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .profile-menu a,
  .profile-menu button {
    width: 100%;
    justify-content: flex-start;
  }
  .app-controls {
    flex-wrap: wrap;
    justify-content: flex-end;
    min-width: 0;
  }
</style>
