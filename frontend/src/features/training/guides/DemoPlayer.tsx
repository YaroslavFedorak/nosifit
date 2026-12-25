import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { drawDemo, frameOf, poseAt, stills, type Demo } from "../../../design/motion/demo";
import { useT } from "../../../i18n";
import { useMediaQuery } from "../../../lib/useMediaQuery";
import { Button } from "../../../ui/Button";

const FIGURE = "h-56 w-full tab:h-64";

/**
 * The figure doing the exercise in a circle, with a pause button. With
 * reduced motion the start and end poses stand side by side instead.
 * The markup comes only from the demo tables, never from data.
 */
export function DemoPlayer({ demo, name }: { demo: Demo; name: string }) {
  const { t } = useT();
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [paused, setPaused] = useState(false);
  const figure = useRef<SVGSVGElement>(null);
  const elapsed = useRef(0);
  const frame = useMemo(() => frameOf(demo), [demo]);
  const first = useMemo(() => ({ __html: drawDemo(demo, poseAt(demo, 0)) }), [demo]);

  useEffect(() => {
    if (still || paused) return;
    let last = performance.now();
    let request = requestAnimationFrame(function tick(now) {
      // A tab that was in the background goes on from where it stopped.
      elapsed.current += Math.max(0, Math.min(now - last, 100));
      last = now;
      if (figure.current) figure.current.innerHTML = drawDemo(demo, poseAt(demo, elapsed.current));
      request = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(request);
  }, [demo, still, paused]);

  if (still) {
    const poses = stills(demo);
    const labels = [t("guide.start"), t("guide.end")];
    return (
      <div className="grid auto-cols-fr grid-flow-col gap-2 rounded-card bg-paper-3 p-3 text-tone">
        {poses.map((pose, index) => (
          <figure key={index} className="min-w-0">
            <svg
              viewBox={frame}
              className="h-40 w-full"
              role="img"
              aria-label={name}
              dangerouslySetInnerHTML={{ __html: drawDemo(demo, pose) }}
            />
            {poses.length > 1 && <figcaption className="mt-2 text-center text-sm text-ink-2">{labels[index]}</figcaption>}
          </figure>
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-card bg-paper-3 p-3 text-tone">
      <svg ref={figure} viewBox={frame} className={FIGURE} role="img" aria-label={name} dangerouslySetInnerHTML={first} />
      <div className="mt-2 flex justify-center">
        <Button
          variant="quiet"
          icon={paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
          onClick={() => setPaused(!paused)}
        >
          {t(paused ? "guide.play" : "guide.pause")}
        </Button>
      </div>
    </div>
  );
}
