import { Check } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "../../lib/cn";

/* 5x7 glyphs of the dot-matrix numbers. */
const GLYPH: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ".": ["0", "0", "0", "0", "0", "0", "1"],
  ",": ["0", "0", "0", "0", "0", "1", "1"],
  " ": ["0", "0", "0", "0", "0", "0", "0"],
};

/** A number drawn as a grid of lit dots. Screen readers get the plain text. */
export function DotNumber({ value, height = 84, className }: { value: string; height?: number; className?: string }) {
  const cells: ReactNode[] = [];
  let x = 0;
  for (const char of value.replace(/\s/g, " ")) {
    const glyph = GLYPH[char];
    if (!glyph) continue;
    glyph.forEach((row, y) =>
      [...row].forEach((on, i) => {
        cells.push(<rect key={`${x + i}-${y}`} x={x + i + 0.09} y={y + 0.09} width={0.82} height={0.82} rx={0.16} opacity={on === "1" ? 1 : 0.09} />);
      }),
    );
    x += (glyph[0]?.length ?? 0) + 1;
  }
  const width = Math.max(x - 1, 1);
  return (
    <span className={cn("inline-flex text-tone", className)}>
      <svg viewBox={`0 0 ${width} 7`} height={height} width={(height * width) / 7} fill="currentColor" aria-hidden="true">
        {cells}
      </svg>
      <span className="sr-only">{value}</span>
    </span>
  );
}

/**
 * A scrolling scale read at its middle: the person drags it under a fixed
 * needle. The value is derived from scroll position, so a fling, a wheel and
 * the arrow keys all work the same way.
 */
export function Ruler({
  min,
  max,
  step,
  value,
  onChange,
  label,
  format,
  major,
  mid,
  vertical = false,
  tick = vertical ? 12 : 10,
  className,
}: {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  label: string;
  format: (value: number) => string;
  /** Every how many ticks a long tick with a label stands. */
  major: number;
  mid?: number;
  vertical?: boolean;
  tick?: number;
  className?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const count = Math.round((max - min) / step);
  // A vertical scale grows upwards, so its first tick is the largest value.
  const indexOf = (v: number) => (vertical ? Math.round((max - v) / step) : Math.round((v - min) / step));
  const valueAt = (index: number) => {
    const raw = vertical ? max - index * step : min + index * step;
    return Number(Math.min(max, Math.max(min, raw)).toFixed(2));
  };

  useEffect(() => {
    const node = track.current;
    if (!node) return;
    const offset = indexOf(value) * tick;
    if (vertical) node.scrollTop = offset;
    else node.scrollLeft = offset;
    // Only the first value positions the scale; later ones come from it.
  }, []);

  const onScroll = () => {
    const node = track.current;
    if (!node) return;
    const next = valueAt(Math.round((vertical ? node.scrollTop : node.scrollLeft) / tick));
    if (next !== value) onChange(next);
  };

  const nudge = (direction: number) => {
    const node = track.current;
    if (!node) return;
    const next = Math.min(max, Math.max(min, value + direction * step));
    const offset = indexOf(next) * tick;
    node.scrollTo(vertical ? { top: offset, behavior: "smooth" } : { left: offset, behavior: "smooth" });
  };

  const ticks: ReactNode[] = [];
  for (let i = 0; i <= count; i++) {
    const isMajor = i % major === 0;
    const isMid = !isMajor && !!mid && i % mid === 0;
    ticks.push(
      <div key={i} className={cn("ob-tick", isMajor && "major", isMid && "mid")} style={vertical ? { height: tick } : { width: tick }}>
        {isMajor && <span>{format(valueAt(i))}</span>}
      </div>,
    );
  }

  return (
    <div className={cn(vertical ? "ob-vruler" : "ob-ruler", className)}>
      <div
        ref={track}
        className="ob-track"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={format(value)}
        aria-orientation={vertical ? "vertical" : "horizontal"}
        onScroll={onScroll}
        onKeyDown={(event) => {
          const up = vertical ? ["ArrowUp", "ArrowRight"] : ["ArrowRight", "ArrowUp"];
          const downKeys = vertical ? ["ArrowDown", "ArrowLeft"] : ["ArrowLeft", "ArrowDown"];
          if (up.includes(event.key)) nudge(1);
          else if (downKeys.includes(event.key)) nudge(-1);
          else return;
          event.preventDefault();
        }}
      >
        <div className="ob-pad" />
        {ticks}
        <div className="ob-pad" />
      </div>
      <div className="ob-needle" aria-hidden="true" />
      <div className="ob-fade" aria-hidden="true" />
    </div>
  );
}

/** A picker wheel of whole numbers, the middle row being the value. */
export function Wheel({ min, max, value, onChange, label }: { min: number; max: number; value: number; onChange: (value: number) => void; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const ROW = 48;

  useEffect(() => {
    if (track.current) track.current.scrollTop = (value - min) * ROW;
  }, []);

  const go = (next: number) => track.current?.scrollTo({ top: (Math.min(max, Math.max(min, next)) - min) * ROW, behavior: "smooth" });

  const rows: ReactNode[] = [];
  for (let n = min; n <= max; n++) {
    rows.push(
      <div key={n} className={cn("ob-wheel-row", n === value && "on")} onClick={() => go(n)}>
        {n}
      </div>,
    );
  }
  return (
    <div className="ob-wheel">
      <div className="ob-wheel-band" aria-hidden="true" />
      <div
        ref={track}
        className="ob-track"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onScroll={() => {
          const node = track.current;
          if (!node) return;
          const next = Math.min(max, Math.max(min, min + Math.round(node.scrollTop / ROW)));
          if (next !== value) onChange(next);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp") go(value - 1);
          else if (event.key === "ArrowDown") go(value + 1);
          else return;
          event.preventDefault();
        }}
      >
        <div className="ob-wheel-pad" />
        {rows}
        <div className="ob-wheel-pad" />
      </div>
      <div className="ob-fade" aria-hidden="true" />
    </div>
  );
}

/** A choice card: an icon, a title, a line under it and a round mark. */
export function OptionCard({
  icon,
  title,
  note,
  selected,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  note?: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} className="ob-opt">
      <span className="ob-opt-icon">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {note && <span className="mt-0.5 block text-sm text-muted">{note}</span>}
      </span>
      <span className="ob-opt-mark">{selected && <Check size={14} strokeWidth={3} aria-hidden="true" />}</span>
    </button>
  );
}

/** Two short options as a segmented switch, for units. */
export function UnitSwitch<T extends string>({ options, value, onChange, label }: { options: Array<{ id: T; label: string }>; value: T; onChange: (id: T) => void; label: string }) {
  return (
    <div className="ob-seg" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.id} type="button" aria-pressed={option.id === value} onClick={() => onChange(option.id)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}
