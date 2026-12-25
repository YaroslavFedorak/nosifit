import type { Locale } from "../../../lib/bootstrap";
import type { Cue } from "./cues-en";

export type Cues = Record<Cue, string>;

const loaders: Record<Locale, () => Promise<Cues>> = {
  en: () => import("./cues-en").then((module) => module.cues),
  uk: () => import("./cues-uk").then((module) => module.cues),
  pl: () => import("./cues-pl").then((module) => module.cues),
  ru: () => import("./cues-ru").then((module) => module.cues),
};

/** The demos and the cues in one language: too big for the page, so they arrive with the first tap. */
export async function loadGuides(locale: Locale) {
  const [{ GuideContent }, cues] = await Promise.all([import("./GuideContent"), (loaders[locale] ?? loaders.en)()]);
  return { GuideContent, cues };
}
