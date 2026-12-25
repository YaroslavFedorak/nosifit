import { X } from "lucide-react";
import { DEMOS } from "../../../design/motion/demos";
import { useT } from "../../../i18n";
import { useServerText } from "../../../i18n/server";
import { DemoPlayer } from "./DemoPlayer";
import { GUIDES } from "./index";
import type { Cues } from "./load";

/** What the sheet of one exercise shows: the moving figure, the steps, the mistakes, the muscles. */
export function GuideContent({ slug, name, cues }: { slug: string; name: string; cues: Cues }) {
  const { t } = useT();
  const text = useServerText();
  const demo = DEMOS[slug];
  const guide = GUIDES[slug];

  return (
    <div className="space-y-5">
      {demo && <DemoPlayer demo={demo} name={name} />}
      {guide && (
        <>
          <section>
            <h3 className="text-md">{t("guide.steps")}</h3>
            <ol className="mt-2 space-y-2">
              {guide.steps.map((cue, index) => (
                <li key={cue} className="flex gap-3">
                  <span className="figure w-4 shrink-0 text-right text-tone" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className="min-w-0 text-ink-2">{cues[cue]}</span>
                </li>
              ))}
            </ol>
          </section>
          <section>
            <h3 className="text-md">{t("guide.mistakes")}</h3>
            <ul className="mt-2 space-y-2">
              {guide.mistakes.map((cue) => (
                <li key={cue} className="flex gap-3">
                  <X size={16} className="mt-1 text-warn" aria-hidden="true" />
                  <span className="min-w-0 text-ink-2">{cues[cue]}</span>
                </li>
              ))}
            </ul>
          </section>
          <p className="text-sm text-muted">
            {t("guide.muscles", { muscles: guide.muscles.map((muscle) => text.muscle(muscle).toLocaleLowerCase()).join(", ") })}
          </p>
        </>
      )}
    </div>
  );
}
