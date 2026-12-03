/*
 * The drawing kit of the activity icons. Every icon is a 48x48 pictogram: a
 * figure of thick round strokes, posed by eleven body points, plus the
 * equipment it holds. All of it is SVG markup built from numbers in this
 * folder, never from user input.
 *
 * A pose is written as "h24,7 n24,12.5 p24,27 e19,20 w18,27 k22,35.5 f21,44"
 * (head, neck, pelvis, elbow, wrist, knee, foot of the near side). Capitals
 * E W K F are the far limbs, drawn fainter unless "=" marks a front view where
 * both sides are equal; "c" bends the spine through a control point.
 */

type Pt = [number, number];

interface Pose {
  h: Pt; n: Pt; p: Pt; e: Pt; w: Pt; k: Pt; f: Pt;
  E?: Pt; W?: Pt; K?: Pt; F?: Pt; c?: Pt;
  flat: boolean;
}

function parse(spec: string): Pose {
  const pose: Partial<Pose> = { flat: spec.includes("=") };
  for (const match of spec.matchAll(/([hnpewkfEWKFc])(-?[\d.]+),(-?[\d.]+)/g)) {
    (pose as Record<string, Pt>)[match[1]!] = [Number(match[2]), Number(match[3])];
  }
  return pose as Pose;
}

const path = (...points: Pt[]) => "M" + points.map((p) => `${p[0]} ${p[1]}`).join("L");

export function fig(spec: string): string {
  const f = parse(spec);
  const spine = f.c ? `M${f.n[0]} ${f.n[1]}Q${f.c[0]} ${f.c[1]} ${f.p[0]} ${f.p[1]}` : path(f.n, f.p);
  const near = spine + path(f.n, f.e, f.w) + path(f.p, f.k, f.f);
  const far = path(f.n, f.E ?? f.e, f.W ?? f.w) + path(f.p, f.K ?? f.k, f.F ?? f.f);
  return (
    `<g fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${far}"${f.flat ? "" : ' opacity=".55"'}/><path d="${near}"/></g>` +
    `<circle cx="${f.h[0]}" cy="${f.h[1]}" r="3.7" fill="currentColor"/>`
  );
}

const g = (d: string, width = 2.2, opacity = 1) =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${opacity < 1 ? ` opacity="${opacity}"` : ""}/>`;
const dot = (x: number, y: number, r: number, opacity = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"${opacity < 1 ? ` opacity="${opacity}"` : ""}/>`;
const rect = (x: number, y: number, w: number, h: number, rx = 1.2, opacity = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="currentColor"${opacity < 1 ? ` opacity="${opacity}"` : ""}/>`;

export const line = g;
export const floor = (x1 = 4, x2 = 44, y = 46) => g(`M${x1} ${y}H${x2}`, 1.6, 0.45);

/** A barbell seen from the front, plates at both ends. */
export const bar = (x1: number, x2: number, y: number) => g(`M${x1} ${y}H${x2}`) + rect(x1 + 1, y - 5, 3.2, 10) + rect(x2 - 4.2, y - 5, 3.2, 10);
/** A barbell seen end on: one plate. */
export const plate = (x: number, y: number, r = 5) => g(`M${x + r} ${y}A${r} ${r} 0 1 0 ${x + r} ${y + 0.01}`) + dot(x, y, 1.3);
export const db = (x: number, y: number, vertical = false) =>
  vertical
    ? g(`M${x} ${y - 4}V${y + 4}`) + rect(x - 2.6, y - 5.5, 5.2, 2.6, 1) + rect(x - 2.6, y + 2.9, 5.2, 2.6, 1)
    : g(`M${x - 4} ${y}H${x + 4}`) + rect(x - 5.5, y - 2.6, 2.6, 5.2, 1) + rect(x + 2.9, y - 2.6, 2.6, 5.2, 1);
export const kb = (x: number, y: number) => g(`M${x - 2.4} ${y - 2.5}a2.6 2.6 0 0 1 4.8 0`) + dot(x, y + 1.8, 3.6);
export const ball = (x: number, y: number, r = 4) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-width="2.2"/>` +
  g(`M${x - r * 0.35} ${y - r * 0.92}Q${x + r * 0.45} ${y} ${x - r * 0.35} ${y + r * 0.92}`, 1.4);
export const ring = (x: number, y: number, top = 2) => g(`M${x} ${top}V${y - 2.4}`, 1.6) + g(`M${x + 2.4} ${y}A2.4 2.4 0 1 0 ${x + 2.4} ${y + 0.01}`);
export const pulley = (x: number, y: number) => g(`M${x + 2} ${y}A2 2 0 1 0 ${x + 2} ${y + 0.01}`);
/** A thin cable or band from one point to another. */
export const cable = (x1: number, y1: number, x2: number, y2: number) => g(`M${x1} ${y1}L${x2} ${y2}`, 1.5);
export const band = (d: string) => g(d, 1.6, 0.85);
export const box = (x: number, y: number, w: number, h: number) => g(`M${x} ${y + h}V${y}H${x + w}V${y + h}`);
export const bench = (x1: number, x2: number, y: number) => g(`M${x1} ${y}H${x2}M${x1 + 4} ${y}V45M${x2 - 4} ${y}V45`);
export const pad = (d: string) => g(d, 3.2, 0.7);
export const racket = (hx: number, hy: number, cx: number, cy: number, rx: number, ry: number, angle: number, solid: boolean | number = false) =>
  g(`M${hx} ${hy}L${(hx + cx) / 2 + (cx - hx) * 0.1} ${(hy + cy) / 2 + (cy - hy) * 0.1}`) +
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${angle} ${cx} ${cy})" fill="${solid ? "currentColor" : "none"}" fill-opacity="${solid ? 0.35 : 0}" stroke="currentColor" stroke-width="2.2"/>`;

