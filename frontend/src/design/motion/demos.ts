import { ball, band, bar, bench, box, cable, db, floor, kb, line, pad, plate, pulley, ring } from "../icons/kit";
import { hold, loop, repeat, type Demo, type Part } from "./demo";
import type { Point, Pose } from "./pose";

/*
 * How each catalogue exercise moves, keyed by slug. Each demo is what stands
 * around the figure and its key poses, in the notation of pose.ts. The side
 * view faces right unless the pose starts with "<".
 * web/tests/unit/test_exercise_guides.py fails when a slug has no demo here.
 */

/* The body in its usual positions. */
const STAND = "h24.9,7.4 n24.3,12.8 p24,27 f24,44.4";
const SQUAT = "h29.4,19.6 n26.8,24.4 p19.5,36.6 f24,44.4";
const HALF_SQUAT = "h28.5,11.9 n26.4,16.9 p20.8,30 f24,44.4";
const HINGE = "h35.4,21 n30,22.6 p17,28.3 f24,44.4";
const LIFT = "h32.8,22.6 n28.1,25.3 p16.5,33.5 f24,44.4";
const FRONT = "* h24,7 n24,12.5 p24,27 k21.8,35.5 f21,44.4";
const WIDE = "* h24,7 n24,12.5 p24,27 k20,35.5 f17,44.4";
const FRONT_SQUAT = "* h24,16.8 n24,22.2 p24,36 k13.8,35.5 f17,44.4";
const PLANK = "< h9.2,27 n14,29.3 p26.7,35.7 w14,45 f42.5,43.6";
const PLANK_LOW = "< h6.2,38.6 n11.5,39.5 p25.3,41.3 w14,45 f42.5,43.6";
const FOREARMS = "< h8,34.2 n13.3,35.8 p27.2,39 e13,43.8 w5.5,44.6 f44.6,43.8";
const SUPINE = "h7.3,40.6 n12.6,42 p26.8,42.2 f36.5,44.4 w28.2,44.4";
const SUPINE_LONG = "h7.3,40.6 n12.6,42 p26.8,42.2 f44.6,43 w28.2,44.4";
const BENCHED = "h9.3,28.2 n14.5,29.5 p28.6,29.5 f38.5,44.4";
const SEATED = "h17.8,14.8 n17.3,20.2 p17,34.4 f26,44.4";
const FRONT_SEATED = "* h24,12 n24,17.4 p24,31.5 k18,35 f18,44.4";
const KNEELING = "h38,27 n33,29.4 p19.5,35 k19.5,44 f10.5,44.6 w33,45";
const HANG = "* h24,14 n24,19.4 p24,33.4 k22,41 f24.5,47.5 e17.5,14 w15,6";
const PULLED = "* h24,1.6 n24,7.2 p24,21.4 k22,29 f24.5,36 e15,13.6 w15,6";
const LUNGE = "h24.6,7.4 n24,12.8 p23.7,27 f33,44.4 F12,43.6 K16.5,36";
const LUNGE_LOW = "h24.6,14.6 n24,20 p23.7,34.2 f33,44.4 F11,43 K20.5,42.4";
const ON_SIDE = "< h8.6,28.4 n13,31.6 e13,40 w20,44 E13.6,23.6 W14,16";

/* What stands around the figure. */
const FLOOR = floor(2, 46, 46);
const BENCH = bench(7, 41, 33);
const INCLINE = line("M10 20L25 37H41M22 37V45M37 37V45", 2.2, 0.55);
const SEAT = line("M9 38H23M12 38V46", 2.2, 0.55);
const BACKREST = pad("M12.6 18V34");
const HIGH_BAR = line("M5 6H43");
const WALL = (x: number) => line(`M${x} -2V46`, 2.2, 0.55);

