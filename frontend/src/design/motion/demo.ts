import { between, drawPose, readPose, type Pose } from "./pose";

/** A piece of the picture: fixed, or placed by the figure's hands and feet. */
export type Part = string | ((pose: Pose) => string);

export interface Demo {
  poses: Pose[];
  parts: Part[];
  /** `repeat` goes there and back, `loop` runs in a circle, `hold` only breathes. */
  kind: "repeat" | "loop" | "hold";
  /** Milliseconds from one pose to the next. */
  pace: number;
}

export const repeat = (parts: Part[], ...poses: string[]): Demo => ({ kind: "repeat", pace: 1200, parts, poses: poses.map(readPose) });
export const loop = (pace: number, parts: Part[], ...poses: string[]): Demo => ({ kind: "loop", pace, parts, poses: poses.map(readPose) });
export const hold = (parts: Part[], pose: string): Demo => ({ kind: "hold", pace: 1900, parts, poses: [readPose(pose)] });

/** How long a repeated movement rests at its first and last pose. */
const REST = 350;

const ease = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

/** Where the figure is after `ms` of the demo; it starts over by itself. */
export function poseAt(demo: Demo, ms: number): Pose {
  const { poses, pace, kind } = demo;
  const first = poses[0]!;
  if (kind === "hold") {
    const lift = -0.45 * ease((ms / pace) % 2);
    const raise = ([x, y]: readonly [number, number]) => [x, y + lift] as const;
    // Hands and feet stay; the chest and head move by a breath.
    return { ...first, h: raise(first.h), n: raise(first.n), c: raise(first.c) };
  }
  if (kind === "loop") {
    const step = (ms / pace) % poses.length;
    const index = Math.floor(step);
    const t = step - index;
    // Quick circles such as running keep their speed; slow ones settle in each pose.
    return between(poses[index]!, poses[(index + 1) % poses.length]!, pace < 500 ? t : ease(t));
  }
  const way = (poses.length - 1) * pace;
  let time = ms % (2 * (way + REST));
  if (time >= way + REST) time = Math.max(0, 2 * way + REST - time);
  // One smooth stroke from the first pose to the last, whatever lies between.
  const step = ease(Math.min(time, way) / way) * (poses.length - 1);
  const index = Math.min(Math.floor(step), poses.length - 2);
  return between(poses[index]!, poses[index + 1]!, step - index);
}

export function drawDemo(demo: Demo, pose: Pose): string {
  return demo.parts.map((part) => (typeof part === "string" ? part : part(pose))).join("") + drawPose(pose);
}

/** How far the joints travel between two poses. */
const travel = (a: Pose, b: Pose) =>
  (["h", "p", "w", "W", "f", "F"] as const).reduce((sum, joint) => sum + Math.hypot(a[joint][0] - b[joint][0], a[joint][1] - b[joint][1]), 0);

/**
 * The poses that explain the movement without moving: start and end, or the
 * one that is held. A loop has no end, so its pose farthest from the start is used.
 */
export function stills(demo: Demo): Pose[] {
  const { poses, kind } = demo;
  const first = poses[0]!;
  if (kind === "hold") return [first];
  if (kind === "repeat") return [first, poses.at(-1)!];
  return [first, poses.reduce((far, pose) => (travel(first, pose) > travel(first, far) ? pose : far))];
}

/** The part of the drawing a demo needs: the pictogram's square, or a larger one for jumps and hangs. */
export function frameOf(demo: Demo): string {
  let [left, top, right, bottom] = [-2, -3, 50, 47.5];
  for (const pose of demo.poses) {
    for (const [x, y] of [pose.h, pose.w, pose.W, pose.f, pose.F, pose.b]) {
      left = Math.min(left, x - 5);
      right = Math.max(right, x + 5);
      top = Math.min(top, y - 5);
      bottom = Math.max(bottom, y + 3);
    }
  }
  const size = Math.max(right - left, bottom - top);
  // Centred sideways, standing on the same line at the bottom.
  return `${((left + right - size) / 2).toFixed(1)} ${(bottom - size).toFixed(1)} ${size.toFixed(1)} ${size.toFixed(1)}`;
}
