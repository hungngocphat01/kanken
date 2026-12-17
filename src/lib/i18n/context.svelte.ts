import { getContext, onMount, setContext } from "svelte";
import { defaultLanguage, languages, locales, type Language } from "./index";

const context = Symbol();
const storageKey = "kanken.language";

export function initLocale() {
  let language = $state<Language>(defaultLanguage);

  onMount(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved && Object.hasOwn(languages, saved)) apply(saved as Language);
  });

  function apply(value: Language) {
    language = value;
    document.documentElement.lang = value;
  }

  const locale = {
    get language() {
      return language;
    },
    get messages() {
      return locales[language].messages;
    },
    get format() {
      return locales[language].format;
    },
    select(value: Language) {
      apply(value);
      localStorage.setItem(storageKey, value);
    },
  };
  setContext(context, locale);
  return locale;
}

export function getLocale() {
  return getContext<ReturnType<typeof initLocale>>(context);
}