/* What moves with the hands and feet. */
const spot = (x: number, y: number, r: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="currentColor" stroke-width="2.2"/>`;
const apart = (pose: Pose) => Math.hypot(pose.w[0] - pose.W[0], pose.w[1] - pose.W[1]) > 1;
const both = (draw: (point: Point) => string) => (pose: Pose) => draw(pose.w) + (apart(pose) ? draw(pose.W) : "");
const dumbbells = both(([x, y]) => db(x, y));
const dumbbellsUpright = both(([x, y]) => db(x, y, true));
const dumbbell = (pose: Pose) => db(pose.w[0], pose.w[1]);
const dumbbellUpright = (pose: Pose) => db(pose.w[0], pose.w[1], true);
const kettlebell = (pose: Pose) => kb(pose.w[0], pose.w[1] + 2.6);
const barEnd = (pose: Pose) => plate(pose.w[0], pose.w[1], 4.8);
const bigPlate = (pose: Pose) => plate(pose.w[0], pose.w[1] + 0.5, 5.8);
const barbell = (pose: Pose) => bar(5, 43, pose.w[1]);
const gripBar = (pose: Pose) => line(`M9 ${pose.w[1]}H39`);
const cableTo = (x: number, y: number) => (pose: Pose) => pulley(x, y) + cable(x, y, pose.w[0], pose.w[1]);
const bandTo = (x: number, y: number) => (pose: Pose) => band(`M${x} ${y}L${pose.w[0]} ${pose.w[1]}`);
const handle = (pose: Pose) => line(`M${pose.w[0]} ${pose.w[1] - 3}V${pose.w[1] + 3}`);
const rings = (pose: Pose) => ring(pose.w[0], pose.w[1], -3) + (apart(pose) ? ring(pose.W[0], pose.W[1], -3) : "");
/** The front of the foot, for movements of the ankle. */
const toe = (x: number, y: number) => (pose: Pose) => line(`M${pose.f[0]} ${pose.f[1]}L${x} ${y}`, 3.4);
const bandAcross = (pose: Pose) => band(`M${pose.w[0]} ${pose.w[1]}L${pose.W[0]} ${pose.W[1]}`);
/** A skipping rope whose middle hangs at the pose's free point. */
const rope = (pose: Pose) => {
  const y = (4 * pose.b[1] - pose.w[1]) / 3;
  return line(`M${pose.w[0]} ${pose.w[1]}C${pose.b[0]} ${y} ${48 - pose.b[0]} ${y} ${pose.W[0]} ${pose.W[1]}`, 1.8, 0.9);
};
const kneeBand = (pose: Pose) => band(`M${pose.k[0]} ${pose.k[1] - 1}L${pose.K[0]} ${pose.K[1] - 1}`);

const F: Part[] = [FLOOR];

/* Movements that several exercises share. */
const curl = (...parts: Part[]) =>
  repeat([FLOOR, ...parts], `${STAND} e23.4,21 w25.6,28.8`, `${STAND} e24.4,21 w30.4,15.4`);
const pull = (...parts: Part[]) => repeat([HIGH_BAR, ...parts], HANG, PULLED);
const row = (parts: Part[], hand = "w22.5,28.5") => repeat([FLOOR, ...parts], `${HINGE} w29.5,38.4`, `${HINGE} ${hand}`);
const seatedRow = (...parts: Part[]) =>
  repeat([SEAT, ...parts], "h18.4,14.8 n17.3,20.2 p15.5,34.2 f32,40.5 w32.6,24", "h15.6,14.6 n15,20 p15.5,34.2 f32,40.5 w20.4,27");
const benchPress = (weight: Part) => repeat([BENCH, weight], `${BENCHED} w16.5,13.8`, `${BENCHED} w18.5,25.4`);
const inclinePress = (weight: Part) =>
  repeat([INCLINE, weight], "h13,13.4 n16.4,17.8 p26,28.6 k35,30.5 f36,40 w18.6,2.6", "h13,13.4 n16.4,17.8 p26,28.6 k35,30.5 f36,40 w21.6,14.6");
const press = (parts: Part[], low = "e15,20.6 w14.6,12.6", high = "e17,9.5 w15,1.8") =>
  repeat([FLOOR, ...parts], `${FRONT} h24,9.4 n24,14.8 p24,28.4 ${low}`, `${FRONT} h24,9.4 n24,14.8 p24,28.4 ${high}`);
const squatHands = (parts: Part[], high: string, low: string) => repeat([FLOOR, ...parts], `${STAND} ${high}`, `${SQUAT} ${low}`);
const deadlift = (weight: Part) => repeat([FLOOR, weight], `${LIFT} w28,39.4`, `${STAND} w26,28.6`);
const romanian = (weight: Part) => repeat([FLOOR, weight], `${STAND} w26.4,28.6`, `${HINGE} w28.6,38.3`);
const lunge = (parts: Part[], hands: string) =>
  repeat([FLOOR, ...parts], `${STAND} F23.5,44.4 K24,36 ${hands} w24.6,28.4`, `${LUNGE_LOW} w24.6,35.6`);
const bridge = (far = "", farUp = "") =>
  repeat(F, `${SUPINE} ${far}`, `h7.3,40.6 n12.6,42 p25.2,34.6 f36.5,44.4 w28.2,44.4 ${farUp}`);
const jump = (up: string) => loop(620, F, `${SQUAT} w17,31`, up, `${STAND} w25,28`);
const walk = (parts: Part[], arms: string, armsAcross = arms) =>
  loop(480, [FLOOR, ...parts],
    `h24.9,8.4 n24.3,13.8 p23.6,28 f30.5,44.2 F16.5,43.6 ${arms}`,
    `h24.9,7.4 n24.3,12.8 p23.6,27 f23.6,44.4 F20,40.4 ${armsAcross}`,
    `h24.9,8.4 n24.3,13.8 p23.6,28 f16.5,43.6 F30.5,44.2 ${arms}`,
    `h24.9,7.4 n24.3,12.8 p23.6,27 f20,40.4 F23.6,44.4 ${armsAcross}`);
const machineLegs = (from: string, to: string) => repeat([line("M15 34H33M24 34V46", 2.2, 0.55), (pose) => pad(`M${pose.k[0] - 2.8} ${pose.k[1] - 5}V${pose.k[1] + 4}`) + pad(`M${pose.K[0] + 2.8} ${pose.K[1] - 5}V${pose.K[1] + 4}`)],
  `* h24,11 n24,16.4 p24,30.4 e18,23 w17,30 ${from}`, `* h24,11 n24,16.4 p24,30.4 e18,23 w17,30 ${to}`);

export const DEMOS: Record<string, Demo> = {
  /* arms */
  "bicep-curl": curl(dumbbell),
  "barbell-curl": curl(bigPlate),
  "hammer-curl": curl(dumbbellUpright),
  "preacher-curl": repeat([pad("M23.5 21L31 30"), line("M10 38H24M17 38V46M27.5 27V46", 2.2, 0.55), dumbbell],
    "h22,11 n21,16.4 p17,30 k27,33 f26,44.4 e28,22.6 w34.6,28", "h22,11 n21,16.4 p17,30 k27,33 f26,44.4 e28,22.6 w29.4,14.4"),
  "incline-dumbbell-curl": repeat([line("M9.6 16L18.6 35.4H31M27 35.4V46M13 24V46", 2.2, 0.55), dumbbell],
    "h13,10.4 n15.6,15.4 p21.5,28.6 k30.5,29.6 f31,44.4 e16.4,23.4 w17.4,31.4", "h13,10.4 n15.6,15.4 p21.5,28.6 k30.5,29.6 f31,44.4 e16.4,23.4 w23.4,19.4"),
  "cable-curl": curl(cableTo(42, 43)),
  "band-curl": curl((p) => band(`M25 44.8Q32 36 ${p.w[0]} ${p.w[1]}`)),
  "reverse-curl": curl(barEnd),
  "wrist-curl": repeat([line("M8 38H22M12 38V46", 2.2, 0.55), (p) => line(`M31 32.6L${p.W[0]} ${p.W[1]}`, 3) + plate(p.W[0], p.W[1], 3.4)],
    "h26,13.4 n22,17 p15,29.4 f28,44.4 k28,35 e23.4,25.6 w31,31 E23.4,25.6 W34,34.4", "h26,13.4 n22,17 p15,29.4 f28,44.4 k28,35 e23.4,25.6 w31,31 E23.4,25.6 W35,28"),
  "reverse-wrist-curl": repeat([line("M8 38H22M12 38V46", 2.2, 0.55), (p) => line(`M31 32.6L${p.W[0]} ${p.W[1]}`, 3) + db(p.W[0], p.W[1])],
    "h26,13.4 n22,17 p15,29.4 f28,44.4 k28,35 e23.4,25.6 w31,31 E23.4,25.6 W34,34.4", "h26,13.4 n22,17 p15,29.4 f28,44.4 k28,35 e23.4,25.6 w31,31 E23.4,25.6 W35,28"),
  "tricep-pushdown": repeat([FLOOR, cableTo(33, -1), (p) => line(`M${p.w[0] - 3} ${p.w[1]}H${p.w[0] + 3}`)],
    `${STAND} e24.8,20.8 w31.6,17`, `${STAND} e24.8,20.8 w28.8,27.8`),
  "overhead-triceps-extension": repeat([FLOOR, dumbbellUpright],
    `${STAND} h26,9.6 n24.3,14.8 p24,28 e24,6.8 w23.6,-0.4`, `${STAND} h26,9.6 n24.3,14.8 p24,28 e23.4,6.8 w16.6,10.6`),
  "skull-crusher": repeat([BENCH, barEnd], `${BENCHED} e15.6,21.6 w15.4,13.8`, `${BENCHED} e14.6,21.6 w7.4,19.6`),
  "triceps-kickback": repeat([line("M34 37H46M42 37V46", 2.2, 0.55), dumbbell],
    `${HINGE} e22.4,24.4 w22.8,32.2 E34,29 W38,35.6`, `${HINGE} e22.4,24.4 w14.6,25.8 E34,29 W38,35.6`),
  "close-grip-bench-press": benchPress((p) => barEnd(p)),
  "bench-dips": repeat([box(27, 28, 17, 18), FLOOR], "h22.8,9 n22.6,14.4 p20.6,28.4 f5,44.2 w28.4,27.4", "h22.4,16.8 n22.4,22.2 p20.6,36.4 f5,44.2 w28.4,27.4 e30.4,20"),

  /* back */
  "pull-ups": pull(),
  "chin-up": repeat([HIGH_BAR], `${HANG} e20.4,12.8 w19.5,6`, `${PULLED} e18.6,14 w19.5,6`),
  "eccentric-pull-up": { ...repeat([HIGH_BAR], PULLED, HANG), pace: 2200 },
  "band-assisted-pull-up": pull((p) => band(`M16 6Q14 ${p.f[1] - 6} ${p.f[0]} ${p.f[1] + 1}M32 6Q34 ${p.f[1] - 6} ${p.F[0]} ${p.F[1] + 1}`)),
  "scapular-pull-up": repeat([HIGH_BAR], "* h24,15.6 n24,19.6 p24,33.8 k22,41 f24.5,47.5 e18.4,13 w15,6", "* h24,10.4 n24,16.6 p24,30.8 k22,38.4 f24.5,45 e17.4,12 w15,6"),
  "inverted-row": repeat([line("M29 16H45M45 16V46", 2.2, 0.55), spot(34, 16, 1.6), FLOOR], "> h38,29.2 n33.6,32.2 p20.4,37.4 f4,44 w34,16.4", "> h35.4,17.4 n31.4,21.2 p19.4,29 f4,44 w34,16.4 e37,24"),
  "ring-row": repeat([(p) => ring(p.w[0], p.w[1], -3), FLOOR], "> h38,29.2 n33.6,32.2 p20.4,37.4 f4,44 w34,16.4", "> h36.4,18.6 n32,21.8 p19.6,29.4 f4,44 w31,24.6 e36.4,27"),
  "lat-pulldown": repeat([line("M24 -3V0", 1.6), line("M15 35H33", 2.2, 0.55), gripBar],
    `${FRONT_SEATED} h24,14 n24,19.4 e17,12 w14,4.6`, `${FRONT_SEATED} h24,14 n24,19.4 e15,26 w13.6,18`),
  "straight-arm-pulldown": repeat([FLOOR, cableTo(43, -1)], `${STAND} h27.6,8.2 n25.8,13.4 p21.6,27 w39.6,6.6`, `${STAND} h27.6,8.2 n25.8,13.4 p21.6,27 w30,28.4`),
  "seated-row": seatedRow(line("M35 34V46", 2.4), cableTo(46, 25), handle),
  "barbell-row": row([bigPlate], "w24.6,29.6"),
  "dumbbell-row": repeat([line("M12 35H42M16 35V46M38 35V46", 2.2, 0.55), dumbbell],
    "h37.8,17.4 n32.6,19.4 p18.6,24.6 f22,44.4 K17,34 F8,34 E35,27 W35,34 w32,35", "h37.8,17.4 n32.6,19.4 p18.6,24.6 f22,44.4 K17,34 F8,34 E35,27 W35,34 e23,17.6 w23.4,25.6"),
  "chest-supported-row": repeat([pad("M17 41L32 25"), line("M25 34V46", 2.2, 0.55), dumbbell],
    "h34.6,14.6 n30.4,18.2 p18,31 k11,38.4 f6,45 w31.4,34", "h34.6,14.6 n30.4,18.2 p18,31 k11,38.4 f6,45 e22.6,17 w25.6,25"),
  "t-bar-row": repeat([FLOOR, (p) => line(`M4 45L${p.w[0] + 6} ${p.w[1] - 2.4}`) + plate(p.w[0] + 4, p.w[1] - 1.6, 4.4)], `${HINGE} w29.5,38`, `${HINGE} w25.6,29`),
  "machine-row": repeat([pad("M21.6 18V32"), SEAT, line("M42 6V46", 2.2, 0.55), handle],
    `${SEATED} n16.8,20.2 h17.6,14.8 w32.6,20.6`, `${SEATED} n16.8,20.2 h17.6,14.8 e11.4,25.4 w19.2,24`),
  "band-row": repeat([FLOOR, bandTo(40, 40)], "h18.4,24 n17.2,29.4 p15.5,43.4 k29,42.4 f40,43 w31.6,34", "h16.4,24 n15.4,29.4 p15.5,43.4 k29,42.4 f40,43 w20.6,36.6"),
  "renegade-row": repeat([FLOOR, both(([x, y]) => db(x, y - 0.6))], `${PLANK} w14,43.6 W14.4,43.6`, `${PLANK} e21.6,24 w22,31.8 W14.4,43.6 E14.2,36.4`),
  "face-pull": repeat([FLOOR, cableTo(45, 8)], `${STAND} e31,10.6 w38.6,9`, `${STAND} e24.6,10.8 w32,8.8`, `${STAND} e17.4,10.6 w28,8.4`),
  "band-pull-apart": repeat([FLOOR, bandAcross], `${FRONT} e22,12.6 w20,13.4`, `${FRONT} e16,13 w8,13`),
  "prone-y-raise": repeat(F, "< h11.6,41.6 n17,42.6 p31,43 f48,44 w2,44.4", "< h11.4,40.6 n17,42.2 p31,43 f48,44 w2.4,35.6"),
  "barbell-shrug": repeat([FLOOR, barbell], `${FRONT} n24,13.4 e18.8,21 w17.6,29`, `${FRONT} h24,6.6 n24,10 e18.8,17.6 w17.6,25.6 p24,27`),
  "dumbbell-shrug": repeat([FLOOR, dumbbellsUpright], `${FRONT} n24,13.4 e18.4,21 w17,29`, `${FRONT} h24,6.6 n24,10 e18.4,17.6 w17,25.6 p24,27`),
  superman: repeat(F, "< h11.6,41.4 n17,42.6 p31,43 f48,44 w2,44.4", "< h11,36 n16.4,38.2 p30,43 c22.6,42 f46.6,37 w1.6,33.4"),
  "arch-hold": hold(F, "< h11,36 n16.4,38.2 p30,43 c22.6,42 f46.6,37 w1.6,33.4"),
  "dead-hang": hold([HIGH_BAR], HANG),

  /* chest */
  "push-ups": repeat(F, PLANK, PLANK_LOW),
  "knee-push-up": repeat(F, "< h9.2,26.8 n14,29.4 p25,38.4 k32,44 f40,39.6 w14,45", "< h5.6,38.4 n11,39.6 p24.2,42.4 k32,44 f40,39.6 w14,45"),
  "incline-push-up": repeat([box(4, 31, 13, 15), FLOOR], "< h9.6,12.8 n13.6,16.4 p24.4,25.8 f38,44 w12.4,31", "< h6.6,20.8 n11.2,23.6 p23.2,31.4 f38,44 w12.4,31"),
  "decline-push-up": repeat([box(35, 32, 11, 14), FLOOR], "< h8.8,29.4 n14.2,29.2 p28.4,29 f45.6,30 w14,45", "< h6,42 n11.4,40.4 p25,36.4 f42.6,31 w14,45"),
  "diamond-push-up": repeat([FLOOR, line("M24 42.4l2.2 2.4-2.2 2.4-2.2-2.4z", 1.6)],
    "* h24,20.6 n24,26 p24,31 k22,34 f21,37 e18.4,34.4 w22.4,44.4", "* h24,31 n24,36 p24,38 k22,39 f21,40 e14.6,37.4 w22.4,44.4"),
  "archer-push-up": loop(1200, F,
    "= h24,20.6 n24,26 p24,31 k22,34 f21,37 K26,34 F27,37 e16.4,34 w8,44.6 E31.6,34 W40,44.6",
    "= h15,29 n16,34.4 p20,35.6 k20.4,38 f21,40 K24,38 F27,40 e7.4,37.4 w8,44.6 E28,39.4 W40,44.6",
    "= h24,20.6 n24,26 p24,31 k22,34 f21,37 K26,34 F27,37 e16.4,34 w8,44.6 E31.6,34 W40,44.6",
    "= h33,29 n32,34.4 p28,35.6 k24,38 f21,40 K27.6,38 F27,40 e20,39.4 w8,44.6 E40.6,37.4 W40,44.6"),
  "plyometric-push-up": loop(520, F, PLANK_LOW, PLANK, "< h9.4,20.4 n14,23.4 p26.4,31.4 w14.4,37.6 f42.5,43.6", PLANK),
  "bench-press": benchPress(barEnd),
  "incline-barbell-bench-press": inclinePress(barEnd),
  "dumbbell-bench-press": benchPress(dumbbell),
  "incline-dumbbell-press": inclinePress(dumbbell),
  "machine-chest-press": repeat([SEAT, BACKREST, line("M42 4V46", 2.2, 0.55), handle], `${SEATED} e12.6,27 w20.4,23`, `${SEATED} e25,21.4 w32.8,21.6`),
  dips: repeat([line("M6 27H16M32 27H42M8 27V46M40 27V46")], "* h24,6.6 n24,12 p24,26 k22,34 f25,41 e17.4,18.6 w14,26", "* h24,14 n24,19.4 p24,33.4 k22,41 f25,46 e12.4,18.4 w14,26"),
  "ring-dip": repeat([rings], "* h24,6.6 n24,12 p24,26 k22,34 f25,41 e17.4,18.6 w15,26", "* h24,14 n24,19.4 p24,33.4 k22,41 f25,46 e12.4,18.4 w15,26"),
  "dumbbell-fly": repeat([line("M19 14H29V38H19Z", 1.6, 0.4), dumbbellsUpright],
    "* h24,11 n24,16.4 p24,31 k19,38 f18,45.6 e20,13.6 w22,8", "* h24,11 n24,16.4 p24,31 k19,38 f18,45.6 e15.4,17.6 w7.6,16.4"),
  "cable-fly": repeat([FLOOR, (p) => pulley(1, 2) + pulley(47, 2) + cable(1, 2, p.w[0], p.w[1]) + cable(47, 2, p.W[0], p.W[1])], `${FRONT} e15.8,14.6 w8.4,12`, `${FRONT} e17,19.6 w22.6,25`),
  "pec-deck": repeat([line("M15 34H33M24 34V46", 2.2, 0.55), (p) => line(`M${p.w[0]} ${p.w[1] - 4}V${p.w[1] + 3}M${p.W[0]} ${p.W[1] - 4}V${p.W[1] + 3}`)], `${FRONT_SEATED} e15.6,18.4 w8,16.4`, `${FRONT_SEATED} e18,21.4 w22.4,17`),
  "dumbbell-pullover": repeat([BENCH, dumbbellUpright], `${BENCHED} e15.6,21.6 w16.8,13.8`, `${BENCHED} e8.8,23.4 w1.4,24.6`),
  "medicine-ball-chest-pass": loop(520, [FLOOR, (p) => ball(p.b[0], p.b[1], 4)],
    `${STAND} F19,44.2 w29.4,18.4 b32,17.4`, `h27.6,8.4 n26.4,13.8 p24.4,27.6 f30,44.4 F17,43.6 w41.6,14.6 b44.4,14`, `h27.6,8.4 n26.4,13.8 p24.4,27.6 f30,44.4 F17,43.6 w40.6,17.6 b56,13`, `${STAND} F19,44.2 w34,19 b56,13`),

  /* core */
  plank: hold(F, FOREARMS),
  "high-plank": hold(F, PLANK),
  "rkc-plank": hold(F, `${FOREARMS} w6.4,42.6`),
  "bear-plank": hold(F, `${KNEELING} p19.5,32 k21.6,40.8 f12.6,43.8`),
  "hollow-body-hold": hold(F, "h8.4,35.6 n13,38.6 p26,43 c19.4,42.4 f43,37.6 w-1.4,32"),
  "dead-bug": loop(1100, F,
    "h7.3,40.6 n12.6,42 p26.8,42.2 k27.4,33.2 f36.4,33.4 w13.4,26.2",
    "h7.3,40.6 n12.6,42 p26.8,42.2 k27.4,33.2 f36.4,33.4 w13.4,26.2 K35.6,40.4 F44.4,41.4 E6,36.6 W-1.4,37.6",
    "h7.3,40.6 n12.6,42 p26.8,42.2 k27.4,33.2 f36.4,33.4 w13.4,26.2",
    "h7.3,40.6 n12.6,42 p26.8,42.2 K27.4,33.2 F36.4,33.4 W13.4,26.2 E13,34 k35.6,40.4 f44.4,41.4 e6,36.6 w-1.4,37.6"),
  "ab-wheel-rollout": repeat([FLOOR, (p) => spot(p.w[0], 42, 3.4)], "h31.4,23.4 n27,26.6 p15,34.4 c21.4,28.6 k11.6,44 f3,44.4 w31,41.6", "h38.4,32.8 n33.4,34.8 p20,39.4 k11.6,44 f3,44.4 w46,41.6"),
  "side-plank": hold(F, `${ON_SIDE} p26.2,36.6 f42.6,43.6`),
  "side-plank-hip-dip": repeat(F, `${ON_SIDE} p26.2,36 f42.6,43.6`, `${ON_SIDE} h8.6,30 n13.2,33 p25.6,41.6 f42.6,43.6`),
  "suitcase-carry": walk([kettlebell], "w24.8,28.8 W23,28.6"),
  "bird-dog": loop(1200, F, KNEELING,
    `${KNEELING} W33,45 E32.6,37.2 K19.5,44 F10.5,44.6 e40.4,27 w48,26 k11,32.4 f2,31.4`, KNEELING,
    `${KNEELING} E40.4,27 W48,26 K11,32.4 F2,31.4`),
  "plank-shoulder-tap": loop(700, F, `${PLANK} W14,45`, `${PLANK} W14,45 e7.4,34 w13.4,34`, `${PLANK} W14,45`, `${PLANK} E7.4,34 W13.4,34`),
  "pallof-press": repeat([FLOOR, cableTo(46, 18)], `${WIDE} e17.6,19.6 w23.4,18`, `${WIDE} e19,23 w23.4,27.4`),
  "bicycle-crunch": loop(620, F,
    "h12.6,33 n17,36.4 p27,43 e22.6,30.4 w14.6,31.6 E20,28.8 W13,31 k25.4,34 f34,35.6 K36,41 F45,40",
    "h12.6,33 n17,36.4 p27,43 e20,28.8 w13,31 E22.6,30.4 W14.6,31.6 k36,41 f45,40 K25.4,34 F34,35.6"),
  "russian-twist": repeat([FLOOR, (p) => ball(p.w[0], p.w[1], 3.6)], "= h15,22.4 n17,27.6 p24,40 k33,35 f40,42 e12.4,34 w14.6,41", "= h16.4,22 n18,27.4 p24,40 k33,35 f40,42 e25,31.4 w32,30"),
  "cable-woodchop": repeat([FLOOR, cableTo(3, -1)], `${WIDE} h22.6,7 w10,7.4 W10,7.4 E16.8,9.6 e15,11`, `${WIDE} h26,8.4 n25.4,13.8 p24.4,28 w36.4,26 W36.4,26 e29.6,21.4 E31.6,19`),
  "medicine-ball-rotational-throw": loop(560, [FLOOR, WALL(47), (p) => ball(p.b[0], p.b[1], 3.8)],
    `${WIDE} n23,14 h21.6,8.8 p22,28.6 e18.6,21 w14,26 E19,22 W14,26 b12,26.4`, `${WIDE} n25,13.4 h26,8 p25.6,27.4 e30.4,17.4 w37.4,18.6 E31,17 W37.4,18.6 b40,18.4`,
    `${WIDE} n25,13.4 h26,8 p25.6,27.4 e30.4,17.4 w37.4,18.6 E31,17 W37.4,18.6 b43.4,17.4`, `${WIDE} n24,13.6 h24,8.2 p24,28 e27,21 w30,24 E27,21 W30,24 b32,24`),
  crunches: repeat(F, `${SUPINE} e10,35.4 w6.6,38`, "h13.2,33.2 n16.8,37.2 p26.8,42.2 c21.4,41.4 f36.5,44.4 e18.6,29.4 w12,30.6"),
  "reverse-crunch": repeat(F, `${SUPINE} k27.4,33.2 f36.4,33.6`, "h7.3,40.6 n12.6,42 p25.6,37.4 c19.6,42 k19.4,30.8 f26.4,25.2 w28.2,44.4"),
  "sit-up": repeat(F, `${SUPINE} e10,35.4 w6.6,38`, "h26,22.6 n25.4,28 p26.8,42.2 f36.5,44.4 e30.6,24 w28,19"),
  "v-up": repeat(F, "h7.3,41.4 n12.6,42.6 p26.8,43 f44.6,43.8 w-3,42.6", "h18.6,27.4 n19.6,32.4 p26.8,43 f38,29.4 w33.4,26.4"),
  "lying-leg-raise": repeat(F, `${SUPINE_LONG} f44.4,40`, `${SUPINE_LONG} f28.4,24.6`),
  "flutter-kicks": loop(380, F, `${SUPINE_LONG} f44.2,36.4 F44.6,41`, `${SUPINE_LONG} f44.6,41 F44.2,36.4`),
  "hanging-knee-raise": repeat([line("M14 2H36")], "h26,12.8 n24,17.4 p24,31.6 f23,49 w24,2", "h26,12.8 n24,17.4 p23,31.4 k30.4,25.6 f34,34 w24,2"),
  "hanging-leg-raise": repeat([line("M14 2H36")], "h26,12.8 n24,17.4 p24,31.6 f23,49 w24,2", "h26,12.8 n24,17.4 p22.6,31.4 f40.4,29.6 w24,2"),
  "cable-crunch": repeat([FLOOR, cableTo(38, -1)], "h27.6,15.6 n25,20.4 p19,33.4 k19.6,42.6 f10.6,44.4 e30.6,19.6 w30.4,13.6", "h35,32.4 n30.4,29.8 p18.4,34 c25.4,28.4 k19.6,42.6 f10.6,44.4 e35,36 w38.6,30.4"),

  /* full body */
  burpee: loop(620, F, `${STAND} w25,28.6`, "h27.8,27.8 n25.4,31.4 p13.4,36.4 f23,44.4 w29,45", "h40.8,27 n36,29.3 p23.3,35.7 w36,45 f7.5,43.6", "h43.8,38.6 n38.5,39.5 p24.7,41.3 w36,45 f7.5,43.6", "h40.8,27 n36,29.3 p23.3,35.7 w36,45 f7.5,43.6", "h27.8,27.8 n25.4,31.4 p13.4,36.4 f23,44.4 w29,45", "h24.9,1.6 n24.3,7 p24,21.2 f23.4,38.6 w26,-8.4"),
  "squat-to-press": repeat([FLOOR, dumbbells], `${FRONT_SQUAT} e17,28 w16.4,20`, `${WIDE} e16.4,18.4 w16,10.4`, `${WIDE} e17.4,7.4 w16,0`),
  "wall-ball": loop(700, [FLOOR, WALL(47), (p) => ball(p.b[0], p.b[1], 4)], `${SQUAT} w34,25 b37,23.4`, `${STAND} w32,-0.6 b35,-3.4`, `${STAND} w31.6,0.4 b42.4,-10`, `${STAND} w32,2.6 b35.4,0`),
  "medicine-ball-slam": loop(560, [FLOOR, (p) => ball(p.b[0], p.b[1], 4)], `${STAND} w26.6,-2.6 b27.6,-5.6`, "h32.4,15.4 n28.4,19 p17.4,28 f23,44.4 w36,31 b37,34.4", "h32.4,15.4 n28.4,19 p17.4,28 f23,44.4 w33,33.6 b38,41.6", "h34.4,24.6 n30,27.6 p17.4,34.8 f24,44.4 w36.4,40 b38,41.6"),
  "kettlebell-swing": repeat([FLOOR, kettlebell], "h33.6,17.4 n28.9,20.2 p16.6,27.4 f23,44.4 e23,26.6 w17.6,33", `${STAND} f23,44.4 e31.4,15.6 w39.4,16.4`),
  "kettlebell-clean": repeat([FLOOR, kettlebell], "h33.6,17.4 n28.9,20.2 p16.6,27.4 f23,44.4 e23,26.6 w17.6,33", `${STAND} f23,44.4 e25.6,20.8 w29.8,14.4`),
  "kettlebell-snatch": repeat([FLOOR, kettlebell], "h33.6,17.4 n28.9,20.2 p16.6,27.4 f23,44.4 e23,26.6 w17.6,33", `${STAND} f23,44.4 e31,17 w30,11`, `${STAND} f23,44.4 e25.6,4.8 w26,-3.6`),
  "turkish-get-up": { ...repeat([FLOOR, (p) => kb(p.w[0], p.w[1] - 2.6)], "h7.3,40.6 n12.6,42 p26.8,42.2 f36.5,44.4 K35.8,43 F44.6,43.6 e13,34 w13.2,26 E12,44 W4,44.4", "h16.4,24.6 n15.4,30 p24.6,41.4 f34,44.4 K33.6,43 F42.6,43.8 e16,22 w16.4,14 E11.4,37 W8,44", "h20.6,15 n20,20.4 p21,34.4 f31,44.4 K18.6,43 F9.6,44 e21,12.4 w21.4,4.4 E16,27.4 W16.4,35", `${STAND} F21,44.4 e25,4.8 w25.4,-3.2 E22.4,21 W22.6,29`), pace: 1300 },
  "power-clean": repeat([FLOOR, bigPlate], `${LIFT} w28,39`, `${HINGE} h33.4,13.6 n29.2,17 p17.4,25.4 w28,32.4`, "h25.4,5.4 n24.2,10.8 p24,25 f24,42.6 e24.4,18 w28.4,24", "h27.6,13 n26,18.2 p20.8,31.2 f24,44.4 e33.6,20.6 w29.4,17"),
  "farmer-walk": walk([dumbbells], "w24.8,28.6 W23,28.8"),
  "overhead-carry": walk([(p) => db(p.w[0], p.w[1])], "e25,5.6 w25.4,-2 W23,28.8"),
  "sled-push": loop(480, [FLOOR, line("M38 16V44H48")],
    "h33.4,15.4 n29.4,19 p18.6,28.2 w38,22 f23.6,44.4 F4.6,43.4", "h33.4,14.6 n29.4,18.2 p18.6,27.4 w38,22 f12.6,44 F16,39", "h33.4,15.4 n29.4,19 p18.6,28.2 w38,22 f4.6,43.4 F23.6,44.4", "h33.4,14.6 n29.4,18.2 p18.6,27.4 w38,22 f16,39 F12.6,44"),
  "sled-drag": loop(480, [FLOOR, line("M-1 44H9L11 38"), (p) => line(`M10.6 39L${p.p[0]} ${p.p[1]}`, 1.5)],
    "h33.6,11 n30.6,15.4 p24.6,28.2 e29.4,23 w34,28.6 E26,22 W22.4,28 f33,44.4 F14.6,43.2", "h33.6,10.2 n30.6,14.6 p24.6,27.4 w28.6,30 f24,44.4 F22,39", "h33.6,11 n30.6,15.4 p24.6,28.2 E29.4,23 W34,28.6 e26,22 w22.4,28 f14.6,43.2 F33,44.4", "h33.6,10.2 n30.6,14.6 p24.6,27.4 w28.6,30 f22,39 F24,44.4"),
  "battle-rope-waves": loop(260, [FLOOR, (p) => line(`M${p.w[0]} ${p.w[1]}q3 ${p.w[1] - 24} 6 ${(24 - p.w[1]) * 0.4 + 3}T52 40`, 1.8) + line(`M${p.W[0]} ${p.W[1]}q3 ${p.W[1] - 24} 6 ${(24 - p.W[1]) * 0.4 + 4}T52 42`, 1.8, 0.6)],
    `${HALF_SQUAT} e27.6,24.6 w34,20 E27,25 W32.6,29.4`, `${HALF_SQUAT} e27,25 w32.6,29.4 E27.6,24.6 W34,20`),
  sprint: loop(230, F,
    "h31.4,8.4 n28.4,13 p23,26 k31.6,28.6 f28.6,37 K17.4,33 F10.6,38.6 e21,16.6 w19.4,24 E33,19.4 W37,12.8",
    "h31.4,9.4 n28.4,14 p23,27 k29.4,33.4 f29.6,42.4 K20.6,35.6 F12,33 e25.6,21.4 w29.6,27.6 E26.4,21.8 W32.4,26",
    "h31.4,8.4 n28.4,13 p23,26 K31.6,28.6 F28.6,37 k17.4,33 f10.6,38.6 E21,16.6 W19.4,24 e33,19.4 w37,12.8",
    "h31.4,9.4 n28.4,14 p23,27 K29.4,33.4 F29.6,42.4 k20.6,35.6 f12,33 E25.6,21.4 W29.6,27.6 e26.4,21.8 w32.4,26"),
  "high-knees": loop(280, F, `${STAND} k32.6,25.6 f31.6,34.6 K24.4,36 F24,44.4 e20,19.6 w19,27.4 E28,19.8 W33,13.8`, `${STAND} K32.6,25.6 F31.6,34.6 k24.4,36 f24,44.4 E20,19.6 W19,27.4 e28,19.8 w33,13.8`),
  "lateral-shuffle": loop(300, F,
    "= h18,12.4 n18,17.8 p18,31.6 k10,35.6 f9,44.4 K26,35.6 F27,44.4 e12,24 w16,29 E24,24 W20,29", "= h23,11.6 n23,17 p23,30.8 k17.4,36 f18,44.4 K28.6,36 F28,44.4 e17,23.2 w21,28.2 E29,23.2 W25,28.2",
    "= h29,12.4 n29,17.8 p29,31.6 k21,35.6 f20,44.4 K37,35.6 F38,44.4 e23,24 w27,29 E35,24 W31,29", "= h23,11.6 n23,17 p23,30.8 k17.4,36 f18,44.4 K28.6,36 F28,44.4 e17,23.2 w21,28.2 E29,23.2 W25,28.2"),
  "bear-crawl": loop(520, F, `${KNEELING} p19.5,32 w37.4,45 W29.6,45 k19,40.6 f9.4,43.6 K23.6,40 F15.4,43.8`, `${KNEELING} p19.5,31.6 w33.4,45 W33.6,42 k21.6,40 f13,42 K21.4,40.2 F12.4,43.8`, `${KNEELING} p19.5,32 w29.6,45 W37.4,45 k23.6,40 f15.4,43.8 K19,40.6 F9.4,43.6`, `${KNEELING} p19.5,31.6 w33.6,42 W33.4,45 k21.4,40.2 f12.4,43.8 K21.6,40 F13,42`),
  inchworm: { ...repeat(F, "h15.4,7.4 n14.8,12.8 p14.4,27 f14.4,44.4 w16,28.6", "h26.2,35.4 n21,33.4 p13.6,27.4 c19.6,27.6 f14.4,44.4 e18.4,39.4 w20,45", "h36.4,31 n31,30.6 p19.6,28.6 f12.4,43.8 w31.6,45", "h43.8,27 n39,29.3 p26.3,35.7 w39,45 f10.5,43.6"), pace: 1000 },
  "mountain-climbers": loop(300, F, `${PLANK} f24,42.4 F42.5,43.6`, `${PLANK} f42.5,43.6 F24,42.4`),
  "jump-rope": loop(170, [FLOOR, rope],
    `${FRONT} e18.4,20 w14.6,26 b7,45.8`, `* h24,5 n24,10.5 p24,25 k21.8,33.5 f21,42 e18.4,18 w14.6,24 b4,37`, `${FRONT} e18.4,20 w14.6,26 b4,13`, `${FRONT} e18.4,20 w14.6,26 b6,-2`, `${FRONT} e18.4,20 w14.6,26 b4,13`, `${FRONT} e18.4,20 w14.6,26 b4,36`),
  "jumping-jacks": loop(420, F, "* h24,7 n24,12.5 p24,27 k22.6,35.6 f22.4,44.4 e18.4,19.6 w17.4,27.6", "* h24,8 n24,13.5 p24,28 k18.4,35.6 f13.4,43.4 e16.4,8.6 w17.4,0.6"),
  "jump-squat": jump("h24.9,1.4 n24.3,6.8 p24,21 f23.4,38.6 w20,22"),
  "jumping-lunge": loop(480, F, `${LUNGE_LOW} w30,30 W19,33`, "h24.6,3 n24,8.4 p23.7,22.6 f26,38.6 F21,38 w27,23 W22,23.6", "h24.6,14.6 n24,20 p23.7,34.2 F33,44.4 f11,43 k20.5,42.4 K32.4,35.4 w19,33 W30,30", "h24.6,3 n24,8.4 p23.7,22.6 f21,38 F26,38.6 w22,23.6 W27,23"),
  "box-jump": loop(560, [box(28, 31, 17, 15), FLOOR], "h16.4,18.4 n14,23 p6.6,35 f11,44.4 w5.4,31", "h22,3.6 n20.4,8.8 p16,22.2 k24,26 f19.6,33.4 w34,4.6", "h41,11.6 n38.6,16.4 p31,28.4 k39,27 f36.6,30 w45,27", "h37.6,-7.4 n37,-2 p36.7,12.2 f36.6,29.6 w38,13.4", "h41,11.6 n38.6,16.4 p31,28.4 k39,27 f36.6,30 w45,27", "h16.4,18.4 n14,23 p6.6,35 f11,44.4 w5.4,31"),
  "broad-jump": loop(560, F, "h15.4,19.6 n12.8,24.4 p5.5,36.6 f10,44.4 w3,31", "h31,7.6 n27.4,11.6 p17.6,22 k21,31 f13,36 w41,4.6", "h41,22 n37.4,26 p27.6,36 f36,44.4 w47,34", "h36.9,7.4 n36.3,12.8 p36,27 f36,44.4 w37,28.6"),
  "tuck-jump": jump("h25.4,1 n24.4,6.4 p21.6,20.2 k30,17.4 f26.4,25.6 w32.6,18.6"),
  "skater-jump": loop(560, F,
    "= h12.6,13.4 n14,18.6 p14.6,32.6 k10,37 f12,44.4 K22,37.4 F26,42.4 e9,24.6 w13,30 E21,22 W25,27", "= h22,6.4 n22.6,11.8 p24,25.4 k18,31.4 f15.4,39 K30,31.4 F33.4,38.6 e16,17 w11,22 E29,17 W34,22",
    "= h35.4,13.4 n34,18.6 p33.4,32.6 k26,37.4 f22,42.4 K38,37 F36,44.4 e27,22 w23,27 E39,24.6 W35,30", "= h26,6.4 n25.4,11.8 p24,25.4 k18,31.4 f14.6,38.6 K30,31.4 F32.6,39 e19,17 w14,22 E32,17 W37,22"),
  "depth-jump": loop(480, [box(1, 28, 13, 18), FLOOR], "h9.9,-10.4 n9.3,-5 p9,9.2 f8.6,26.6 w10,10.6", "h20.9,-3 n20.3,2.4 p19,16.4 f24,32 F16,30 w26,14", "h31.6,18 n29.2,22.8 p22,35 f27,44.4 w20,31", "h27.9,1.4 n27.3,6.8 p27,21 f26.6,38.6 w30,-8.4", "h31.6,18 n29.2,22.8 p22,35 f27,44.4 w20,31", "h27.9,7.4 n27.3,12.8 p27,27 f27,44.4 w28,28.6"),

  /* lower body */
  squat: squatHands([], "w25,28.6", "w42,22.4"),
  "barbell-back-squat": repeat([FLOOR, (p) => bar(4, 44, p.n[1] + 0.4)], `${WIDE} e16.4,18.6 w14.4,12.8`, `${FRONT_SQUAT} e16.4,28.4 w14.4,22.6`),
  "barbell-front-squat": squatHands([barEnd], "h23.2,7.6 e32,14.6 w27.4,12", "h27.6,19 e34.6,25.4 w29.8,23.4"),
  "goblet-squat": squatHands([(p) => kb(p.w[0] + 1.6, p.w[1] + 1)], "e26.4,21 w29,14.8", "e30,32 w32.6,25.6"),
  "box-squat": squatHands([box(4, 37.8, 13.5, 8.2)], "w25,28.6", "h30.4,20.2 n27.4,24.8 p17.6,35.2 w42.6,23.6"),
  "leg-press": repeat([line("M5 44L12.6 22M5 44H17", 2.2, 0.55), (p) => line(`M${p.f[0] - 1.6} ${p.f[1] - 7}L${p.f[0] + 6} ${p.f[1] + 5.6}`)], "h11.8,18.6 n12.6,24 p17.6,37 w20.6,38 f32,26.4", "h11.8,18.6 n12.6,24 p17.6,37 w20.6,38 k22.2,28.4 f27.4,31.6"),
  "hack-squat": repeat([line("M30 45.6L42 41", 2.4), (p) => pad(`M${p.n[0] - 4} ${p.n[1] - 2}L${p.p[0] - 4.2} ${p.p[1] + 1}`)], "h15.4,4.6 n16.6,10 p21.4,23.4 f33,41.4 e18.6,17.6 w18,10", "h19.4,14.4 n20.6,19.8 p25.4,33 k33.6,32.2 f34,41.4 e22.6,27.4 w22,19.8"),
  "pistol-squat": repeat(F, `${STAND} K29.4,34 F35,41 w38,16`, "h28.6,20.4 n25.6,25 p17.4,36.6 f23,44.4 K26.4,35.4 F35.4,34.8 w41,24.6"),
  "cossack-squat": loop(1200, F, "= h24,11 n24,16.4 p24,30.6 k16.6,37 f9,44.4 K31.4,37 F39,44.4 e19,22.6 w23,26 E29,22.6 W25,26", "= h15.6,20 n16.4,25.4 p16.6,38.6 k7.6,36.4 f9,44.4 K28,41 F39,44.4 e12,31.6 w16,35 E21,31.6 W17,35", "= h24,11 n24,16.4 p24,30.6 k16.6,37 f9,44.4 K31.4,37 F39,44.4 e19,22.6 w23,26 E29,22.6 W25,26", "= h32.4,20 n31.6,25.4 p31.4,38.6 k20,41 f9,44.4 K40.4,36.4 F39,44.4 e27,31.6 w31,35 E36,31.6 W32,35"),
  "wall-sit": hold([FLOOR, WALL(10)], "h14.4,15.8 n14.2,21.2 p14.2,35.4 k23.2,35.4 f23.2,44.4 w15,37"),
  "isometric-squat-hold": hold(F, `${SQUAT} w42,22.4`),
  "bulgarian-split-squat": repeat([bench(2, 14, 34), FLOOR, dumbbellUpright], "h25,9.4 n24.4,14.8 p23.4,29 f31,44.4 K17,36 F8,33 w24.6,30.6", "h26,17.4 n25,22.8 p22.4,36.6 f31,44.4 K17.6,43.6 F8,33 w25,38.6"),
  "split-squat": repeat(F, `${LUNGE} e20,19 w23.4,26`, `${LUNGE_LOW} e20,26.4 w23.4,33.4`),
  lunges: lunge([], ""),
  "reverse-lunge": repeat(F, "h33.6,7.4 n33,12.8 p32.7,27 f33,44.4 F32.6,44.4 K33.4,36 w33.4,28.4", `${LUNGE_LOW} w24.6,35.6`),
  "walking-lunge": loop(820, F, `${LUNGE_LOW} w24.6,35.6`, `${STAND} f24,44.4 F24,36 K31,30 w24.6,28.4`, "h24.6,14.6 n24,20 p23.7,34.2 F33,44.4 f11,43 k20.5,42.4 K32.4,35.4 w24.6,35.6", `${STAND} F24,44.4 f24,36 k31,30 w24.6,28.4`),
  "lateral-lunge": repeat(F, "= h27,7 n27,12.5 p27,27 k25.6,35.6 f25,44.4 K28.6,35.6 F29.6,44.4 e22,20 w25,25 E32,20 W29,25", "= h14.6,19 n16,24.2 p18,37.4 k9,36.4 f9,44.4 K24.4,41 F29.6,44.4 e12,31 w15,35 E21,31 W18,35"),
  "curtsy-lunge": repeat(F, "= h24,7 n24,12.5 p24,27 k22.4,35.6 f22,44.4 K26,35.6 F27,44.4 e18.6,20 w22,25 E29.4,20 W26,25", "= h23,15 n23.4,20.4 p24,34.4 k17.6,37 f22,44.4 K24,42 F12,44 e18,28 w21.4,33 E28.8,28 W25.4,33"),
  "step-ups": repeat([box(25, 34, 20, 12), FLOOR], "h22,7 n21,12.4 p17.4,26.4 k28,25.4 f31,33 F16,44.4 w23,28", "h33.4,-4.4 n32.8,1 p32.4,15.2 f32,32.6 F31,32.6 w33.6,16.8"),
  "barbell-deadlift": deadlift(bigPlate),
  "sumo-deadlift": repeat([FLOOR, barbell], "* h24,18 n24,23.4 p24,35 k12.6,36 f11.6,44.4 e21.8,31 w21.4,39", "* h24,8 n24,13.4 p24,27.6 k17,35 f11.6,44.4 e21.8,21.4 w21.4,29.4"),
  "trap-bar-deadlift": repeat([FLOOR, barbell], "* h24,17 n24,22.4 p24,34.4 k17,36.4 f20,44.4 e16.4,30.4 w15,38.4", `${FRONT} e17.6,20 w15,28`),
  "romanian-deadlift": romanian(bigPlate),
  "rdl-dumbbells": romanian(dumbbell),
  "kettlebell-deadlift": repeat([FLOOR, kettlebell], `${LIFT} w26,38.4`, `${STAND} w25.4,28.6`),
  "single-leg-rdl": repeat([FLOOR, dumbbell], `${STAND} F20.4,44 w25.6,28.6`, "h38.6,24 n33.2,25.4 p19.4,27.4 f24,44.4 K10.6,26 F1.6,25 w32.6,40.6"),
  "good-morning": repeat([FLOOR, (p) => plate(p.n[0] - 1, p.n[1] - 0.6, 4.4)], `${STAND} e27.6,19.6 w23.4,13.6`, `${HINGE} e27.4,30 w28.4,22.4`),
  "hip-thrust": repeat([line("M2 32H13V46"), FLOOR, (p) => plate(p.p[0] - 1, p.p[1] - 5, 4.6)], "h8,24.6 n12.4,28.4 p22,38.6 f35.4,44.4 e17,33 w20.4,34", "h6.6,28.6 n12,29.8 p26.2,29.8 k35.2,31 f35.4,44.4 e18.6,28.4 w24.6,26"),
  "glute-bridge": bridge(),
  "single-leg-glute-bridge": bridge("K34.6,37.8 F42.6,33.6", "K33.2,30.4 F41,25.8"),
  "glute-bridge-hold": hold(F, "h7.3,40.6 n12.6,42 p25.2,34.6 f36.5,44.4 w28.2,44.4"),
  "back-extension": repeat([pad("M19 32L28 37"), line("M24 35L27 46M43 41V46", 2.2, 0.55)], "< h13.4,44 n14.4,38.4 p24.6,29.4 k33,34.4 f41.6,39 e15.6,42 w19,38.4", "< h7,19.4 n11.8,22 p24.6,29.4 k33,34.4 f41.6,39 e14.4,28.6 w18.6,24"),
  "cable-pull-through": repeat([FLOOR, cableTo(2, 42)], `${HINGE} e26,29.4 w20.4,34.6`, `${STAND} e24.6,21 w25.4,28.4`),
  "nordic-hamstring-curl": repeat([pad("M4 39V44"), FLOOR], "h19.6,14 n18.4,19.4 p16,33 k15,43 f5,44.2 w23,25", "h38.6,24.4 n34,27.4 p22.4,36 k15,43 f5,44.2 w39.6,32"),
  "leg-curl": repeat([line("M5 36H37M10 36V46M32 36V46", 2.2, 0.55), (p) => spot(p.f[0] + 1, p.f[1] - 3.4, 2)], "< h7,28.4 n12.4,31 p26.4,32.6 k35.4,33 f44.4,34 e10,38 w12,41", "< h7,28.4 n12.4,31 p26.4,32.6 k35.4,33 f33,24.2 e10,38 w12,41"),
  "stability-ball-hamstring-curl": repeat([FLOOR, (p) => spot(p.f[0] + 0.6, 40.4, 5.2)], "h7.3,40.6 n12.6,42 p25.6,36.4 f42,33.6 w28.2,44.4", "h7.3,40.6 n12.6,42 p24.6,34 k32,27 f33.6,33.6 w28.2,44.4"),
  "leg-extension": repeat([line("M13.6 20L14.4 38H27M20 38V46", 2.2, 0.55), (p) => spot(p.f[0] + 2.6, p.f[1] - 2.4, 2)], "h18,15.6 n18,21 p18,34.6 k27.4,34.6 f26.4,43.4 w19.6,36", "h18,15.6 n18,21 p18,34.6 k27.4,34.6 f36.4,32.8 w19.6,36"),
  kickback: repeat(F, `${KNEELING} K19.5,44 F10.5,44.6`, `${KNEELING} K19.5,44 F10.5,44.6 k11,32.6 f2,31`),
  "donkey-kick": repeat(F, `${KNEELING} K19.5,44 F10.5,44.6`, `${KNEELING} K19.5,44 F10.5,44.6 k10.8,32.4 f10,23.4`),
  "hip-abduction-machine": machineLegs("k20.6,36 f20,44.4", "k12.4,34.6 f12,43.4"),
  "hip-adduction-machine": machineLegs("k12.4,34.6 f12,43.4", "k20.6,36 f20,44.4"),
  "cable-hip-abduction": repeat([line("M5 2V46", 2.2, 0.55), FLOOR, (p) => pulley(5, 43) + cable(5, 43, p.F[0], p.F[1] - 1)], "= h20,7 n20,12.5 p20,27 k19.4,35.8 f19,44.4 K21.4,35.8 F22.6,43.6 e13,16.6 w6.4,20.6 E25,19.6 W25.6,27.4", "= h19.4,7 n19.6,12.5 p20,27 k19.4,35.8 f19,44.4 K28,31.4 F36.4,35 e13,16.6 w6.4,20.6 E25,19.6 W25.6,27.4"),
  "banded-lateral-walk": loop(520, [FLOOR, kneeBand],
    "= h20,10 n20,15.4 p20,29.4 k15.4,36 f14.6,44.4 K24.6,36 F25.4,44.4 e14.6,22.6 w19,26 E25.4,22.6 W21,26", "= h24,10.6 n24,16 p24,30 k17.4,36.4 f14.6,44.4 K31,36.4 F34,44.4 e18.6,23 w23,26.6 E29.4,23 W25,26.6",
    "= h29,10 n29,15.4 p29,29.4 k24.4,36 f23.4,44.4 K33.6,36 F34,44.4 e23.6,22.6 w28,26 E34.4,22.6 W30,26", "= h24,10.6 n24,16 p24,30 k17.4,36.4 f14.6,44.4 K31,36.4 F34,44.4 e18.6,23 w23,26.6 E29.4,23 W25,26.6"),
  "calf-raise": repeat([box(27, 42, 12, 4), toe(28.4, 40)], "h25.4,8.6 n24.8,14 p24.4,28 k24.4,37 f24.4,44.6 w25.6,29.8", "h25.4,1 n24.8,6.4 p24.4,20.4 k24.4,29.4 f24.6,37 w25.6,22.2"),
  "single-leg-calf-raise": repeat([WALL(41), box(27, 42, 12, 4), toe(28.4, 40)], "h25.4,8.6 n24.8,14 p24.4,28 k24.4,37 f24.4,44.6 K24.6,37 F16,38 w40,18", "h25.4,1 n24.8,6.4 p24.4,20.4 k24.4,29.4 f24.6,37 K24.6,29.4 F16,30.4 w40,10.4"),
  "seated-calf-raise": repeat([SEAT, box(28, 43.6, 12, 2.4), toe(30, 42.4), (p) => pad(`M${p.k[0] - 4} ${p.k[1] - 3.6}H${p.k[0] + 5}`)], "h17.4,13.8 n16.8,19.2 p15.6,33.2 k25.4,36.6 f26,45 w24,33", "h17.4,13.8 n16.8,19.2 p15.6,33.2 k25.6,31.4 f26.4,39.6 w24,28"),
  "copenhagen-plank": hold([bench(33, 47, 36), FLOOR], `${ON_SIDE} p26.6,34.6 k35.4,34.4 f43.6,34 K34,39.6 F42,43`),

  /* mobility */
  "neck-tilts": loop(1200, F, `${FRONT} e18.6,20 w17.6,28`, `${FRONT} h19.8,9 e18.6,20 w17.6,28`, `${FRONT} e18.6,20 w17.6,28`, `${FRONT} h28.2,9 e18.6,20 w17.6,28`),
  "shoulder-circles": loop(520, F, `${STAND} e24.2,21 w24.8,29`, `${STAND} n27,12 e26.8,20 w26.6,28`, `${STAND} n25,9.8 e24.8,18 w25,26`, `${STAND} n21.6,11.4 e21.2,19.6 w22,27.6`),
  "arm-circles": loop(300, F, `${FRONT} e16,10.6 w8.4,8.6`, `${FRONT} e17,12.6 w10.4,12.6`, `${FRONT} e16,14.6 w8.4,16.6`, `${FRONT} e15.6,12.6 w7,12.6`),
  "band-shoulder-dislocate": repeat([FLOOR, (p) => band(`M${p.w[0]} ${p.w[1]}Q24 ${p.w[1] - 3} ${p.W[0]} ${p.W[1]}`)], `${FRONT} e17.6,19 w11.4,24`, `${FRONT} e18,6.4 w12.6,0.4`, `${FRONT} e16.4,14.6 w8.6,17.4`),
  "cat-cow": repeat(F, `${KNEELING} h36.4,35 c26,26 e33,37.2`, `${KNEELING} h36,24.4 c26,37 e33,37.2`),
  "thread-the-needle": repeat(F, `${KNEELING} E33.4,37 W33.4,45 e29.4,23 w33.6,16`, "h31.4,41.4 n28.6,37 p18.6,34.6 k19.5,44 f10.5,44.6 E34,40 W40.6,44.6 e23,41.4 w15,44.4"),
  "thoracic-rotation": repeat(F, `${KNEELING} E33.4,37 W33.4,45 e31,36.6 w36.4,31`, `${KNEELING} h38,24.6 E33.4,37 W33.4,45 e32,20.6 w37,20`),
  "worlds-greatest-stretch": repeat(F, "h36,22 n31.6,25.4 p20,33 f33,44.4 K11.4,39.4 F2.8,43.8 E31.6,35 W30,44.8 e27.4,33 w31,40", "h33.6,20 n30.4,24.4 p20,33 f33,44.4 K11.4,39.4 F2.8,43.8 E31.6,35 W30,44.8 e30.6,16.4 w31,8.4"),
  "hip-90-90-switch": loop(1000, F, "= h24,20.6 n24,26 p24,40 k14,36.6 f16,44.4 K31,36 F38.4,43 e17.6,31.4 w14,39 E30.4,31.4 W34,39", "= h24,20.6 n24,26 p24,40 k18,32.4 f12.6,42 K30,32.4 F35.4,42 e17.6,31.4 w14,39 E30.4,31.4 W34,39", "= h24,20.6 n24,26 p24,40 k17,36 f9.6,43 K34,36.6 F32,44.4 e17.6,31.4 w14,39 E30.4,31.4 W34,39", "= h24,20.6 n24,26 p24,40 k18,32.4 f12.6,42 K30,32.4 F35.4,42 e17.6,31.4 w14,39 E30.4,31.4 W34,39"),
  "chest-stretch": hold([FLOOR, WALL(13)], `h27.4,7.6 n26.4,13 p25,27.2 f29,44.4 F19,44 e18.4,13.6 w15.6,6.4 E27,21.4 W27.6,29`),
  "hip-flexor-stretch": repeat(F, "h22.6,11.4 n22,16.8 p21.4,31 f32,44.4 K17.6,43 F8.6,44.4 w31,32", "h26.8,12.6 n26.2,18 p25.6,32.2 f32,44.4 K17.6,43 F8.6,44.4 w33,33"),
  "hamstring-stretch": repeat(F, "h17.4,23.4 n16.6,28.8 p14,42.6 f31.8,43.6 w27.4,39.6", "h32,28.8 n27.4,31.6 p14,42.6 c21.4,34.8 f31.8,43.6 w34.6,40.4"),
  "quad-stretch": hold([FLOOR, WALL(41)], `${STAND} K23.4,36 F16.4,30.6 E19.4,20 W17,28 w39.6,17`),
  "calf-stretch": repeat([FLOOR, WALL(42)], "h29.6,10.4 n26.4,14.8 p18.4,26.6 f28.6,44.4 F8.4,43.6 w41,18", "h33.4,12.4 n30,16.6 p21,27.6 f28.6,44.4 F8.4,43.6 w41,18"),
  "pigeon-stretch": repeat(F, "h23.4,20.6 n22.6,26 p20.4,40 k31.6,43 f24.4,44.6 K11.6,43 F2.6,44.2 w28.4,40.6", "h36.4,31 n32.4,34.4 p20.4,40.4 k31.6,43 f24.4,44.6 K11.6,43 F2.6,44.2 w45,43.6"),
  "butterfly-stretch": repeat(F, "* h24,18.6 n24,24 p24,38.4 k14.4,34.4 f22.4,44 e17.6,31 w21.6,41.4", "* h24,19.4 n24,24.8 p24,38.8 k12.6,40 f22.4,44 e17.6,31.6 w21.6,41.4"),
  "childs-pose": repeat(F, `${KNEELING}`, "h30.6,41.4 n26.4,38 p13.4,37.4 c20.4,34.6 k20,44 f11,44.6 w41.4,44.6"),
  "downward-dog": repeat(F, "h43.8,27 n39,29.3 p26.3,35.7 w39,45 f10.5,43.6", "h32.4,36.6 n30.6,31.4 p21.4,21 w39.4,44.6 k15.6,32 f11,43.6"),
  "cobra-stretch": repeat(F, "< h9,41.4 n14.4,42 p28.4,43 f46,44 w16,44.8", "< h9,24.4 n12.6,28.6 p25.4,42.4 c17,38 f43,44 w13.4,44.8"),

  /* shoulders */
  "overhead-press": press([barbell]),
  "dumbbell-shoulder-press": press([dumbbells]),
  "arnold-press": repeat([FLOOR, dumbbells], `${FRONT} h24,9.4 n24,14.8 p24,28.4 e18.6,21.4 w20,14`, `${FRONT} h24,9.4 n24,14.8 p24,28.4 e15,17.4 w14.6,9.6`, `${FRONT} h24,9.4 n24,14.8 p24,28.4 e17,9.5 w15.4,1.8`),
  "machine-shoulder-press": repeat([line("M15 38H33M24 38V46M9 0V46M39 0V46", 1.8, 0.45), (p) => line(`M${p.w[0]} ${p.w[1] - 3}V${p.w[1] + 3}M${p.W[0]} ${p.W[1] - 3}V${p.W[1] + 3}`)], `${FRONT_SEATED} e15,22.6 w14.6,15`, `${FRONT_SEATED} e17,11.6 w15,3.8`),
  "kettlebell-press": repeat([FLOOR, (p) => kb(p.w[0], p.w[1] - 2.6)], `${FRONT} h24,9.4 n24,14.8 p24,28.4 e17.6,21 w17,14 E29.4,22 W29.6,30`, `${FRONT} h24,9.4 n24,14.8 p24,28.4 e19.6,8 w19,0.4 E29.4,22 W29.6,30`),
  "landmine-press": repeat([(p) => line(`M2 45L${p.w[0] + 3} ${p.w[1] - 3}`) + plate(p.w[0] + 2, p.w[1] - 2, 3.8), FLOOR], "h27.6,9.6 n26,14.8 p22.6,28.4 f27,44.4 F15,44 e26.4,22 w31,16.4", "h29,9.4 n27.2,14.6 p22.8,28.2 f27,44.4 F15,44 e34.4,11.6 w40.6,6.6"),
  "push-press": repeat([FLOOR, barbell], `${FRONT} h24,9.4 n24,14.8 p24,28.4 e15,20.6 w14.6,12.6`, "* h24,13 n24,18.4 p24,31.6 k18,37 f21,44.4 e15,24.2 w14.6,16.2", `${FRONT} h24,8.4 n24,13.8 p24,27.6 e17,8.4 w15,0.6`),
  "pike-push-up": repeat(F, "< h16.4,36 n17.4,30.6 p26,19.4 w10,44.6 k32.6,31 f36.6,43.6", "< h7.4,40.8 n12,37.6 p23.4,29 w10,44.6 k30.8,34.2 f36.6,43.6"),
  "wall-handstand-push-up": repeat([WALL(8), FLOOR], "h20.4,34.6 n19.6,29.2 p17,15 k13.6,6.8 f10.6,-1.6 w20,45", "h20.6,42 n19.6,36.6 p17,22.6 k13.6,14.4 f10.6,6 w20,45 e13,40.4"),
  "lateral-raises": repeat([FLOOR, dumbbellsUpright], `${FRONT} e18.8,19.8 w17.4,27.6`, `${FRONT} e15.6,13.6 w8,13`),
  "cable-lateral-raise": repeat([FLOOR, (p) => pulley(44, 43) + cable(44, 43, p.w[0], p.w[1])], `${FRONT} e19.4,20 w20,28 E29.2,19.8 W30.4,27.6`, `${FRONT} e15.6,13.6 w8,13 E29.2,19.8 W30.4,27.6`),
  "front-raise": repeat([FLOOR, dumbbell], `${STAND} e24.6,20.8 w26,28.6`, `${STAND} e32.2,13.6 w40,12.8`),
  "reverse-fly": repeat([FLOOR, dumbbellsUpright], "* h24,16.4 n24,20.4 p24,27.6 k21.4,35.8 f21,44.4 e21,27.4 w21.4,35", "* h24,16.4 n24,20.4 p24,27.6 k21.4,35.8 f21,44.4 e15.8,20 w8,18.6"),
  "reverse-pec-deck": repeat([line("M15 34H33M24 34V46", 2.2, 0.55), (p) => line(`M${p.w[0]} ${p.w[1] - 3}V${p.w[1] + 3}M${p.W[0]} ${p.W[1] - 3}V${p.W[1] + 3}`)], `${FRONT_SEATED} e18.4,21 w21.6,15.4`, `${FRONT_SEATED} e15.4,18 w7.6,17`),
  "upright-row": repeat([FLOOR, barbell], `${FRONT} e18.8,20.4 w20,28`, `${FRONT} e15.4,12.4 w20,18.6`),
  "band-external-rotation": repeat([FLOOR, (p) => band(`M46 20.6L${p.w[0]} ${p.w[1]}`)], `${FRONT} e19.4,20 w26,21 E29.2,19.8 W30.4,27.6`, `${FRONT} e19.4,20 w19.4,21.6 E29.2,19.8 W30.4,27.6`, `${FRONT} e19.4,20 w11.6,20.6 E29.2,19.8 W30.4,27.6`),

  /* skills */
  "l-sit-hold": hold([FLOOR, line("M17 41H31M20 41V46M29 41V46")], "h22.6,20 n22.4,25.4 p22,38 f39.8,37.4 e23.6,33 w24.4,40.4"),
  "wall-handstand-hold": hold([WALL(32), FLOOR], "h22.8,34.6 n22.6,29.2 p24.4,15 k26.6,6.4 f29.4,-2 w22,45"),
  "handstand-hold": hold(F, "* h24,34.6 n24,29.2 p24,15 k22.6,6.2 f22.4,-2.6 e18,37 w16.4,44.8"),
  "tuck-front-lever-hold": hold([line("M8 4H40")], "h9.4,18.6 n14.8,19.4 p29,19.4 k22.4,13.4 f31,12.6 w20,4.4"),
  "tuck-planche-hold": hold(F, "h37.6,28 n32.6,30 p19,28.6 c26,27 k26.6,33.4 f18,36.4 w27,45"),
  "ring-support-hold": hold([rings], "* h24,6.6 n24,12 p24,26 k22.4,34.6 f22.4,43.4 e17.4,18.6 w15,26"),
  "muscle-up": repeat([(p) => line(`M5 ${p.w[1]}H43`)], "* h24,25 n24,30.4 p24,44.4 k22,51 f24.5,57 e17.5,25 w15,17", "* h24,11.4 n24,16.8 p24,31 k22,38.6 f24.5,45 e14.4,24 w15,17", "* h24,2.4 n24,7.8 p24,22 k22,29.6 f24.5,36 e15,9.6 w15,17", "* h24,-4 n24,1.4 p24,15.4 k22,23 f24.5,30 e17.4,9 w15,17"),
};
