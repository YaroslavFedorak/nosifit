import type { ReactNode } from "react";
import { cn } from "../lib/cn";
import type { Tone } from "../design/tokens";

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
  ":": ["0", "0", "1", "0", "1", "0", "0"],
  "-": ["000", "000", "000", "111", "000", "000", "000"],
  " ": ["0", "0", "0", "0", "0", "0", "0"],
};

/**
 * A number drawn as a grid of lit dots, in the colour of its module (--tone).
 * Screen readers get the plain text.
 */
export function DotNumber({ value, height = 84, tone, className }: { value: string; height?: number; tone?: Tone; className?: string }) {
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
    <span data-tone={tone} className={cn("inline-flex text-tone", className)}>
      <svg viewBox={`0 0 ${width} 7`} height={height} width={(height * width) / 7} fill="currentColor" aria-hidden="true">
        {cells}
      </svg>
      <span className="sr-only">{value}</span>
    </span>
  );
}