/* Marks that tell variants of one movement apart. */
export const hold = (x = 41, y = 7) => g(`M${x + 4.5} ${y}A4.5 4.5 0 1 0 ${x + 4.5} ${y + 0.01}M${x} ${y - 2.4}V${y}l1.8 1.4`, 1.6);
export const up = (x: number, y: number, len = 8) => g(`M${x} ${y}v-${len}m-2.6 2.6l2.6-2.6 2.6 2.6`, 1.6);
export const down = (x: number, y: number, len = 8) => g(`M${x} ${y}v${len}m-2.6-2.6l2.6 2.6 2.6-2.6`, 1.6);
export const right = (x: number, y: number, len = 8) => g(`M${x} ${y}h${len}m-2.6-2.6l2.6 2.6-2.6 2.6`, 1.6);
export const left = (x: number, y: number, len = 8) => g(`M${x} ${y}h-${len}m2.6-2.6l-2.6 2.6 2.6 2.6`, 1.6);
export const sideways = (x: number, y: number, len = 10) => left(x, y, len / 2) + right(x, y, len / 2);
export const turn = (x: number, y: number, r = 4) =>
  g(`M${x + r} ${y}A${r} ${r} 0 1 1 ${x} ${y - r}M${x - 2.2} ${y - r - 2.4}L${x + 0.4} ${y - r}L${x - 2.2} ${y - r + 2.4}`, 1.6);
export const motion = (x: number, y: number) => g(`M${x} ${y}h4M${x + 1} ${y + 3}h4`, 1.6, 0.6);

/** Raw shapes stroked like equipment. */
export const group = (shapes: string) =>
  `<g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${shapes}</g>`;

type PoseObject = Partial<Record<"h" | "n" | "p" | "e1" | "w1" | "e2" | "w2" | "k1" | "f1" | "k2" | "f2", number[]>> & { flat?: number };
const KEYS: Record<string, string> = { h: "h", n: "n", p: "p", e1: "e", w1: "w", e2: "E", w2: "W", k1: "k", f1: "f", k2: "K", f2: "F" };

/** The same figure from a pose object (near limbs 1, far limbs 2). */
export function figure(pose: PoseObject): string {
  const parts = Object.entries(pose)
    .filter(([key]) => key in KEYS)
    .map(([key, value]) => `${KEYS[key]}${(value as number[])[0]},${(value as number[])[1]}`);
  return fig(`${pose.flat ? "= " : ""}${parts.join(" ")}`);
}
