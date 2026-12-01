import { createContext, use, useMemo, type ReactNode } from "react";
import { bootstrap, type Locale } from "../lib/bootstrap";
import { num } from "../lib/format";
import { en, type TKey } from "./en";

export type Params = Record<string, string | number>;

/** The counted nouns: "count.sets" has the forms "count.sets.one", "count.sets.few" and so on. */
type PluralKey = Extract<TKey, `count.${string}.other`>;
export type PluralBase = PluralKey extends `${infer Base}.other` ? Base : never;

export interface I18n {
  locale: Locale;
  t: (key: TKey, params?: Params) => string;
  /** Plural-aware count: tn("count.sets", 3) gives "3 sets" or "3 підходи". */
  tn: (base: PluralBase, n: number) => string;
}

// Only the page's language is downloaded; the HTML shell preloads its chunk next to the bundle.
const loaders: Record<Exclude<Locale, "en">, () => Promise<Record<string, string>>> = {
  uk: () => import("./uk").then((m) => m.uk),
  pl: () => import("./pl").then((m) => m.pl),
  ru: () => import("./ru").then((m) => m.ru),
};

// A language without its own dictionary falls back to English, key by key.
let dictionary: Record<string, string> = en;
let own = bootstrap.locale === "en";

/** Call once before the first render. A failed download leaves the page in English. */
export async function loadDictionary(): Promise<void> {
  if (bootstrap.locale === "en") return;
  try {
    dictionary = await loaders[bootstrap.locale]();
    own = true;
  } catch {
    // Keep English rather than leave the page blank.
  }
}

export function interpolate(text: string, params?: Params): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const value = useMemo<I18n>(() => {
    // The plural rules must belong to the language whose words are used.
    const rules = new Intl.PluralRules(own ? bootstrap.locale : "en");
    const lookup = (key: string): string => dictionary[key] ?? (en as Record<string, string>)[key] ?? key;
    return {
      locale: bootstrap.locale,
      t: (key, params) => interpolate(lookup(key), params),
      tn: (base, n) => {
        const form = `${base}.${rules.select(n)}`;
        const text = form in dictionary ? lookup(form) : lookup(`${base}.other`);
        return interpolate(text, { n: num(n, 0) });
      },
    };
  }, []);
  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useT(): I18n {
  const value = use(I18nContext);
  if (!value) throw new Error("useT must be used inside <I18nProvider>");
  return value;
}
