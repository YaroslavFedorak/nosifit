/*
 * Moving figures. A demo is a few key poses written like the pictograms
 * (design/icons/kit.ts); this file fills in what a pose leaves out and finds
 * every position between two poses.
 *
 * Elbows and knees may be left out: they are then placed from the length of
 * the limbs, bending the way a body facing right bends ("<" for left). "*"
 * marks a front view given as its left half, mirrored to the right. Seen from
 * the side, bones always keep their length, whatever joint is written; "~"
 * lifts that for a limb that comes toward the viewer. Later
 * points replace earlier ones, so `${STAND} w30,20` is STAND with one change.
 */

export type Point = readonly [number, number];
type Joint = "h" | "n" | "p" | "e" | "w" | "k" | "f" | "E" | "W" | "K" | "F";

export type Pose = Record<Joint, Point> & {
  /** Control point of a bent spine. */
  c: Point;
  /** Something that leaves the hands: a thrown ball, a rope. */
  b: Point;
  /** Both sides equally strong: a front view. */
  flat: boolean;
  /** Limbs whose middle joint was written by hand. */
  fixed: ReadonlySet<Joint>;
};

/** Upper arm, forearm, thigh and shin of the figure, in units of the 48 px grid. */
const ARM = 8;
const LEG = 9;
/** Hands and feet lower than this stand on the floor. */
const FLOOR_LEVEL = 42.2;

/** Root, middle and end of each limb, and the length of its two halves. */
const LIMBS = [
  ["n", "e", "w", ARM],
  ["n", "E", "W", ARM],
  ["p", "k", "f", LEG],
  ["p", "K", "F", LEG],
] as const;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** On which side of the line root-end the middle joint lies: the sign, and how far. */
const bend = (root: Point, middle: Point, end: Point) =>
  (end[1] - root[1]) * (middle[0] - root[0]) - (end[0] - root[0]) * (middle[1] - root[1]);

/** The middle joint of a limb with halves of the given lengths. */
function joint(root: Point, end: Point, upper: number, lower: number, side: number): Point {
  const reach = distance(root, end);
  if (reach < 0.01) return [root[0], root[1] + upper];
  if (reach >= upper + lower) return lerp(root, end, upper / (upper + lower));
  const along = Math.max(-upper, Math.min(upper, (upper ** 2 - lower ** 2 + reach ** 2) / (2 * reach)));
  const out = Math.sqrt(upper ** 2 - along ** 2) * Math.sign(side || 1);
  const x = (end[0] - root[0]) / reach;
  const y = (end[1] - root[1]) / reach;
  return [root[0] + x * along + y * out, root[1] + y * along - x * out];
}

/**
 * A limb that is almost stretched out is drawn straight: a small gap in the
 * numbers would otherwise show as a knee or elbow that gives way.
 */
const halfLength = (reach: number, length: number) => (reach > 1.88 * length ? Math.min(length, reach / 2 + 0.01) : length);

export function readPose(spec: string): Pose {
  const points: Partial<Record<Joint | "c" | "b", Point>> = {};
  for (const match of spec.matchAll(/([hnpewkfEWKFcb])(-?[\d.]+),(-?[\d.]+)/g)) {
    points[match[1] as Joint | "c" | "b"] = [Number(match[2]), Number(match[3])];
  }
  const { h, n, p } = points;
  if (!h || !n || !p) throw new Error(`A pose needs h, n and p: ${spec}`);
  const mirrored = spec.includes("*");
  const flat = mirrored || spec.includes("=");
  const facing = spec.includes("<") ? -1 : 1;
  const fixed = new Set<Joint>();

  for (const [root, middle, end, length] of LIMBS) {
    const near = middle.toLowerCase() as Joint;
    const nearEnd = end.toLowerCase() as Joint;
    if (middle !== near && !points[end] && !points[middle]) {
      // An unwritten far limb repeats the near one, or mirrors it in a front view.
      const copy = ([x, y]: Point): Point => (mirrored ? [2 * p[0] - x, y] : [x, y]);
      points[middle] = copy(points[near]!);
      points[end] = copy(points[nearEnd]!);
      if (fixed.has(near)) fixed.add(middle);
      continue;
    }
    const from = points[root]!;
    points[end] ??= [from[0], from[1] + 2 * length - 0.2];
    const written = points[middle];
    if (written) fixed.add(middle);
    // In a front view a limb may point at the viewer and look shorter, so there
    // the written joint stands. From the side the bones keep their length, and
    // the written joint only says which way the limb bends, unless "~" marks a
    // pose with a limb that comes toward the viewer.
    if (written && (flat || spec.includes("~"))) continue;
    const side = written ? bend(from, written, points[end]) : root === "p" ? facing : -facing;
    const half = halfLength(distance(from, points[end]), length);
    points[middle] = joint(from, points[end], half, half, side);
  }
  points.c ??= lerp(n, p, 0.5);
  points.b ??= points.w!;
  return { ...(points as Record<Joint | "c" | "b", Point>), flat, fixed };
}

