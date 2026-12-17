import { en } from "./en.ts";
import { vi, type Messages } from "./vi.ts";
import { format } from "./format.ts";

export const languages = { vi: "Tiếng Việt", en: "English" } as const;
export type Language = keyof typeof languages;
export const defaultLanguage: Language = "vi";

function createLocale(language: Language, messages: typeof vi) {
  const formats = format(language);
  return { format: formats, messages: messages(formats) };
}

export const locales = {
  vi: createLocale("vi", vi),
  en: createLocale("en", en),
};

export function timeLeft(due: Date, now: Date, m: Messages) {
  const minutes = Math.ceil((+due - +now) / 60000);
  if (minutes <= 0) return m.dueNow;
  const hours = Math.floor(minutes / 60);
  return [hours && m.hours(hours), minutes % 60 && m.minutes(minutes % 60)]
    .filter(Boolean)
    .join(" ");
}
