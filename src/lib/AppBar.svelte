<script lang="ts">
  import UserRound from "@lucide/svelte/icons/user-round";
  import Languages from "@lucide/svelte/icons/languages";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
  import KeyRound from "@lucide/svelte/icons/key-round";
  import LogOut from "@lucide/svelte/icons/log-out";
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
    <Brand wordmark />
    <div class="app-controls">
      <label class="language-control">
        <Languages size={16} aria-hidden="true" />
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
          <UserRound size={15} aria-hidden="true" />
          <span translate="no">{username}</span>
          <ChevronDown class="profile-chevron" size={14} aria-hidden="true" />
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
              <SlidersHorizontal size={16} aria-hidden="true" />
              <span>{m.settings}</span>
            </button>
          {/if}
          <a href="/account/password" class="button" onclick={close}>
            <KeyRound size={16} aria-hidden="true" />
            <span>{m.changePassword}</span>
          </a>
          <div class="menu-divider" role="separator"></div>
          <button
            class="button menu-danger"
            type="button"
            onclick={() => {
              close();
              trigger.focus();
              logout();
            }}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>{m.logout}</span>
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
    gap: 6px;
    max-width: min(46vw, 13rem);
    min-height: 40px;
    padding: 6px 10px;
    border-radius: var(--radius);
    border: 1px solid var(--line);
    background: var(--surface);
    font-size: 0.84rem;
    font-weight: 580;
    list-style: none;
    box-shadow: var(--shadow-xs);
  }
  .profile::-webkit-details-marker {
    display: none;
  }
  .profile span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .profiles :global(.profile-chevron) {
    color: var(--muted);
    transition: transform 160ms var(--ease-out);
  }
  .profiles[open] :global(.profile-chevron) {
    transform: rotate(180deg);
  }
  .profiles[open] .profile {
    border-color: var(--line-strong);
    background: var(--accent-soft);
    color: var(--accent);
  }
  .profile-menu {
    transform-origin: top right;
  }
  .profile-menu a,
  .profile-menu button {
    width: 100%;
    min-height: 44px;
    justify-content: flex-start;
    gap: 10px;
    padding-inline: 10px;
    font-size: 0.88rem;
    font-weight: 540;
  }
  .menu-divider {
    height: 1px;
    margin: 4px 6px;
    background: var(--line);
  }
  .menu-danger {
    color: var(--danger);
  }
  @media (hover: hover) and (pointer: fine) {
    .menu-danger:enabled:hover {
      background: var(--danger-soft);
    }
  }
  .app-controls {
    flex-wrap: wrap;
    justify-content: flex-end;
    min-width: 0;
  }
  @media (max-width: 460px) {
    .profile {
      padding-inline: 9px;
      gap: 4px;
    }
  }
</style>