/** Turns a point around its root: angle and length change, the limb does not shrink on the way. */
function swing(rootA: Point, a: Point, rootB: Point, b: Point, root: Point, t: number): Point {
  const lengthA = distance(rootA, a);
  const lengthB = distance(rootB, b);
  const from = Math.atan2(a[1] - rootA[1], a[0] - rootA[0]);
  let turn = Math.atan2(b[1] - rootB[1], b[0] - rootB[0]) - from;
  if (turn > Math.PI) turn -= 2 * Math.PI;
  if (turn < -Math.PI) turn += 2 * Math.PI;
  const angle = from + turn * t;
  const length = mix(lengthA, lengthB, t);
  return [root[0] + Math.cos(angle) * length, root[1] + Math.sin(angle) * length];
}

export function between(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const p = lerp(a.p, b.p, t);
  // The torso turns around the hips, so it keeps its length.
  const n = swing(a.p, a.n, b.p, b.n, p, t);
  const pose: Record<string, Point> = { n, p, h: swing(a.n, a.h, b.n, b.h, n, t), c: lerp(a.c, b.c, t), b: lerp(a.b, b.b, t) };

  for (const [root, middle, end, length] of LIMBS) {
    const from = root === "n" ? n : p;
    // A hand or foot that stays put, or slides along the floor, must not swing through it.
    const planted = distance(a[end], b[end]) < 0.8 || (a[end][1] > FLOOR_LEVEL && b[end][1] > FLOOR_LEVEL);
    const byHand = a.fixed.has(middle) || b.fixed.has(middle);
    if (byHand && !planted) {
      pose[middle] = swing(a[root], a[middle], b[root], b[middle], from, t);
      pose[end] = swing(a[middle], a[end], b[middle], b[end], pose[middle], t);
      continue;
    }
    // A straight limb swings around its root; a bent one moves its hand or foot in a line.
    const straight = Math.min(distance(a[root], a[end]), distance(b[root], b[end])) > 2 * length * 0.93;
    pose[end] = straight && !planted ? swing(a[root], a[end], b[root], b[end], from, t) : lerp(a[end], b[end], t);
    const bends = [bend(a[root], a[middle], a[end]), bend(b[root], b[middle], b[end])] as const;
    pose[middle] = joint(
      from,
      pose[end],
      mix(distance(a[root], a[middle]), distance(b[root], b[middle]), t),
      mix(distance(a[middle], a[end]), distance(b[middle], b[end]), t),
      Math.abs(bends[0]) > Math.abs(bends[1]) ? bends[0] : bends[1],
    );
  }
  return { ...(pose as Record<Joint | "c" | "b", Point>), flat: a.flat, fixed: a.fixed };
}

const at = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;

/** The figure of a pose, drawn with the strokes of the pictograms. */
export function drawPose(pose: Pose): string {
  const limb = (...points: Point[]) => `M${points.map(at).join("L")}`;
  const near = `M${at(pose.n)}Q${at([2 * pose.c[0] - (pose.n[0] + pose.p[0]) / 2, 2 * pose.c[1] - (pose.n[1] + pose.p[1]) / 2])} ${at(pose.p)}`;
  return (
    `<g fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="${limb(pose.n, pose.E, pose.W)}${limb(pose.p, pose.K, pose.F)}"${pose.flat ? "" : ' opacity=".5"'}/>` +
    `<path d="${near}${limb(pose.n, pose.e, pose.w)}${limb(pose.p, pose.k, pose.f)}"/></g>` +
    `<circle cx="${pose.h[0].toFixed(2)}" cy="${pose.h[1].toFixed(2)}" r="3.7" fill="currentColor"/>`
  );
}
