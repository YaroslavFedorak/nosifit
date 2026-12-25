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
const HINGE = "h35.2,22.4 n29.9,24.1 p16.8,29.6 f24,44.4";
const LIFT = "h32.8,22.6 n28.1,25.3 p16.5,33.5 f24,44.4";
const FRONT = "* h24,7 n24,12.5 p24,27 k21.8,35.5 f21,44.4";
const WIDE = "* h24,7 n24,12.5 p24,27 k20,35.5 f17,44.4";
const FRONT_SQUAT = "* h24,16.8 n24,22.2 p24,36 k13.8,35.5 f17,44.4";
const PLANK = "< h9.2,27 n14,29.3 p26.7,35.7 w14,45 f42.5,43.6";
const PLANK_LOW = "< h6.2,38.6 n11.5,39.5 p25.3,41.3 w14,45 f42.5,43.6";
const FOREARMS = "< h8,34.2 n13.3,35.8 p27.2,39 e13,43.8 w5.5,44.6 f44.6,43.8";
const SUPINE = "h7.3,40.6 n12.6,42 p26.8,42.2 f36.5,44.4 w28.2,44.4";
const SUPINE_LONG = "h7.3,40.6 n12.6,42 p26.8,42.2 f44.6,43 w28.2,44.4";
const BENCHED = "h9.3,32.7 n14.5,34 p28.6,34 f36.6,44.4";
const SEATED = "h17.8,14.8 n17.3,20.2 p17,34.4 f26,44.4";
const FRONT_SEATED = "* h24,12 n24,17.4 p24,31.5 k18,35 f18,44.4";
const KNEELING = "h38,27 n33,29.4 p19.5,35 k19.5,44 f10.5,44.6 w33,45";
const HANG = "* h24,14 n24,19.4 p24,33.4 k22,41 f24.5,47.5 e17.5,14 w15,6";
const PULLED = "* h24,1.6 n24,7.2 p24,21.4 k22,29 f24.5,36 e15,13.6 w15,6";
const LUNGE = "h22.9,10.6 n22.3,16 p22,30.2 f33,44.4 F11,43";
const LUNGE_LOW = "h24.6,14.6 n24,20 p23.7,34.2 f33,44.4 F11,43 K20.5,42.4";
const ON_SIDE = "<~ h7.9,34.2 n13,36 e13,44 w18.6,44.6 E13.6,28.2 W14,20.2";

/* What stands around the figure. */
const FLOOR = floor(2, 46, 46);
const BENCH = bench(7, 41, 37.5);
const INCLINE = line("M10 24.6L25 41.6H38M22 41.6V46M35 41.6V46", 2.2, 0.55);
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
const row = (parts: Part[], hand = "w22.5,29.9") => repeat([FLOOR, ...parts], `${HINGE} w29.5,39.8`, `${HINGE} ${hand}`);
const seatedRow = (...parts: Part[]) =>
  repeat([SEAT, ...parts], "h18.4,14.8 n17.3,20.2 p15.5,34.2 f32,40.5 w32.6,24", "h15.6,14.6 n15,20 p15.5,34.2 f32,40.5 w20.4,27");
const benchPress = (weight: Part) => repeat([BENCH, weight], `${BENCHED} w16.5,18.3`, `${BENCHED} w18.5,29.9`);
const inclinePress = (weight: Part) =>
  repeat([INCLINE, weight], "h13,18 n16.4,22.4 p26,33 f34.6,44.4 w18.6,7", "h13,18 n16.4,22.4 p26,33 f34.6,44.4 w21.6,19");
const press = (parts: Part[], low = "e15,20.6 w14.6,12.6", high = "e17,9.5 w15,1.8") =>
  repeat([FLOOR, ...parts], `${FRONT} h24,9.4 n24,14.8 p24,28.4 ${low}`, `${FRONT} h24,9.4 n24,14.8 p24,28.4 ${high}`);
const squatHands = (parts: Part[], high: string, low: string) => repeat([FLOOR, ...parts], `${STAND} ${high}`, `${SQUAT} ${low}`);
const deadlift = (weight: Part) => repeat([FLOOR, weight], `${LIFT} w28,39.4`, `${STAND} w26,28.6`);
const romanian = (weight: Part) => repeat([FLOOR, weight], `${STAND} w26.4,28.6`, "h33.9,19 n29.4,22 p17.4,29.5 f24,44.4 w28.6,37.7");
const lunge = (parts: Part[], hands: string) =>
  repeat([FLOOR, ...parts], `h12.9,7.4 n12.3,12.8 p12,27 f12,44.4 F11,44.4 ${hands} w12.6,28.4`, "h17.6,8.4 n17,13.8 p16.6,28 f25,41 F11,44 w17.4,29.4", `${LUNGE_LOW} w24.6,35.6`);
const bridge = (far = "", farUp = "") =>
  repeat(F, `${SUPINE} ${far}`, `h7.3,40.6 n12.6,42 p25.2,34.6 f36.5,44.4 w28.2,44.4 ${farUp}`);
const jump = (up: string) => loop(620, F, `${SQUAT} w16,36`, up, `${STAND} w25,28`);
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
  "preacher-curl": repeat([pad("M24.6 26.4L33 35.4"), line("M10 38H24M17 38V46M29 32V46", 2.2, 0.55), dumbbell],
    "h22.2,15.9 n21,21.2 p17,34.8 f25,44.4 w32.2,32.3", "h22.2,15.9 n21,21.2 p17,34.8 f25,44.4 e26.8,26.7 w28.8,19"),
  "incline-dumbbell-curl": repeat([line("M10.6 18L18.6 35.8H30M27 35.8V46M13 25V46", 2.2, 0.55), dumbbell],
    "h13.2,15.5 n15.9,20.2 p22,33 f29.6,44.4 w16.4,36", "h13.2,15.5 n15.9,20.2 p22,33 f29.6,44.4 e16.4,28.2 w23.6,24.6"),
  "cable-curl": curl(cableTo(42, 43)),
  "band-curl": curl((p) => band(`M25 44.8Q32 36 ${p.w[0]} ${p.w[1]}`)),
  "reverse-curl": curl(barEnd),
  "wrist-curl": repeat([line("M8 38H22M12 38V46", 2.2, 0.55), (p) => line(`M${p.w[0]} ${p.w[1]}L${p.b[0]} ${p.b[1]}`, 3) + plate(p.b[0], p.b[1], 3.4)],
    "h26.2,20.3 n22,23.8 p14,35.5 k23,35.4 f23.6,44.4 e18.6,31 w26.4,32.6 b29.4,35.8", "h26.2,20.3 n22,23.8 p14,35.5 k23,35.4 f23.6,44.4 e18.6,31 w26.4,32.6 b30,29.8"),
  "reverse-wrist-curl": repeat([line("M8 38H22M12 38V46", 2.2, 0.55), (p) => line(`M${p.w[0]} ${p.w[1]}L${p.b[0]} ${p.b[1]}`, 3) + db(p.b[0], p.b[1])],
    "h26.2,20.3 n22,23.8 p14,35.5 k23,35.4 f23.6,44.4 e18.6,31 w26.4,32.6 b29.4,35.8", "h26.2,20.3 n22,23.8 p14,35.5 k23,35.4 f23.6,44.4 e18.6,31 w26.4,32.6 b30,29.8"),
  "tricep-pushdown": repeat([FLOOR, cableTo(33, -1), (p) => line(`M${p.w[0] - 3} ${p.w[1]}H${p.w[0] + 3}`)],
    `${STAND} e24.8,20.8 w31.6,17`, `${STAND} e24.8,20.8 w28.8,27.8`),
  "overhead-triceps-extension": repeat([FLOOR, dumbbellUpright], `${STAND} h26.2,7.6 e24.6,4.8 w24.2,-3.1`, `${STAND} h26.2,7.6 e23.6,4.8 w16.6,7.6`),
  "skull-crusher": repeat([BENCH, barEnd], `${BENCHED} e15.6,26.1 w15.4,18.3`, `${BENCHED} e14.6,26.1 w7.4,24.1`),
  "triceps-kickback": repeat([line("M34 37H46M42 37V46", 2.2, 0.55), dumbbell],
    `${HINGE} e22.2,25.8 w22.6,33.7 E34,30 W38,36.6`, `${HINGE} e22.2,25.8 w14.4,27.2 E34,30 W38,36.6`),
  "close-grip-bench-press": benchPress((p) => barEnd(p)),
  "bench-dips": repeat([box(27, 31, 17, 15), FLOOR], "< h24.6,9.8 n24.8,15.2 p23.6,29.4 f13.7,44.4 w28,30.6", "< h24.2,17 n24.8,22.4 p23,36.6 f13.7,44.4 w28,30.6"),

  /* back */
  "pull-ups": pull(),
  "chin-up": repeat([HIGH_BAR], `${HANG} e20.4,12.8 w19.5,6`, `${PULLED} e18.6,14 w19.5,6`),
  "eccentric-pull-up": { ...repeat([HIGH_BAR], PULLED, HANG), pace: 2200 },
  "band-assisted-pull-up": pull((p) => band(`M16 6Q14 ${p.f[1] - 6} ${p.f[0]} ${p.f[1] + 1}M32 6Q34 ${p.f[1] - 6} ${p.F[0]} ${p.F[1] + 1}`)),
  "scapular-pull-up": repeat([HIGH_BAR], "* h24,15.6 n24,19.6 p24,33.8 k22,41 f24.5,47.5 e18.4,13 w15,6", "* h24,10.4 n24,16.6 p24,30.8 k22,38.4 f24.5,45 e17.4,12 w15,6"),
  "inverted-row": repeat([line("M29.6 22V46", 2.2, 0.55), spot(29.6, 21.8, 1.6), FLOOR], "< h40.3,35.8 n35,37 p21.2,40.1 f4,44 w29.6,22.2", "< h35.8,24.6 n31.2,27.4 p19.1,34.8 f4,44 w29.6,22.2"),
  "ring-row": repeat([(p) => ring(p.w[0], p.w[1], -3), FLOOR], "< h40.3,35.8 n35,37 p21.2,40.1 f4,44 w29.6,22.2", "< h35.8,24.6 n31.2,27.4 p19.1,34.8 f4,44 w29.6,22.2"),
  "lat-pulldown": repeat([line("M24 -3V0", 1.6), line("M15 35H33", 2.2, 0.55), gripBar],
    `${FRONT_SEATED} h24,14 n24,19.4 e17,12 w14,4.6`, `${FRONT_SEATED} h24,14 n24,19.4 e15,26 w13.6,18`),
  "straight-arm-pulldown": repeat([FLOOR, cableTo(43, -1)], `${STAND} h27.6,8.2 n25.8,13.4 p21.6,27 w39.6,6.6`, `${STAND} h27.6,8.2 n25.8,13.4 p21.6,27 w30,28.4`),
  "seated-row": seatedRow(line("M35 34V46", 2.4), cableTo(46, 25), handle),
  "barbell-row": row([bigPlate], "w24.6,31"),
  "dumbbell-row": repeat([line("M12 35H42M16 35V46M38 35V46", 2.2, 0.55), dumbbell],
    "h35.2,15 n30.7,18 p19.6,26.8 f22,44.4 K18.4,35 F10,33.4 W32,33.6 w28.4,33.6", "h35.2,15 n30.7,18 p19.6,26.8 f22,44.4 K18.4,35 F10,33.4 W32,33.6 w25,26.4"),
  "chest-supported-row": repeat([pad("M23 32L33.4 21.6"), line("M27.6 28V46", 2.2, 0.55), dumbbell],
    "h34.6,14.6 n30.4,18.2 p20.4,28.3 f12.6,44.4 w31.4,33.9", "h34.6,14.6 n30.4,18.2 p20.4,28.3 f12.6,44.4 w26.4,25.6"),
  "t-bar-row": repeat([FLOOR, (p) => line(`M4 45L${p.w[0] + 6} ${p.w[1] - 2.4}`) + plate(p.w[0] + 4, p.w[1] - 1.6, 4.4)], `${HINGE} w29.5,39.4`, `${HINGE} w25.6,30.4`),
  "machine-row": repeat([pad("M21.6 18V32"), SEAT, line("M42 6V46", 2.2, 0.55), handle],
    `${SEATED} n16.8,20.2 h17.6,14.8 w32.6,20.6`, `${SEATED} n16.8,20.2 h17.6,14.8 e11.4,25.4 w19.2,24`),
  "band-row": repeat([FLOOR, bandTo(33.6, 41)], "h18.4,24 n17.2,29.4 p15.5,43.4 f33.4,43.8 w31.6,34.6", "h16.4,24 n15.4,29.2 p15.5,43.4 f33.4,43.8 w20.4,36.4"),
  "renegade-row": repeat([FLOOR, both(([x, y]) => db(x, y - 0.6))], `${PLANK} w14,43.6 W14.4,43.6`, `${PLANK} e21.6,24 w22,31.8 W14.4,43.6 E14.2,36.4`),
  "face-pull": repeat([FLOOR, cableTo(45, 8)], `~ ${STAND} e32.1,11.6 w39.8,10.2`, `~ ${STAND} e25.6,12 w31.4,8.8`, `~ ${STAND} e16.6,11.6 w23.4,7.4`),
  "band-pull-apart": repeat([FLOOR, bandAcross], `${FRONT} e22,12.6 w20,13.4`, `${FRONT} e16,13 w8,13`),
  "prone-y-raise": repeat(F, "< h11.6,41.6 n17,42.6 p31,43 f48,44 w2,44.4", "< h11.4,40.6 n17,42.2 p31,43 f48,44 w2.4,35.6"),
  "barbell-shrug": repeat([FLOOR, barbell], `${FRONT} n24,13.4 e18.8,21 w17.6,29`, `${FRONT} h24,6.6 n24,11.3 e18.8,18.9 w17.6,26.9`),
  "dumbbell-shrug": repeat([FLOOR, dumbbellsUpright], `${FRONT} n24,13.4 e18.4,21 w17,29`, `${FRONT} h24,6.6 n24,11.3 e18.4,18.9 w17,26.9`),
  superman: repeat(F, "< h11.6,41.4 n17,42.6 p31,43 f48,44 w2,44.4", "< h11,36 n16.4,38.2 p30,43 c22.6,42 f46.6,37 w1.6,33.4"),
  "arch-hold": hold(F, "< h11,36 n16.4,38.2 p30,43 c22.6,42 f46.6,37 w1.6,33.4"),
  "dead-hang": hold([HIGH_BAR], HANG),

  /* chest */
  "push-ups": repeat(F, PLANK, PLANK_LOW),
  "knee-push-up": repeat(F, "< h9.2,26.8 n14,29.4 p25,38.4 k32,44 f40,39.6 w14,45", "< h5.6,38.4 n11,39.6 p24.2,42.4 k32,44 f40,39.6 w14,45"),
  "incline-push-up": repeat([box(4, 36, 13, 10), FLOOR], "< h10,16.6 n13.6,20.6 p23.1,31.2 f35,44.4 w10.4,36", "< h1.8,27.4 n6.6,29.8 p19.2,36.3 f35,44.4 w10.4,36"),
  "decline-push-up": repeat([box(35, 32, 11, 14), FLOOR], "< h7,29.1 n12.4,29.4 p26.6,29.8 f44,30.4 w14,45", "< h8,41.1 n13.2,39.6 p26.8,35.5 f44,30.4 w14,45"),
  "diamond-push-up": repeat([FLOOR, line("M24 42.4l2.2 2.4-2.2 2.4-2.2-2.4z", 1.6)],
    "* h24,23.2 n24,28.6 p24,33 k22,35.4 f21,38.4 e18.4,35.4 w22.4,43.6", "* h24,30.8 n24,36 p24,38 k22,39.4 f21,41 e15,38.6 w22.4,43.6"),
  "archer-push-up": loop(1200, F,
    "= h24,24.2 n24,29.5 p24,33.5 k22,36 f21,39 K26,36 F27,39 e17.6,37.2 w12.5,44.4 E30.4,37.2 W35.5,44.4",
    "= h17.4,31.2 n18.2,36.5 p21,37.4 k20.6,39.4 f21,41.4 K24.4,39.4 F27,41.4 e10.4,37.2 w12.5,44.4 E27.4,40.9 W35.5,44.4",
    "= h24,24.2 n24,29.5 p24,33.5 k22,36 f21,39 K26,36 F27,39 e17.6,37.2 w12.5,44.4 E30.4,37.2 W35.5,44.4",
    "= h30.6,31.2 n29.8,36.5 p27,37.4 k23.6,39.4 f21,41.4 K27.4,39.4 F27,41.4 e20.6,40.9 w12.5,44.4 E37.6,37.2 W35.5,44.4"),
  "plyometric-push-up": loop(520, F, PLANK_LOW, PLANK, "< h9.8,25.6 n14.8,27.8 p27.6,33.9 w14.6,40 f42.5,43.6", PLANK),
  "bench-press": benchPress(barEnd),
  "incline-barbell-bench-press": inclinePress(barEnd),
  "dumbbell-bench-press": benchPress(dumbbell),
  "incline-dumbbell-press": inclinePress(dumbbell),
  "machine-chest-press": repeat([SEAT, BACKREST, line("M42 4V46", 2.2, 0.55), handle], `${SEATED} e12.6,27 w20.4,23`, `${SEATED} e25,21.4 w32.8,21.6`),
  dips: repeat([line("M6 27H16M32 27H42M8 27V46M40 27V46")], "* h24,6.6 n24,12 p24,26 k22,34 f25,41 e17.4,18.6 w14,26", "* h24,14 n24,19.4 p24,33.4 k22,41 f25,46 e13.4,17.8 w14,26"),
  "ring-dip": repeat([rings], "* h24,6.6 n24,12 p24,26 k22,34 f25,41 e17.4,18.6 w15,26", "* h24,14 n24,19.4 p24,33.4 k22,41 f25,46 e13.6,18.2 w15,26"),
  "dumbbell-fly": repeat([line("M19 14H29V38H19Z", 1.6, 0.4), dumbbellsUpright],
    "* h24,11 n24,16.4 p24,31 k19,38 f18,45.6 e20,13.6 w22,8", "* h24,11 n24,16.4 p24,31 k19,38 f18,45.6 e15.4,17.6 w7.6,16.4"),
  "cable-fly": repeat([FLOOR, (p) => pulley(1, 2) + pulley(47, 2) + cable(1, 2, p.w[0], p.w[1]) + cable(47, 2, p.W[0], p.W[1])], `${FRONT} e15.8,14.6 w8.4,12`, `${FRONT} e17,19.6 w22.6,25`),
  "pec-deck": repeat([line("M15 34H33M24 34V46", 2.2, 0.55), (p) => line(`M${p.w[0]} ${p.w[1] - 4}V${p.w[1] + 3}M${p.W[0]} ${p.W[1] - 4}V${p.W[1] + 3}`)], `${FRONT_SEATED} e15.6,18.4 w8,16.4`, `${FRONT_SEATED} e17.4,23.4 w22.4,20.4`),
  "dumbbell-pullover": repeat([BENCH, dumbbellUpright], `${BENCHED} w16.8,18.3`, `${BENCHED} e8.8,27.9 w0.8,28.8`),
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
  "side-plank": hold(F, `${ON_SIDE} p26.8,39.8 f44.4,44`),
  "side-plank-hip-dip": repeat(F, `${ON_SIDE} p26.7,39 f44,44`, `${ON_SIDE} h8.2,35.4 n13.1,37.4 p26.4,42.6 f44,44 e13,44 E13.7,29.6 W14.1,21.6`),
  "suitcase-carry": walk([kettlebell], "w24.8,29.2 W23,29.2"),
  "bird-dog": loop(1200, F, KNEELING,
    `${KNEELING} W33,45 E32.6,37.2 K19.5,44 F10.5,44.6 e40.4,27 w48,26 k11,32.4 f2,31.4`, KNEELING,
    `${KNEELING} E40.4,27 W48,26 K11,32.4 F2,31.4`),
  "plank-shoulder-tap": loop(700, F, `${PLANK} W14,45`, `${PLANK} W14,45 e20.4,33.6 w12.6,34`, `${PLANK} W14,45`, `${PLANK} E20.4,33.6 W12.6,34`),
  "pallof-press": repeat([FLOOR, cableTo(46, 18)], `${WIDE} e17.6,19.6 w23.4,18`, `${WIDE} e19.4,21 w23.6,24`),
  "bicycle-crunch": loop(620, F,
    "h11,32.7 n15.4,36 p27,43 c20.6,41 e22.6,30.4 w13,30 E20,28.8 W12,29.6 k25.4,34 f34,35.6 K36,41 F45,40",
    "h11,32.7 n15.4,36 p27,43 c20.6,41 e20,28.8 w12,29.6 E22.6,30.4 W13,30 k36,41 f45,40 K25.4,34 F34,35.6"),
  "russian-twist": repeat([FLOOR, (p) => ball(p.w[0], p.w[1], 3.6)], "= h15,22.4 n17,27.6 p24,40 k33,35 f40,42 e12.4,34 w14.6,41", "= h16.4,22 n18,27.4 p24,40 k33,35 f40,42 e25,31.4 w32,30"),
  "cable-woodchop": repeat([FLOOR, cableTo(3, -1)], `${WIDE} h22.6,7 w10,7.4 W10,7.4 E16.8,9.6 e15,11`, `${WIDE} h24.2,7.4 n24.6,13 p24,27.4 e20,20 E29,20 w23.6,26 W24.6,26`, `${WIDE} h26,8.4 n25.4,13.8 p24.4,28 w36.4,26 W36.4,26 e29.6,21.4 E31.6,19`),
  "medicine-ball-rotational-throw": loop(560, [FLOOR, WALL(47), (p) => ball(p.b[0], p.b[1], 3.8)],
    `${WIDE} n23,14 h21.6,8.8 p22,28.6 e18.6,21 w14,26 E19,22 W14,26 b12,26.4`, `${WIDE} n25,13.4 h26,8 p25.6,27.4 e30.4,17.4 w37.4,18.6 E31,17 W37.4,18.6 b40,18.4`,
    `${WIDE} n25,13.4 h26,8 p25.6,27.4 e30.4,17.4 w37.4,18.6 E31,17 W37.4,18.6 b43.4,17.4`, `${WIDE} n24,13.6 h24,8.2 p24,28 e27,21 w30,24 E27,21 W30,24 b32,24`),
  crunches: repeat(F, `${SUPINE} e10,35.4 w6.6,38`, "h12.6,32 n15.2,36.8 p26.8,42.2 c20.4,41.4 f36.5,44.4 e18.4,28.8 w11.4,30.8"),
  "reverse-crunch": repeat(F, `${SUPINE} k27.4,33.2 f36.4,33.6`, "h7.3,40.6 n12.6,42 p25.6,37.4 c19.6,42 k19.4,30.8 f26.4,25.2 w28.2,44.4"),
  "sit-up": repeat(F, `${SUPINE} e10,35.4 w6.6,38`, "h26,22.6 n25.4,28 p26.8,42.2 f36.5,44.4 e30.6,24 w28,19"),
  "v-up": repeat(F, "h7.3,41.4 n12.6,42.6 p26.8,43 f44.6,43.8 w-3,42.6", "h18.2,25.8 n18.8,31.2 p26.8,43 f38,29.4 w33.2,26"),
  "lying-leg-raise": repeat(F, `${SUPINE_LONG} f44.4,40`, `${SUPINE_LONG} f28.4,24.6`),
  "flutter-kicks": loop(380, F, `${SUPINE_LONG} f44.2,36.4 F44.6,41`, `${SUPINE_LONG} f44.6,41 F44.2,36.4`),
  "hanging-knee-raise": repeat([line("M14 2H36")], "h26,12.8 n24,17.4 p24,31.6 f23,49 w24,2", "h26,12.8 n24,17.4 p23,31.4 k30.4,25.6 f34,34 w24,2"),
  "hanging-leg-raise": repeat([line("M14 2H36")], "h26,12.8 n24,17.4 p24,31.6 f23,49 w24,2", "h26,12.8 n24,17.4 p22.6,31.4 f40.4,29.6 w24,2"),
  "cable-crunch": repeat([FLOOR, cableTo(38, -1)], "h27.6,15.6 n25,20.4 p19,33.4 k19.6,42.6 f10.6,44.4 e30.6,19.6 w30.4,13.6", "h35,32.4 n30.4,29.8 p18.4,34 c25.4,28.4 k19.6,42.6 f10.6,44.4 e35,36 w38.6,30.4"),

  /* full body */
  burpee: loop(620, F, `${STAND} w25,28.6`, "h28.9,27.2 n25.4,31.4 p12,35.8 f21,44.4 w29,45", "h40.8,27 n36,29.3 p23.3,35.7 w36,45 f7.5,43.6", "h43.8,38.6 n38.5,39.5 p24.7,41.3 w36,45 f7.5,43.6", "h40.8,27 n36,29.3 p23.3,35.7 w36,45 f7.5,43.6", "h28.9,27.2 n25.4,31.4 p12,35.8 f21,44.4 w29,45", `${HALF_SQUAT} w28,32.8`, "h24.9,1.6 n24.3,7 p24,21.2 f23.4,38.6 w26,-8.4"),
  "squat-to-press": repeat([FLOOR, dumbbells], `${FRONT_SQUAT} e17,28 w16.4,20`, `${WIDE} e16.4,18.4 w16,10.4`, `${WIDE} e17.4,7.4 w16,0`),
  "wall-ball": loop(700, [FLOOR, WALL(47), (p) => ball(p.b[0], p.b[1], 4)], `${SQUAT} w34,25 b37,23.4`, `${STAND} w32,-0.6 b35,-3.4`, `${STAND} w31.6,0.4 b42.4,-10`, `${STAND} w32,2.6 b35.4,0`),
  "medicine-ball-slam": loop(560, [FLOOR, (p) => ball(p.b[0], p.b[1], 4)], `${STAND} w26.6,-2.6 b27.6,-5.6`, "h32.4,15.4 n28.4,19 p17.4,28 f23,44.4 w36,31 b37,34.4", "h32.4,15.4 n28.4,19 p17.4,28 f23,44.4 w33,33.6 b38,41.6", "h34.4,24.6 n30,27.6 p17.4,34.8 f24,44.4 w36.4,40 b38,41.6", `${STAND} w38,20 b41,19.4`),
  "kettlebell-swing": repeat([FLOOR, kettlebell], "h33.6,17.4 n28.9,20.2 p16.8,27.6 f23,44.4 w18.4,31.9", `${STAND} f23,44.4 e31.4,15.6 w39.4,16.4`),
  "kettlebell-clean": repeat([FLOOR, kettlebell], "h33.6,17.4 n28.9,20.2 p16.8,27.6 f23,44.4 w18.4,31.9", `${STAND} f23,44.4 w29.6,26.6`, `${STAND} f23,44.4 e26,20.8 w29.2,14`),
  "kettlebell-snatch": repeat([FLOOR, kettlebell], "h33.6,17.4 n28.9,20.2 p16.8,27.6 f23,44.4 w18.4,31.9", `${STAND} f23,44.4 w29.6,26.6`, `${STAND} f23,44.4 w31.6,10`, `${STAND} f23,44.4 w26,-2.8`),
  "turkish-get-up": { ...repeat([FLOOR, (p) => kb(p.w[0], p.w[1] - 2.6)],
    "~ h7.3,40.6 n12.6,42 p26.8,42.2 f36.5,44.4 F44.6,43.6 w13.2,26.1 E10,43.6 W7,44.4",
    "h18.6,25.9 n17.6,31.3 p26.8,42 f36.5,44.4 F44.6,43.6 w18.2,15.4 W8.6,44.4",
    "h27.2,15.4 n26.6,20.8 p27.4,35 f36.5,44.4 K25,43.7 F16.2,44.4 w27.8,4.9 W25.6,36.5",
    "h37.4,7.4 n36.8,12.8 p36.5,27 f36.5,44.4 F33.5,44 w38,-3.1 W35.4,28.7"), pace: 1300 },
  "power-clean": repeat([FLOOR, bigPlate], `${LIFT} w28,39`, "h33.6,16.2 n29.2,19.4 p17.8,27.8 f24,44.4 w28.6,35", "h25.4,5.4 n24.2,10.8 p24,25 f24,42.6 e24.4,18 w28.4,24", "h27.6,13 n26,18.2 p20.8,31.2 f24,44.4 e33.6,20.6 w30,15.4"),
  "farmer-walk": walk([dumbbells], "w24.8,29.2 W23,29.2"),
  "overhead-carry": walk([(p) => db(p.w[0], p.w[1])], "w25,-2.5 W23,29.2"),
  "sled-push": loop(480, [FLOOR, line("M38 16V44H48")],
    "h33.4,15.4 n29.4,19 p18.6,28.2 w38,22 f23.6,44.4 F8.6,43.2", "h33.4,14.6 n29.4,18.2 p18.6,27.4 w38,22 f12.6,44 F16,39", "h33.4,15.4 n29.4,19 p18.6,28.2 w38,22 f8.6,43.2 F23.6,44.4", "h33.4,14.6 n29.4,18.2 p18.6,27.4 w38,22 f16,39 F12.6,44"),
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
  "inchworm": { ...repeat(F, "h11.5,7.4 n10.9,12.8 p10.5,27 f10.5,44.4 w12,28.6", "h24.5,40 n20.7,36.4 p9.7,27.4 f10.5,44.4 w31,45", "h36.4,36 n31.6,33.6 p18.4,28.4 f10.5,44 w37,45", "h43.8,27 n39,29.3 p26.3,35.7 w39,45 f10.5,43.6"), pace: 1000 },
  "mountain-climbers": loop(170, F, `${PLANK} f24,42.4 F42.5,43.6`, "< h7.6,26 n12.8,28 p26.4,32.6 w14,45 f34,38.4 F36,38.8",
    `${PLANK} f42.5,43.6 F24,42.4`, "< h7.6,26 n12.8,28 p26.4,32.6 w14,45 f36,38.8 F34,38.4"),
  "jump-rope": loop(170, [FLOOR, rope],
    `${FRONT} e18.4,20 w14.6,26 b7,45.8`, `* h24,5 n24,10.5 p24,25 k21.8,33.5 f21,42 e18.4,18 w14.6,24 b4,37`, `${FRONT} e18.4,20 w14.6,26 b4,13`, `${FRONT} e18.4,20 w14.6,26 b6,-2`, `${FRONT} e18.4,20 w14.6,26 b4,13`, `${FRONT} e18.4,20 w14.6,26 b4,36`),
  "jumping-jacks": loop(230, F, "* h24,7 n24,12.5 p24,27 k22.6,35.6 f22.4,44.4 e18.4,19.6 w17.4,27.6", "* h24,7.4 n24,12.9 p24,27.4 k20.4,35.6 f17.6,43.4 e16,13.6 w8,13.4", "* h24,8 n24,13.5 p24,28 k18.4,35.6 f13.4,43.4 e16.4,8.6 w17.4,0.6", "* h24,7.4 n24,12.9 p24,27.4 k20.4,35.6 f17.6,43.4 e16,13.6 w8,13.4"),
  "jump-squat": jump("h24.9,1.4 n24.3,6.8 p24,21 f23.4,38.6 w20,22"),
  "jumping-lunge": loop(480, F, `${LUNGE_LOW} w30,30 W19,33`, "h24.6,3 n24,8.4 p23.7,22.6 f26,38.6 F21,38 w27,23 W22,23.6", "h24.6,14.6 n24,20 p23.7,34.2 F33,44.4 f11,43 k20.5,42.4 K32.4,35.4 w19,33 W30,30", "h24.6,3 n24,8.4 p23.7,22.6 f21,38 F26,38.6 w22,23.6 W27,23"),
  "box-jump": loop(560, [box(28, 31, 17, 15), FLOOR], "h16.4,18.4 n14,23 p6.6,35 f11,44.4 w3.6,35", "h22,3.6 n20.4,8.8 p16,22.2 k24,26 f19.6,33.4 w34,4.6", "h39.6,3 n37.2,7.8 p29.8,19.9 f36.6,30 w46,20", "h37.6,-7.4 n37,-2 p36.7,12.2 f36.6,29.6 w38,13.4", "h39.6,3 n37.2,7.8 p29.8,19.9 f36.6,30 w46,20", "h16.4,18.4 n14,23 p6.6,35 f11,44.4 w3.6,35"),
  "broad-jump": loop(560, F, "h15.4,19.6 n12.8,24.4 p5.5,36.6 f10,44.4 w2,36", "h31,7.6 n27.4,11.6 p17.6,22 k21,31 f13,36 w41,4.6", "h41,22 n37.4,26 p27.6,36 f36,44.4 w48,37.5", "h36.9,7.4 n36.3,12.8 p36,27 f36,44.4 w37,28.6"),
  "tuck-jump": jump("h25.4,1 n24.4,6.4 p21.6,20.2 k30,17.4 f26.4,25.6 w32.6,18.6"),
  "skater-jump": loop(560, F,
    "= h12.6,13.4 n14,18.6 p14.6,32.6 k10,37 f12,44.4 K22,37.4 F26,42.4 e9,24.6 w13,30 E21,22 W25,27", "= h22,6.4 n22.6,11.8 p24,25.4 k18,31.4 f15.4,39 K30,31.4 F33.4,38.6 e16,17 w11,22 E29,17 W34,22",
    "= h35.4,13.4 n34,18.6 p33.4,32.6 k26,37.4 f22,42.4 K38,37 F36,44.4 e27,22 w23,27 E39,24.6 W35,30", "= h26,6.4 n25.4,11.8 p24,25.4 k18,31.4 f14.6,38.6 K30,31.4 F32.6,39 e19,17 w14,22 E32,17 W37,22"),
  "depth-jump": loop(480, [box(1, 28, 13, 18), FLOOR], "h9.9,-10.4 n9.3,-5 p9,9.2 f8.6,26.6 w10,10.6", "h20.9,-3 n20.3,2.4 p19,16.4 f24,32 F16,30 w26,14", "h31.6,18 n29.2,22.8 p22,35 f27,44.4 w18.6,34.6", "h28.9,7.4 n28.3,12.8 p27.4,27 f27,44.4 w43.6,15", "h27.9,1.4 n27.3,6.8 p27,21 f26.6,38.6 w30,-8.4", "h31.6,18 n29.2,22.8 p22,35 f27,44.4 w18.6,34.6", "h27.9,7.4 n27.3,12.8 p27,27 f27,44.4 w28,28.6"),

  /* lower body */
  squat: squatHands([], "w25,28.6", "w42,22.4"),
  "barbell-back-squat": repeat([FLOOR, (p) => bar(4, 44, p.n[1] + 0.4)], `${WIDE} e16.4,18.6 w14.4,12.8`, `${FRONT_SQUAT} e16.4,28.4 w14.4,22.6`),
  "barbell-front-squat": squatHands([barEnd], "h23.2,7.6 e32,14.6 w27.4,12", "h27.6,19 e34.6,25.4 w29.8,23.4"),
  "goblet-squat": squatHands([(p) => kb(p.w[0] + 1.6, p.w[1] + 1)], "e26.4,21 w29,14.8", "e30,32 w32.6,25.6"),
  "box-squat": squatHands([box(4, 37.8, 13.5, 8.2)], "w25,28.6", "h30.4,20.2 n27.4,24.8 p17.6,35.2 w42.6,23.6"),
  "leg-press": repeat([line("M5 44L12.6 22M5 44H17", 2.2, 0.55), (p) => line(`M${p.f[0] - 1.6} ${p.f[1] - 7}L${p.f[0] + 6} ${p.f[1] + 5.6}`)], "h11.8,18.6 n12.6,24 p17.6,37 w20.6,38 f32,26.4", "h11.8,18.6 n12.6,24 p17.6,37 w20.6,38 k22.2,28.4 f27.4,31.6"),
  "hack-squat": repeat([line("M30 45.6L42 41", 2.4), (p) => pad(`M${p.n[0] - 4} ${p.n[1] - 1}L${p.p[0] - 4} ${p.p[1] + 1}`)], "h17.4,7.7 n18.6,13 p23.4,26.4 f33.4,41.2 w23.4,15", "h20.1,15.2 n21.3,20.5 p26.1,33.9 f33.4,41.2 w26.1,22.5"),
  "pistol-squat": repeat(F, `${STAND} K29.4,34 F35,41 w38,16`, "h28.6,20.4 n25.6,25 p17.4,36.6 f23,44.4 K26.4,35.4 F35.4,34.8 w41,24.6"),
  "cossack-squat": loop(1200, F, "= h24,11 n24,16.4 p24,30.6 k17,37 f11,44.4 K31,37 F37,44.4 e19,22.6 w23,26 E29,22.6 W25,26",
    "= h17.6,19.8 n18.4,25.2 p18.6,38.4 k9.6,35.8 f11,44.4 K28,41.2 F37,44.4 e14,31.4 w18,34.8 E23,31.4 W19,34.8", "= h24,11 n24,16.4 p24,30.6 k17,37 f11,44.4 K31,37 F37,44.4 e19,22.6 w23,26 E29,22.6 W25,26",
    "= h30.4,19.8 n29.6,25.2 p29.4,38.4 k20,41.2 f11,44.4 K38.4,35.8 F37,44.4 e25,31.4 w29,34.8 E34,31.4 W30,34.8"),
  "wall-sit": hold([FLOOR, WALL(10)], "h14.4,15.8 n14.2,21.2 p14.2,35.4 k23.2,35.4 f23.2,44.4 w15,37"),
  "isometric-squat-hold": hold(F, `${SQUAT} w42,22.4`),
  "bulgarian-split-squat": repeat([bench(2, 14, 34), FLOOR, dumbbellUpright], "h25,9.4 n24.4,14.8 p23.4,29 f31,44.4 K17,36 F8,33 w24.6,30.6", "h26,17.4 n25,22.8 p22.4,36.6 f31,44.4 K17.6,43.6 F8,33 w25,38.6"),
  "split-squat": repeat(F, `${LUNGE} e17.6,23 w22.4,28.4`, `${LUNGE_LOW} e20,26.4 w23.4,33.4`),
  lunges: lunge([], ""),
  "reverse-lunge": repeat(F, "h33.6,7.4 n33,12.8 p32.7,27 f33,44.4 F32.6,44.4 K33.4,36 w33.4,28.4", "h30,9.4 n29.4,14.8 p29,29 f33,44.4 F21.6,41 w29.8,30.4", `${LUNGE_LOW} w24.6,35.6`),
  "walking-lunge": loop(820, F, `${LUNGE_LOW} w24.6,35.6`, `${STAND} f24,44.4 F24,36 K31,30 w24.6,28.4`, "h24.6,14.6 n24,20 p23.7,34.2 F33,44.4 f11,43 k20.5,42.4 K32.4,35.4 w24.6,35.6", `${STAND} F24,44.4 f24,36 k31,30 w24.6,28.4`),
  "lateral-lunge": repeat(F, "= h27,7 n27,12.5 p27,27 k25.6,35.6 f25,44.4 K28.6,35.6 F29.6,44.4 e22,20 w25,25 E32,20 W29,25", "= h22.6,10.6 n23,16 p23,30.2 k16,35.6 f16.6,42 K26.8,37 F29.6,44.4 e18,23.6 w21.4,28.6 E28,23.6 W25,28.6", "= h14.6,19 n16,24.2 p18,37.4 k9,36.4 f9,44.4 K24.4,41 F29.6,44.4 e12,31 w15,35 E21,31 W18,35"),
  "curtsy-lunge": repeat(F, "= h24,7 n24,12.5 p24,27 k22.4,35.6 f22,44.4 K26,35.6 F27,44.4 e18.6,20 w22,25 E29.4,20 W26,25", "= h23,15 n23.4,20.4 p24,34.4 k17.6,37 f22,44.4 K23.4,42.8 F15,44.2 e18,28 w21.4,33 E28.8,28 W25.4,33"),
  "step-ups": repeat([box(25, 34, 20, 12), FLOOR], "h22,7 n21,12.4 p17.4,26.4 k28,25.4 f31,33 F16,44.4 w23,28", "h33.4,-4.4 n32.8,1 p32.4,15.2 f32,32.6 F31,32.6 w33.6,16.8"),
  "barbell-deadlift": deadlift(bigPlate),
  "sumo-deadlift": repeat([FLOOR, barbell], "* h24,18 n24,23.4 p24,35 k14,35.8 f14,44.4 e21.8,31 w21.4,39", "* h24,8 n24,13.4 p24,27.6 k18.4,35.6 f14,44.4 e21.8,21.4 w21.4,29.4"),
  "trap-bar-deadlift": repeat([FLOOR, barbell], "* h24,17 n24,22.4 p24,34.4 k17,36.4 f20,44.4 e16.4,30.4 w15,38.4", `${FRONT} e17.6,20 w15,28`),
  "romanian-deadlift": romanian(bigPlate),
  "rdl-dumbbells": romanian(dumbbell),
  "kettlebell-deadlift": repeat([FLOOR, kettlebell], `${LIFT} w26,38.4`, `${STAND} w25.4,28.6`),
  "single-leg-rdl": repeat([FLOOR, dumbbell], `${STAND} F20.4,44 w25.6,28.6`, "h38.6,24 n33.2,25.4 p19.4,27.4 f24,44.4 K10.6,26 F1.6,25 w32.6,40.6"),
  "good-morning": repeat([FLOOR, (p) => plate(p.n[0] - 1, p.n[1] - 0.6, 4.4)], `~ ${STAND} e23.4,19.8 w23.6,13.4 E23.4,19.8 W23.6,13.4`, `~ ${HINGE} e24.4,28 w29.4,23.9`),
  "hip-thrust": repeat([line("M2 37.6H13V46"), FLOOR, (p) => plate(p.p[0] - 1, p.p[1] - 5, 4.6)], "h8.2,29.9 n12.6,33 p23.6,42 f35.4,44.4 w22.6,37", "h6.8,33.8 n12.2,34.6 p26.4,35.4 f35.4,44.4 w25.4,30.4"),
  "glute-bridge": bridge(),
  "single-leg-glute-bridge": bridge("K34.6,37.8 F42.6,33.6", "K33.2,30.4 F41,25.8"),
  "glute-bridge-hold": hold(F, "h7.3,40.6 n12.6,42 p25.2,34.6 f36.5,44.4 w28.2,44.4"),
  "back-extension": repeat([pad("M19 32L28 37"), line("M24 35L27 46M41 40V46", 2.2, 0.55)], "<~ h8.6,40.6 n12.8,37.2 p24.6,29.4 f40,38 e19.2,37.8 w16,39.6", "<~ h7.6,19.7 n12.3,22.4 p24.6,29.4 f40,38 e14.7,28.3 w12,26"),
  "cable-pull-through": repeat([FLOOR, cableTo(2, 42)], `${HINGE} e26,30.8 w20,35.8`, `${STAND} e24.6,21 w25.4,28.4`),
  "nordic-hamstring-curl": repeat([pad("M4 39V44"), FLOOR], "h19.2,14.6 n18,20 p15.6,34 k15,43 f6,43.6 w23.6,26", "h37.2,25 n33,28.4 p22,37.4 k15,43 f6,43.6 w39.4,36"),
  "leg-curl": repeat([line("M5 36H37M10 36V46M32 36V46", 2.2, 0.55), (p) => spot(p.f[0] + 1, p.f[1] - 3.4, 2)], "< h7,28.4 n12.4,31 p26.4,32.6 k35.4,33 f44.4,34 e10,38 w12,41", "< h7,28.4 n12.4,31 p26.4,32.6 k35.4,33 f33,24.2 e10,38 w12,41"),
  "stability-ball-hamstring-curl": repeat([FLOOR, (p) => spot(p.f[0] + 0.6, 40.4, 5.2)], "h7.3,40.6 n12.6,42 p25.6,36.4 f42,33.6 w28.2,44.4", "h7.3,40.6 n12.6,42 p24.6,34 k32,27 f33.6,33.6 w28.2,44.4"),
  "leg-extension": repeat([line("M13.6 20L14.4 38H27M20 38V46", 2.2, 0.55), (p) => spot(p.f[0] + 2.6, p.f[1] - 2.4, 2)], "h18,15.6 n18,21 p18,34.6 k27.4,34.6 f26.4,43.4 w19.6,36", "h18,15.6 n18,21 p18,34.6 k27.4,34.6 f36.4,32.8 w19.6,36"),
  kickback: repeat(F, `${KNEELING} K19.5,44 F10.5,44.6`, `${KNEELING} K19.5,44 F10.5,44.6 k11,32.6 f2,31`),
  "donkey-kick": repeat(F, `${KNEELING} K19.5,44 F10.5,44.6`, `${KNEELING} K19.5,44 F10.5,44.6 k10.8,32.4 f10,23.4`),
  "hip-abduction-machine": machineLegs("k20.6,36 f20,44.4", "k14.4,34.4 f13.4,43.2"),
  "hip-adduction-machine": machineLegs("k14.4,34.4 f13.4,43.2", "k20.6,36 f20,44.4"),
  "cable-hip-abduction": repeat([line("M5 2V46", 2.2, 0.55), FLOOR, (p) => pulley(5, 43) + cable(5, 43, p.F[0], p.F[1] - 1)], "= h20,7 n20,12.5 p20,27 k19.4,35.8 f19,44.4 K21.4,35.8 F22.6,43.6 e13,16.6 w6.4,20.6 E25,19.6 W25.6,27.4", "= h19.4,7 n19.6,12.5 p20,27 k19.4,35.8 f19,44.4 K28,31.4 F36.4,35 e13,16.6 w6.4,20.6 E25,19.6 W25.6,27.4"),
  "banded-lateral-walk": loop(520, [FLOOR, kneeBand],
    "= h20,10 n20,15.4 p20,29.4 k15.4,36 f14.6,44.4 K24.6,36 F25.4,44.4 e14.6,22.6 w19,26 E25.4,22.6 W21,26", "= h24,10.6 n24,16 p24,30 k17.4,36.4 f14.6,44.4 K31,36.4 F34,44.4 e18.6,23 w23,26.6 E29.4,23 W25,26.6",
    "= h29,10 n29,15.4 p29,29.4 k24.4,36 f23.4,44.4 K33.6,36 F34,44.4 e23.6,22.6 w28,26 E34.4,22.6 W30,26", "= h24,10.6 n24,16 p24,30 k17.4,36.4 f14.6,44.4 K31,36.4 F34,44.4 e18.6,23 w23,26.6 E29.4,23 W25,26.6"),
  "calf-raise": repeat([box(27, 42, 12, 4), toe(28.4, 40)], "h25.4,7.8 n24.8,13.2 p24.4,27.2 f24.4,44.6 w25.6,29", "h25.4,0.2 n24.8,5.6 p24.4,19.6 f24.6,37 w25.6,21.4"),
  "single-leg-calf-raise": repeat([WALL(41), box(27, 42, 12, 4), toe(28.4, 40)], "h25.4,7.8 n24.8,13.2 p24.4,27.2 f24.4,44.6 K25,36 F16.6,38 w40,16.6", "h25.4,0.2 n24.8,5.6 p24.4,19.6 f24.6,37 K25,28.4 F16.6,30.4 w40,9"),
  "seated-calf-raise": repeat([SEAT, box(28, 43.6, 12, 2.4), toe(30, 42.4), (p) => pad(`M${p.k[0] - 4} ${p.k[1] - 3.6}H${p.k[0] + 5}`)], "h17.4,13.8 n16.8,19.2 p15.6,33.2 k25.4,36.6 f26,45 w24,33", "h17.4,13.8 n16.8,19.2 p15.6,33.2 k25.6,31.4 f26.4,39.6 w24,28"),
  "copenhagen-plank": hold([bench(33, 47, 36), FLOOR], `${ON_SIDE} p26.9,35 f43.8,34 K34,39.6 F42,43`),

  /* mobility */
  "neck-tilts": loop(1200, F, `${FRONT} e18.6,20 w17.6,28`, `${FRONT} h19.8,9 e18.6,20 w17.6,28`, `${FRONT} e18.6,20 w17.6,28`, `${FRONT} h28.2,9 e18.6,20 w17.6,28`),
  "shoulder-circles": loop(520, F, `${STAND} n24.2,13.4 w24.6,29.2`, `${STAND} n25.9,12.6 w26.3,28.4`, `${STAND} n25,11.5 w25.4,27.3`, `${STAND} n22.8,12.4 w23.2,28.2`),
  "arm-circles": loop(300, F, `${FRONT} e16,10.6 w8.4,8.6`, `${FRONT} e17,12.6 w10.4,12.6`, `${FRONT} e16,14.6 w8.4,16.6`, `${FRONT} e15.6,12.6 w7,12.6`),
  "band-shoulder-dislocate": repeat([FLOOR, (p) => band(`M${p.w[0]} ${p.w[1]}Q24 ${p.w[1] - 3} ${p.W[0]} ${p.W[1]}`)], `${FRONT} e17.6,19 w11.4,24`, `${FRONT} e18,6.4 w12.6,0.4`, `${FRONT} e16.4,14.6 w8.6,17.4`),
  "cat-cow": repeat(F, `${KNEELING} h36,34 c26,26 e33,37.2`, `${KNEELING} h36,24.4 c26,37 e33,37.2`),
  "thread-the-needle": repeat(F, `${KNEELING} E33.8,37 W36,45 e29.4,23 w33.6,16`, "~ h36,42.2 n31,40.2 p18.4,34 k19.4,43 f10.5,44.6 E34.6,42.4 W36,45 e27.4,43.8 w22.6,44.6"),
  "thoracic-rotation": repeat(F, `${KNEELING} W33.4,45 e32.6,36.8 w38,32`, `~ ${KNEELING} W33.4,45 h37.9,26.8 E33.2,37.2 e35.4,31 w37.4,27.6`, `${KNEELING} h37.4,25.8 W33.4,45 e32,20.6 w36.4,23.6`),
  "worlds-greatest-stretch": repeat(F, "h39,28.2 p20,33 f29.6,44.4 F5,43 n33.7,29.2 W34.4,44.8 e30,35.6 w32.6,41.4", "~ h38.8,27.6 p20,33 f29.6,44.4 F5,43 n33.7,29.2 W34.4,44.8 E34,37 e36.6,30.4 w39,29.4", "h37.6,25.4 p20,33 f29.6,44.4 F5,43 n33.7,29.2 W34.4,44.8 e34,21.3 w34.4,13.4"),
  "hip-90-90-switch": loop(1000, F, "= h24,20.6 n24,26 p24,40 k14.4,36.8 f16,44.4 K31,36 F38,42.4 e17.6,31.4 w14,39 E30.4,31.4 W34,39", "= h24,20.6 n24,26 p24,40 k17.4,33.8 f12.4,42 K30.6,33.8 F35.6,42 e17.6,31.4 w14,39 E30.4,31.4 W34,39",
    "= h24,20.6 n24,26 p24,40 k17,36 f10,42.4 K33.6,36.8 F32,44.4 e17.6,31.4 w14,39 E30.4,31.4 W34,39", "= h24,20.6 n24,26 p24,40 k17.4,33.8 f12.4,42 K30.6,33.8 F35.6,42 e17.6,31.4 w14,39 E30.4,31.4 W34,39"),
  "chest-stretch": hold([FLOOR, WALL(13)], `h27.4,7.6 n26.4,13 p25,27.2 f29,44.4 F19,44 e18.4,13.6 w15.6,6.4 E27,21.4 W27.6,29`),
  "hip-flexor-stretch": repeat(F, "h20.6,14.6 n20,20 p19.4,34.2 f30,44.4 K17.6,43 F8.6,44 w28.6,33", "h24.8,16.8 n24.2,22.2 p23.6,36.4 f30,44.4 K17.6,43 F8.6,44 w32,34"),
  "hamstring-stretch": repeat(F, "h17.4,23.4 n16.6,28.8 p14,42.6 f31.8,43.6 w27.4,39.6", "h30.2,31.6 n25.4,34 p14,42.6 c19.4,36.6 f31.8,43.6 w33.4,41"),
  "quad-stretch": hold([FLOOR, WALL(41)], `${STAND} K23.4,36 F16.4,30.6 E19.4,20 W17,28 w39.6,17`),
  "calf-stretch": repeat([FLOOR, WALL(42)], "h30.2,12.2 n26.8,16.4 p18.6,28 f25.6,44.4 F10.4,43 w41,20", "h33.4,14.2 n30,18.4 p20.8,29.2 f25.6,44.4 F10.4,43 w41,20"),
  "pigeon-stretch": repeat(F, "~ h23.4,20.6 n22.6,26 p20.4,40 k29.4,42.4 f24.4,44.6 F2.6,44.2 K11.6,42.6 w28.4,40.4 e23.6,33.8", "~ h38,35.8 n33,34 p20.4,40.4 k29.4,42.6 f24.4,44.6 F2.6,44.2 K11.6,42.6 w45,43.6 e38.6,39.6"),
  "butterfly-stretch": repeat(F, "* h24,18.6 n24,24 p24,38.4 k14.6,36 f22,42.6 e17.4,31.4 w21.4,39", "* h24,19.4 n24,24.8 p24,38.8 k14.2,40 f22,43.2 e17.4,32.2 w21.4,39.8"),
  "childs-pose": repeat(F, `${KNEELING}`, "h30.6,41.4 n26.4,38 p13.4,37.4 c20.4,34.6 k20,44 f11,44.6 w41.4,44.6"),
  "downward-dog": repeat(F, "h43.8,27 n39,29.3 p26.3,35.7 w39,45 f10.5,43.6", "h30.2,38.8 n26.4,34.8 p15.1,26.2 w39,45 f10.5,43.6"),
  "cobra-stretch": repeat(F, "< h9,41.2 n14.4,42 p27.4,43 f45.2,43.8 w19,44.6", "< h14.4,26.6 n17,31.4 p27.2,42.6 c19.4,39.4 f45.2,43.8 w19,44.6"),

  /* shoulders */
  "overhead-press": press([barbell]),
  "dumbbell-shoulder-press": press([dumbbells]),
  "arnold-press": repeat([FLOOR, dumbbells], `${FRONT} h24,9.4 n24,14.8 p24,28.4 e18.6,21.4 w20,14`, `${FRONT} h24,9.4 n24,14.8 p24,28.4 e15,17.4 w14.6,9.6`, `${FRONT} h24,9.4 n24,14.8 p24,28.4 e17,9.5 w15.4,1.8`),
  "machine-shoulder-press": repeat([line("M15 38H33M24 38V46M9 0V46M39 0V46", 1.8, 0.45), (p) => line(`M${p.w[0]} ${p.w[1] - 3}V${p.w[1] + 3}M${p.W[0]} ${p.W[1] - 3}V${p.W[1] + 3}`)], `${FRONT_SEATED} e15,22.6 w14.6,15`, `${FRONT_SEATED} e17,11.6 w15,3.8`),
  "kettlebell-press": repeat([FLOOR, (p) => kb(p.w[0], p.w[1] - 2.6)], `${FRONT} h24,9.4 n24,14.8 p24,28.4 e17.6,21 w17,14 E29.4,22 W29.6,30`, `${FRONT} h24,9.4 n24,14.8 p24,28.4 e19.6,8 w19,0.4 E29.4,22 W29.6,30`),
  "landmine-press": repeat([(p) => line(`M2 45L${p.w[0] + 3} ${p.w[1] - 3}`) + plate(p.w[0] + 2, p.w[1] - 2, 3.8), FLOOR], "h27.6,9.6 n26,14.8 p22.6,28.4 f27,44.4 F15,44 e26.4,22 w31,16.4", "h29,9.4 n27.2,14.6 p22.8,28.2 f27,44.4 F15,44 e34.4,11.6 w40.6,6.6"),
  "push-press": repeat([FLOOR, barbell], `${FRONT} h24,9.4 n24,14.8 p24,28.4 e15,20.6 w14.6,12.6`, "* h24,13 n24,18.4 p24,31.6 k18,37 f21,44.4 e15,24.2 w14.6,16.2", `${FRONT} h24,8.4 n24,13.8 p24,27.6 e17,8.4 w15,0.6`),
  "pike-push-up": repeat(F, "< h15,35 n17.4,30.2 p31,26.2 w11,44.6 f35,43.6", "< h6.6,40.6 n10.6,37 p23.2,30.6 w11,44.6 f35,43.6"),
  "wall-handstand-push-up": repeat([WALL(8), FLOOR], "< h18.6,34.2 n19.4,28.9 p16.4,15 f10.8,-2 w21,44.8", "< h16.8,41 n19,36 p16.4,22 f10.6,5 w21,44.8"),
  "lateral-raises": repeat([FLOOR, dumbbellsUpright], `${FRONT} e18.8,19.8 w17.4,27.6`, `${FRONT} e15.6,13.6 w8,13`),
  "cable-lateral-raise": repeat([FLOOR, (p) => pulley(44, 43) + cable(44, 43, p.w[0], p.w[1])], `${FRONT} e19.4,20 w20,28 E29.2,19.8 W30.4,27.6`, `${FRONT} e15.6,13.6 w8,13 E29.2,19.8 W30.4,27.6`),
  "front-raise": repeat([FLOOR, dumbbell], `${STAND} e24.6,20.8 w26,28.6`, `${STAND} e32.2,13.6 w40,12.8`),
  "reverse-fly": repeat([FLOOR, dumbbellsUpright], "* h24,16.4 n24,20.4 p24,27.6 k21.4,35.8 f21,44.4 e21,27.4 w21.4,35", "* h24,16.4 n24,20.4 p24,27.6 k21.4,35.8 f21,44.4 e15.8,20 w8,18.6"),
  "reverse-pec-deck": repeat([line("M15 34H33M24 34V46", 2.2, 0.55), (p) => line(`M${p.w[0]} ${p.w[1] - 3}V${p.w[1] + 3}M${p.W[0]} ${p.W[1] - 3}V${p.W[1] + 3}`)], `${FRONT_SEATED} e17.4,23.4 w22,19.6`, `${FRONT_SEATED} e15.4,18 w7.6,17`),
  "upright-row": repeat([FLOOR, barbell], `${FRONT} e18.8,20.4 w20,28`, `${FRONT} e15.4,12.4 w20,18.6`),
  "band-external-rotation": repeat([FLOOR, (p) => band(`M46 20.6L${p.w[0]} ${p.w[1]}`)], `${FRONT} e19.4,20 w26,21 E29.2,19.8 W30.4,27.6`, `${FRONT} e19.4,20 w19.4,21.6 E29.2,19.8 W30.4,27.6`, `${FRONT} e19.4,20 w11.6,20.6 E29.2,19.8 W30.4,27.6`),

  /* skills */
  "l-sit-hold": hold([FLOOR, line("M17 41H31M20 41V46M29 41V46")], "h22.6,18.4 n22.4,23.8 p22,38 f39.8,37.4 w24.4,39.7"),
  "wall-handstand-hold": hold([WALL(8), FLOOR], "< h18.6,34.2 n19.4,28.9 p16.4,15 f10.8,-2 w21,44.8"),
  "handstand-hold": hold(F, "* h24,34.6 n24,29.2 p24,15 k22.6,6.2 f22.4,-2.6 e18,37 w16.4,44.8"),
  "tuck-front-lever-hold": hold([line("M8 4H40")], "h9.4,18.6 n14.8,19.4 p29,19.4 k22.4,13.4 f31,12.6 w20,4.4"),
  "tuck-planche-hold": hold(F, "h37.6,28 n32.6,30 p19,28.6 c26,27 k26.6,33.4 f18,36.4 w27,45"),
  "ring-support-hold": hold([rings], "* h24,6.6 n24,12 p24,26 k22.4,34.6 f22.4,43.4 e17.4,18.6 w15,26"),
  "muscle-up": repeat([(p) => line(`M5 ${p.w[1]}H43`)], "* h24,25 n24,30.4 p24,44.4 k22,51 f24.5,57 e17.5,25 w15,17", "* h24,11.4 n24,16.8 p24,31 k22,38.6 f24.5,45 e16.4,24.4 w15,17", "* h24,6.8 n24,12.2 p24,26.4 k22,34 f24.5,40.4 e13.8,15.4 w15,17", "* h24,2.4 n24,7.8 p24,22 k22,29.6 f24.5,36 e15,9.6 w15,17", "* h24,-4 n24,1.4 p24,15.4 k22,23 f24.5,30 e17.4,9 w15,17"),
};
