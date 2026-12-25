import {
  fig, line, floor, bar, plate, db, kb, ball, ring, pulley, cable, band, box, bench, pad,
  hold, up, down, right, left, sideways, turn, motion,
} from "./kit";

/*
 * One pictogram per catalogue exercise, keyed by slug. Variants of one
 * movement share a pose and differ by grip, equipment or a small mark (a
 * clock for holds, arrows for direction), so diamond, archer and plain
 * push-ups stay distinct at 40 px. web/tests/unit/test_exercise_icons.py
 * fails when a catalogue slug has no entry here.
 */

const FRONT = "= h24,7 n24,12.5 p24,27 k22,35.5 f21,44 K26,35.5 F27,44 e19,20 w18,27 E29,20 W30,27";
const LOW = "= h24,11.5 n24,16.5 p24,29.5 k22,37 f21,45 K26,37 F27,45 e16.5,12 w15,5.5 E31.5,12 W33,5.5";
const SIDE = "h24.5,7 n24,12.5 p23.5,27 k24.5,35.5 f24,44.5 K23,35.5 F22.5,44.5 e24,20 w24.5,27";
const SQUAT = "h27,11.5 n24.5,16.5 p15,28.5 k27,30 f24.5,44.5 K25.5,30.5 F23,44.5 e29,22 w35,21";
const FSQUAT = "= h24,10 n24,16 p24,29 k14,32 f16,44 K34,32 F32,44 e17,21 w14,15.5 E31,21 W34,15.5";
const HINGE = "h37.5,18 n33,21 p16,25 k23,34.5 f20,45 K20,35 F17,45 e33,28 w33,35";
const BENCHED = "= h9.5,27.5 n14.5,29.5 p30,29.5 k37,33 f38.5,43.5 e16,22 w17.5,15";
const HIGH = "h9.2,27 n14,29.3 p26.7,35.7 e14.4,37.2 w14,45 k34.4,40 f42.5,43.6";
const QUAD = "h38,24.5 n33,29 p19,29 e33,36.5 w33,44.5 k19,44 f9,44.5";
const SUPINE = "h7.5,40.5 n12,42 p26,42 e17,44.5 w22,44.5";
const FSEAT = "= h24,9 n24,14.5 p24,29 k19,33 f19,44 K29,33 F29,44 e18,21 w17,28 E30,21 W31,28";
const HANG = "= h24,12 n24,17.5 p24,30 k21.5,37 f25,43 K26.5,37 F22.5,43 e14.5,14 w15,5 E33.5,14 W33,5";
const LUNGE = "h24,7.5 n24,13 p23.5,28 e23,20.5 w22.5,28 k33,34 f33.5,45 K18,41 F9,42.5";

const BENCH = bench(7, 41, 33);
const PULLUP_BAR = line("M4 5H44");
const posed = (base: string, extra = "") => fig(`${base} ${extra}`);

const pushupFront = (arms: string) => floor(3, 45, 46) + fig(`= h24,21 n24,26 p24,29 k22,30 f21,31 K26,30 F27,31 ${arms}`);
const deadliftBody = "h35.5,16.5 n31.5,20 p18,26 e31,27.5 w30.5,34 k27.5,35.5 f25,45 K24.5,36 F23,45";
const benchArms = (props: string) => BENCH + props;
const incline = (arms: string) =>
  line("M12 22L24 38H40M22 38V45M36 38V45", 2.2, 0.55) + fig(`= h14.5,14 n18,19 p28,33 k36,33.5 f37,44 ${arms}`);

export const EXERCISE_ICONS: Record<string, string> = {
  /* arms */
  "bicep-curl": db(18.5, 13.5) + db(30.5, 31) + posed(FRONT, "e18,21 w18.5,15 E30,20.5 W30.5,28"),
  "barbell-curl": posed(FRONT, "e18,21 w18.5,15 E30,21 W29.5,15") + bar(9, 39, 15),
  "hammer-curl": db(18.5, 14, true) + db(30.5, 31, true) + posed(FRONT, "e18,21 w18.5,15 E30,20.5 W30.5,28"),
  "preacher-curl": pad("M22 21L32 31") + line("M10 31H24M17 31V45", 2.2, 0.55)
    + fig("h19,9.5 n20,15 p18,30 e29,25 w33,16 k28,31 f28,44") + db(33, 14),
  "incline-dumbbell-curl": line("M9 16L18 35H32M27 35V45", 2.2, 0.55)
    + fig("h12,10 n14.5,15 p22,32 e15,24 w20,19 E15,24 W15,31 k30,32 f31,44") + db(20.5, 17.5) + db(15, 33.5, true),
  "cable-curl": pulley(40, 43) + cable(30, 18, 39, 41.5) + posed(SIDE, "e23.5,20 w30,17"),
  "band-curl": band("M21 44Q13 30 18.5 15M27 44Q35 30 29.5 15") + posed(FRONT, "e18,21 w18.5,15 E30,21 W29.5,15"),
  "reverse-curl": posed(SIDE, "e23.5,20 w31.5,20") + plate(33, 20, 4.4) + turn(9, 9, 3.4),
  "wrist-curl": line("M8 31H22M12 31V45", 2.2, 0.55)
    + fig("h25,11 n22,16 p16,30 e22,25 w31,27 k29,30 f29,44") + db(34, 25, true) + up(40, 30, 7),
  "reverse-wrist-curl": line("M8 31H22M12 31V45", 2.2, 0.55)
    + fig("h25,11 n22,16 p16,30 e22,25 w31,27 k29,30 f29,44") + db(34, 25, true) + down(40, 19, 7),
  "tricep-pushdown": line("M33 6V24", 1.6) + pulley(33, 4) + line("M29.5 24.5H36")
    + fig("h21,8 n21,13 p20.5,28 e22.5,21 w30,25 k22,36 f21,45 K19.5,36 F18,45"),
  "overhead-triceps-extension": fig("h28,13 n24.5,17.5 p24,31 e23,6.5 w16,10.5 k24.5,38 f24,45 K23,38 F22.5,45") + db(14.5, 10.5, true),
  "skull-crusher": benchArms(plate(9, 17.5, 4.2)) + fig("= h9.5,27.5 n14.5,29.5 p30,29.5 k37,33 f38.5,43.5 e15,20 w10,18"),
  "triceps-kickback": line("M36 35H45M40 35V45", 2.2, 0.55) + db(16, 27.5)
    + fig("h37.5,18 n33,21 p16,25 k23,34.5 f20,45 K20,35 F17,45 e25,25.5 w17,27.5 E36,28 W38,35"),
  "close-grip-bench-press": benchArms(line("M6 8H42", 2.2, 0.55) + `<circle cx="21" cy="8" r="2.2" fill="currentColor"/><circle cx="27" cy="8" r="2.2" fill="currentColor"/>`)
    + fig(`${BENCHED} e16,22 w17.5,15`),
  "bench-dips": box(26, 26, 18, 19) + fig("h20,12 n20,17 p20,30 e26,22 w30,26 k12,31 f4,44 K12,32 F5,45") + down(10, 14, 8),

  /* back */
  "pull-ups": PULLUP_BAR + posed(HANG),
  "chin-up": line("M4 9H44") + fig("= h24,4.8 n24,12 p24,25 e14.5,15 w19.5,9 E33.5,15 W28.5,9 k22,33 f25,39 K26,33 F23,39"),
  "eccentric-pull-up": PULLUP_BAR + posed(HANG) + down(42, 16, 10),
  "band-assisted-pull-up": PULLUP_BAR + band("M15 5Q13 44 24 44Q35 44 33 5") + posed(HANG),
  "scapular-pull-up": PULLUP_BAR + fig("= h24,13.5 n24,19 p24,31.5 e17,11 w15,5 E31,11 W33,5 k22.5,38.5 f22,45 K25.5,38.5 F26,45")
    + up(8, 30, 7) + up(40, 30, 7),
  "inverted-row": line("M29.6 22V46", 2.2, 0.55) + line("M29.6 20.4v3.6", 3.4) + floor() + fig("h40.3,35.8 n35,37 p21.2,40.1 e31.9,29.7 w29.6,22.2 k12.5,41.6 f4,44"),
  "ring-row": ring(29.6, 22) + floor() + fig("h40.3,35.8 n35,37 p21.2,40.1 e31.9,29.7 w29.6,22.2 k12.5,41.6 f4,44"),
  "lat-pulldown": line("M24 1V5", 1.6) + line("M10 6H38") + line("M14 33H34")
    + fig("= h24,14.5 n24,20 p24,31 e14,15 w13,7 E34,15 W35,7 k18,37 f18,45 K30,37 F30,45"),
  "straight-arm-pulldown": pulley(41, 4) + cable(36, 27, 40, 6) + line("M34 28L38 26")
    + fig("h28,10 n26,15 p20,28 e31,21 w35,27 k22,36 f21,44.5 K20,36 F18,44.5"),
  "seated-row": cable(20, 25, 44, 25) + line("M40 28V39", 2.4) + line("M8 34H26M12 34V45", 2.2, 0.55)
    + fig("h17,13 n18,18.5 p16,32 e11,25 w20,25 k28,30 f39,33"),
  "barbell-row": floor() + plate(27.5, 32.5, 5.2)
    + fig("h37.5,18 n33,21 p16,25 e24.5,21.5 w27,29 E26,24 W28,30 k23,34.5 f20,45 K20,35 F17,45"),
  "dumbbell-row": line("M13 33H40M17 33V45M36 33V45", 2.2, 0.55) + db(28, 26)
    + fig("h37,18 n32,21 p17,22 e24,15 w28,24 E34,28 W34,33 k21,33.5 f22,45 K16,33 F7,33"),
  "chest-supported-row": pad("M17 41L33 23") + line("M25 32V45", 2.2, 0.55) + db(25, 33.5)
    + fig("h33,15 n29,20 p15,36 e21,21 w25,31 k10,41 f6,45"),
  "t-bar-row": floor() + line("M6 45L31 30") + plate(33, 29, 4)
    + fig("h37.5,18 n33,21 p16,25 e25,22 w28.5,29.5 k23,34.5 f20,45 K20,35 F17,45"),
  "machine-row": pad("M23 13V27") + line("M31 13V23") + line("M38 4V45M31 18H38", 2.2, 0.55) + line("M10 31H28", 2.2, 0.55)
    + fig("h16,10 n17,15.5 p17,30 e25,17 w31,18 k27,30 f27,44"),
  "band-row": band("M20 25Q33 21 39 32") + line("M8 34H26", 2.2, 0.55)
    + fig("h17,13 n18,18.5 p16,32 e11,25 w20,25 k28,30 f39,33"),
  "renegade-row": floor(3, 45, 46) + db(14.5, 43.5) + db(22, 32) + fig("h9.2,27 n14,29.3 p26.7,35.7 e20,24 w22,31.8 k34.4,40 f42.5,43.6 E17.8,36.3 W14.4,43.6"),
  "face-pull": pulley(44, 8) + cable(29, 8, 42, 8) + posed(SIDE, "e17,11 w29,8"),
  "band-pull-apart": band("M6 15Q24 19 42 15") + posed(FRONT, "e15,13 w6,13.5 E33,13 W42,13.5"),
  "prone-y-raise": floor() + fig("h14,37 n19,40 p33,41 k39,42.5 f45,43 e11,35 w4,31 E12,37.5 W5,38"),
  "barbell-shrug": posed(FRONT, "e19,20 w18,27 E29,20 W30,27") + bar(8, 40, 28) + up(13, 14, 6) + up(35, 14, 6),
  "dumbbell-shrug": posed(FRONT, "e19,20 w17.5,27 E29,20 W30.5,27") + db(17.5, 30, true) + db(30.5, 30, true) + up(13, 14, 6) + up(35, 14, 6),
  superman: floor() + fig("h12,33 n17,37 p30,40 e10,32 w4,28 k37,38 f44,34"),
  "arch-hold": floor() + fig("h12,33 n17,37 p30,40 e10,32 w4,28 k37,38 f44,34") + hold(41, 8),
  "dead-hang": PULLUP_BAR + fig("= h24,14 n24,19.5 p24,32 e17,12.5 w15,5 E31,12.5 W33,5 k22.5,39 f22,45 K25.5,39 F26,45") + hold(41, 26),

  /* chest */
  "push-ups": floor(3, 45, 46) + fig(HIGH),
  "knee-push-up": floor(3, 45, 46) + fig("h9.2,26.8 n14,29.4 p25,38.4 e14.4,37.2 w14,45 k32.1,43.9 f40,39.6"),
  "incline-push-up": box(4, 36, 13, 9) + floor(17, 45, 46) + fig("h10,16.6 n13.6,20.6 p23.1,31.2 e12.4,28.4 w10.4,36 k28.7,38.1 f35,44.4"),
  "decline-push-up": box(35, 32, 11, 13) + floor(3, 34, 46) + fig("h7,29.1 n12.4,29.4 p26.6,29.8 e13.6,37.2 w14,45 k35.3,30.5 f44,30.4"),
  "diamond-push-up": pushupFront("e16,34 w22,44 E32,34 W26,44") + line("M24 38.5l3 3-3 3-3-3z", 1.6),
  "archer-push-up": pushupFront("h20,21 n20,26 p21,29 e14,33 w14,44 E31,29 W43,44"),
  "plyometric-push-up": floor(3, 45, 46) + fig("h9.8,25.6 n14.8,27.8 p27.6,33.9 e19.9,34 w14.6,40 k34.8,39.1 f42.5,43.6") + line("M11 43v2M15 43v2M19 43v2", 1.6, 0.6),
  "bench-press": benchArms(plate(17.5, 10.5, 5)) + fig(BENCHED),
  "incline-barbell-bench-press": incline("e19,12 w20,5") + plate(20, 5, 4.3),
  "dumbbell-bench-press": benchArms(db(17.5, 12.5)) + fig(BENCHED),
  "incline-dumbbell-press": incline("e19,12 w20,5") + db(20, 4.5),
  "machine-chest-press": line("M11 10L13 31M12 31H28M37 4V45", 2.2, 0.55) + line("M33 13V21")
    + fig("h15,9 n16,14.5 p16,30 e24,19 w32,17 k27,30 f27,44"),
  dips: line("M5 25H15M33 25H43M8 25V45M40 25V45")
    + fig("= h24,9.5 n24,15 p24,28.5 e17,18 w13,25 E31,18 W35,25 k22,35 f25.5,41 K26,35 F22.5,41"),
  "ring-dip": ring(13, 25) + ring(35, 25)
    + fig("= h24,9.5 n24,15 p24,28.5 e17,18 w13,25 E31,18 W35,25 k22,35 f25.5,41 K26,35 F22.5,41"),
  "dumbbell-fly": line("M19 11H29V35H19Z", 1.6, 0.4) + db(6, 20, true) + db(42, 20, true)
    + fig("= h24,7.5 n24,13 p24,30 e14,16 w6,20 E34,16 W42,20 k21.5,38 f20.5,45 K26.5,38 F27.5,45"),
  "cable-fly": pulley(4, 4) + pulley(44, 4) + cable(6, 5.5, 21, 26) + cable(42, 5.5, 27, 26)
    + posed(FRONT, "e16,20 w21,26 E32,20 W27,26"),
  "pec-deck": pad("M10 6V19") + pad("M38 6V19") + posed(FSEAT, "e14,17 w14,8 E34,17 W34,8"),
  "dumbbell-pullover": line("M13 33H44M18 33V45M40 33V45", 2.2, 0.55) + db(5, 21, true)
    + fig("= h15.5,27.5 n20.5,29.5 p35,29.5 e12,24.5 w6,21.5 k41,33 f42.5,43.5") + line("M8 12Q18 6 24 16", 1.6, 0.6),
  "medicine-ball-chest-pass": posed(SIDE, "e29,20 w35,18") + ball(41, 18, 4) + motion(3, 16),

  /* core */
  plank: floor() + fig("h8,34.2 n13.3,35.8 p27.2,39 e13.5,43.8 w5.5,44.6 k35.9,41.4 f44.6,43.8"),
  "high-plank": floor(3, 45, 46) + fig(HIGH) + hold(41, 9),
  "rkc-plank": floor() + fig("h8,34.2 n13.3,35.8 p27.2,39 e14.3,43.7 w6.4,42.6 k35.9,41.4 f44.6,43.8") + right(10, 20, 6) + left(38, 20, 6),
  "bear-plank": floor() + fig("h38,25 n33,29 p20,30 e33,36.5 w33,45 k21,40 f12,45") + hold(9, 10),
  "hollow-body-hold": floor() + fig("h11,35 n15.5,38 p25,42 e9,34 w3,32 k34,39.5 f43,36") + hold(41, 9),
  "dead-bug": floor() + fig("h9.5,40 n14.5,42 p26,42 e15,34 w15,26 E9,41 W3,39 k27,32 f35,32 K35,40 F44,39"),
  "ab-wheel-rollout": floor() + `<circle cx="40.5" cy="41.5" r="3.6" fill="none" stroke="currentColor" stroke-width="2.2"/>`
    + fig("h35,28.5 n31,32 p18,36 e35.5,36 w39.5,40.5 k12,44 f4,44.5"),
  "side-plank": floor() + fig("h7.9,34.2 n13,36 p26.8,39.8 e13,44 w18.6,44.6 k35.6,41.9 f44.4,44 E13.6,28.2 W14,20.2"),
  "side-plank-hip-dip": floor() + fig("h8.2,35.4 n13.1,37.4 p26.4,42.6 e13,44 w18.6,44.6 k35.2,43.7 f44,44 E13.7,29.6 W14.1,21.6")
    + line("M30 22v9m-2.4-2.4l2.4 2.4 2.4-2.4m-4.8-4.2l2.4-2.4 2.4 2.4", 1.6),
  "suitcase-carry": posed(FRONT, "h23,7 n23,12.5 e18,19 w12,22 E28,20 W29.5,27") + kb(29.5, 30) + right(36, 44, 8),
  "bird-dog": floor() + fig("h38,24 n33,29 p20,30 e39,30 w45,30 E33,37 W33,44.5 k11,29.5 f3,28 K20,43 F11,44.5"),
  "plank-shoulder-tap": floor(3, 45, 46) + fig("h9.2,27 n14,29.3 p26.7,35.7 e20.6,33.8 w12.6,34 k34.4,40 f42.5,43.6 E14.4,37.2 W14,45"),
  "pallof-press": pulley(44, 21) + cable(24, 21, 42, 21) + posed(FRONT, "e19,21 w24,21 E29,21 W24,21"),
  "bicycle-crunch": floor() + fig("h12,31 n16,34.5 p25,42 e22,30 w12,27 k25,30 f32,33 K35,40 F44,38"),
  "russian-twist": floor() + ball(27, 34, 3.6) + fig("h12,23 n14,28 p20,41 e19,35 w24,34 k29,33 f37,37") + turn(38, 14, 4),
  "cable-woodchop": pulley(4, 4) + cable(6, 5.5, 34, 30)
    + posed(FRONT, "k20,36 f18,44 K29,36 F31,44 e29,22 w34,30 E28,23 W33,31"),
  "medicine-ball-rotational-throw": ball(40, 21, 4) + motion(30, 19)
    + posed(FRONT, "k20,36 f18,44 K29,36 F31,44 e28,20 w30,25 E27,21 W29,26") + turn(10, 8, 3.4),
  crunches: floor() + fig("h11,30.5 n15.5,33 p24.5,41.5 e17,26 w11.5,26.5 k32,31.5 f38.5,42"),
  "reverse-crunch": floor() + fig("h8,41 n13,42.5 p25,40 e17,45 w22,45 k21,29 f30,25") + up(37, 40, 8),
  "sit-up": floor() + fig("h18,22 n20,27.5 p24,42 e25,31 w20,33 k32,32 f38.5,43"),
  "v-up": floor() + fig("h11,25.5 n14.5,30 p24,42 e22,26 w31,23 k31,34 f38,26"),
  "lying-leg-raise": floor() + fig(`${SUPINE} k28,31.5 f30,21`) + up(38, 30, 8),
  "flutter-kicks": floor() + fig(`${SUPINE} k34,39 f43,35 K34,42 F43,41`) + line("M44 30v3M40 31v3", 1.6, 0.6),
  "hanging-knee-raise": line("M12 4H36") + fig("h27,12.5 n24,17 p24,30 e24,11 w24,4 k33,31 f32,41"),
  "hanging-leg-raise": line("M12 4H36") + fig("h27,12.5 n24,17 p24,30 e24,11 w24,4 k34,29.5 f43.5,29"),
  "cable-crunch": pulley(38, 4) + cable(38, 6, 38.6, 30) + floor()
    + fig("h35,32.4 n30.4,29.8 p18.4,34 e34,36.9 w38.6,30.4 k19.5,42.9 f10.6,44.4 c26.4,24.9"),

  /* full body */
  burpee: floor() + fig("h28.9,27.2 n25.4,31.4 p12,35.8 e23.5,39.2 w29,45 k21,35.4 f21,44.4") + up(41, 20, 10),
  "squat-to-press": posed(FSQUAT, "e17,10 w16,3.5 E31,10 W32,3.5") + db(16, 4) + db(32, 4),
  "wall-ball": line("M45 2V46", 2.2, 0.55) + ball(36, 5, 4)
    + fig("h27,13 n25,18 p15,29 e30,14 w34,9 k27,31 f24.5,44.5 K25.5,31.5 F23,44.5"),
  "medicine-ball-slam": floor() + ball(38, 40.5, 4.2) + down(40, 22, 8)
    + fig("h30,13 n27,17 p20,29 e32,24 w35,30 k23,36.5 f22,44.5 K19,36.5 F17,44.5"),
  "kettlebell-swing": fig("h21,8 n21,13 p20.5,27.5 e28.5,15.5 w35,16.5 k22.5,35.5 f21,44.5 K19,35.5 F17,44.5") + kb(37.5, 18.5),
  "kettlebell-clean": posed(SIDE, "e25,20 w29,15") + kb(31.5, 14) + up(9, 22, 9),
  "kettlebell-snatch": fig("h24.5,11 n24,16.5 p23.5,30 e26,9 w27.5,2.5 k24.5,37.5 f24,45 K23,37.5 F22.5,45") + kb(30.5, 4) + up(9, 24, 9),
  "turkish-get-up": floor() + kb(16, 8) + fig("h20.5,23 n15,28 p18,41 e15.5,20 w16,12 E9,34 W6,42.5 k27,32 f33,44 K29,42.5 F38,43.5"),
  "power-clean": posed(SIDE, "h23,7 e30,15 w27.5,13.5 k25,36 f24,44 K23,36 F22.5,44") + plate(31, 14.5, 4.2) + up(9, 22, 9),
  "farmer-walk": posed(FRONT, "e19,20 w17.5,27 E29,20 W30.5,27") + db(17.5, 31, true) + db(30.5, 31, true) + right(36, 44, 8),
  "overhead-carry": fig("h24.5,11 n24,16.5 p23,31 e25,9.5 w26,3.5 E20,23 W17,28 k27,38.5 f29,45 K21,38.5 F17,45") + db(26, 3.5),
  "sled-push": floor() + line("M37 20V44H46") + fig("h33,17 n29,20 p17,29 e33,24 w37.5,25 k23,37 f27,44 K12,37 F5,44"),
  "sled-drag": floor() + line("M2 44H12L14 40") + line("M14 40L22 29", 1.5)
    + fig("h31,9 n29,14 p23,27 e25,21 w22,28 k28,35 f30,44 K21,35 F17,43"),
  "battle-rope-waves": line("M35 25q2.2-4 4.4 0t4.4 0", 1.8) + line("M35 31q2.2-4 4.4 0t4.4 0", 1.8, 0.6)
    + fig("h26,12.5 n24,17.5 p17,29 e29,23 w35,25 E28,26 W35,31 k27,32 f25,44.5 K24,33 F21,44.5"),
  sprint: line("M3 14h6M2 19h6", 1.6, 0.6)
    + fig("h30,8 n27.5,13 p22,26 e32,18.5 w35,14 E20,19 W15,23 k30,31 f27,41 K17,33 F10,32"),
  "high-knees": fig("h24.5,7 n24,12.5 p23.5,27 e28,19 w32,14 E20,19 W17,24 k33,27.5 f31.5,37 K24,36 F24,44.5") + floor(10, 38, 46),
  "lateral-shuffle": fig("= h24,10.5 n24,16 p24,28 e17,22 w15,28 E31,22 W33,28 k15,34 f13,44 K33,34 F35,44") + sideways(24, 44, 10),
  "bear-crawl": floor() + fig("h38,25 n33,29 p20,30 e37,37 w40,45 E32,37 W30.5,45 k23,40 f13,44.5 K19,40 F11,44.5") + right(40, 14, 6),
  inchworm: floor() + fig("h34,33 n30,29.5 p21,18 e32,37 w34,45 k17,31 f13,44.5") + right(38, 20, 7),
  "mountain-climbers": floor(3, 45, 46) + fig("h9.2,27 n14,29.3 p26.7,35.7 e14.4,37.2 w14,45 k17.7,36 f24,42.4 K34.4,40 F42.5,43.6"),
  "jump-rope": line("M14.5 26C9 52 39 52 33.5 26", 1.8, 0.9)
    + fig("= h24,7 n24,12.5 p24,26.5 e18.5,20 w14.5,26 E29.5,20 W33.5,26 k22.5,34.5 f22,41.5 K25.5,34.5 F26,41.5"),
  "jumping-jacks": fig("= h24,9 n24,14.5 p24,28 e17.5,10 w13,4.5 E30.5,10 W35,4.5 k19.5,35 f16,42 K28.5,35 F32,42") + line("M10 46h4M34 46h4", 1.8, 0.5),
  "jump-squat": floor(8, 40, 46) + fig("= h24,7 n24,12.5 p24,26 e18,19 w14.5,24.5 E30,19 W33.5,24.5 k20,33 f21,40 K28,33 F27,40") + up(41, 30, 10),
  "jumping-lunge": floor() + fig("h24,5 n24,10.5 p23.5,25 e28,17 w31,13 E20,18 W17,23 k33,31 f33.5,41 K18,37 F9,39") + line("M30 44v2M12 44v2", 1.6, 0.6),
  "box-jump": box(30, 30, 14, 15) + floor(2, 30, 46)
    + fig("h19,6.5 n19,12 p16,24 e23,15 w27.5,18 k25,22 f22,31 K24,24 F21,32") + line("M6 40Q10 22 16 30", 1.6, 0.5),
  "broad-jump": floor() + fig("h34,12 n30.5,16 p20,24 e36,18 w42,16 E34,20 W40,19 k13,28.5 f6,33 K16,30 F8,36") + line("M6 44Q24 34 42 44", 1.6, 0.5),
  "tuck-jump": floor(8, 40, 46) + fig("h24,6.5 n24,12 p24,25 e29.5,17 w34,20 k33,21 f28,30 K32,23 F27,32") + up(9, 34, 10),
  "skater-jump": fig("h21,8 n22,13.5 p23,27 e17,19 w11,24 E29,18 W34,22 k20,36 f18,44 K29,36 F13,41") + sideways(36, 44, 10),
  "depth-jump": box(3, 26, 13, 19) + floor(16, 46, 46) + fig(`${SQUAT} h33,13 n31,18 p21,29 e26,23 w21,27 k33,31 f30.5,44.5 K31.5,31.5 F29,44.5`) + up(42, 30, 10),

  /* lower body */
  squat: posed(FSQUAT, "e18,22 w22,19.5 E30,22 W26,19.5"),
  "barbell-back-squat": bar(4, 44, 15.5) + posed(FSQUAT),
  "barbell-front-squat": fig(`${SQUAT} h22.5,10.5 n23,16 p15,28.5 e31,19.5 w28,15.5`) + plate(31, 15.5, 3.8),
  "goblet-squat": fig(`${SQUAT} e28,23 w31,19.5`) + kb(32, 20),
  "box-squat": box(4, 30, 13, 15) + fig(`${SQUAT} e29,22 w36,21`),
  "leg-press": line("M5 43L14 20M38 18L44 36")
    + fig("h12,15.5 n12.5,21 p15.5,33.5 e17,27 w20,33 k27,24 f39.5,27 K27.5,27 F40.5,30"),
  "hack-squat": pad("M9 9L16 33") + line("M24 45L42 41", 2.4) + fig("h13,8 n15,13.5 p20,30 e19,19 w14,13 k32,30 f30,42 K31,31 F29,43"),
  "pistol-squat": floor() + fig("h24,13 n23,18.5 p15,30 e30,21 w38,21 k25,32 f22,44.5 K28,30 F41,29"),
  "cossack-squat": floor() + fig("= h22,11.5 n22,17 p20,31 e17,23 w21,25 E27,23 W23,25 k12,32 f14,44.5 K32,38 F42,44.5"),
  "wall-sit": line("M8 2V46", 2.2, 0.55) + floor() + fig("h12,13 n12,18.5 p12,30.5 e16,24 w21,28 k25,30.5 f25,44.5") + hold(39, 10),
  "isometric-squat-hold": floor() + fig(SQUAT) + hold(41, 8),
  "bulgarian-split-squat": bench(2, 14, 32) + db(22, 31, true)
    + fig("h23,8 n23,13.5 p22,27 e22,20 w22,27 k31,31 f31,44.5 K17,38 F7,32"),
  "split-squat": floor() + fig("h23,8 n23,13.5 p22,27.5 e21,20 w19,26 k31,32 f31,44.5 K15,41 F6,44.5"),
  lunges: floor() + fig(`${LUNGE} e19,20 w23,26`),
  "reverse-lunge": floor() + fig(`${LUNGE} e19,20 w23,26`) + left(14, 6, 8),
  "walking-lunge": floor() + fig(`${LUNGE} e19,20 w23,26`) + right(33, 6, 8),
  "lateral-lunge": floor() + fig("= h20,10 n20,15.5 p20,29 e15,22 w19,24 E25,22 W21,24 k12,35 f10,44.5 K30,36 F38,44.5") + sideways(36, 8, 10),
  "curtsy-lunge": floor() + fig("= h24,8 n24,13.5 p24,28 e19,20 w21,26 E29,20 W27,26 k29,35 f29,44.5 K21,37 F13,43"),
  "step-ups": box(26, 34, 18, 11) + floor(2, 26, 46) + fig("h23,6 n23,11.5 p22,25 e22,18 w22,25 k30,27 f31,34 K20,35 F18,44.5"),
  "barbell-deadlift": floor() + plate(30, 39.5, 6.2) + fig(deadliftBody),
  "sumo-deadlift": floor() + bar(6, 42, 35)
    + fig("= h24,11.5 n24,17 p24,28 e21,24 w21,34 E27,24 W27,34 k12,33 f11,44.5 K36,33 F37,44.5"),
  "trap-bar-deadlift": line("M5 31L10 26H38L43 31L38 36H10Z", 2.2)
    + fig("= h24,10 n24,15.5 p24,28 e17,22 w15,31 E31,22 W33,31 k20,36 f19,44.5 K28,36 F29,44.5"),
  "romanian-deadlift": floor() + plate(28.6, 38, 5.2) + fig("h33.9,19 n29.4,22 p17.4,29.5 e28.6,29.8 w28.6,37.7 k24.2,35.4 f24,44.4"),
  "rdl-dumbbells": floor() + db(28.6, 39) + fig("h33.9,19 n29.4,22 p17.4,29.5 e28.6,29.8 w28.6,37.7 k24.2,35.4 f24,44.4"),
  "kettlebell-deadlift": floor() + kb(30, 38) + fig("h35.5,16.5 n31.5,20 p18,26 e31,27.5 w30.5,33 k27.5,35.5 f25,45 K24.5,36 F23,45"),
  "single-leg-rdl": floor() + db(32, 37) + fig("h37,21 n32,24 p19,24 e32,30 w32,35 k21,34 f21,44.5 K10,23.5 F2,22.5"),
  "good-morning": floor() + plate(28.9, 23.5, 4.4) + fig("h35.2,22.4 n29.9,24.1 p16.8,29.6 e24.4,28 w29.4,23.9 k23.7,35.4 f24,44.4"),
  "hip-thrust": line("M3 31H13V45") + bar(20, 32, 26.5)
    + fig("h7,26 n11.5,29.5 p26,29.5 e17.5,28 w24,26.5 k34.5,31 f37,44.5"),
  "glute-bridge": floor() + fig("h7.5,40.5 n12,42 p26,32 e17.5,44 w22,44 k34.5,31 f37.5,44"),
  "single-leg-glute-bridge": floor() + fig("h7.5,40.5 n12,42 p26,32 e17.5,44 w22,44 k34.5,31 f37.5,44 K35,26 F44,21"),
  "glute-bridge-hold": floor() + fig("h7.5,40.5 n12,42 p26,32 e17.5,44 w22,44 k34.5,31 f37.5,44") + hold(41, 10),
  "back-extension": pad("M18 31L27 36") + line("M23 34L27 45M40 41V45", 2.2, 0.55)
    + fig("h9,18 n13.5,21.5 p24,31 e18,27 w14,25 k32,36 f41,41"),
  "cable-pull-through": pulley(4, 43) + cable(6, 42.5, 22, 37)
    + fig("h36,18 n31,21 p19,25 e27,29 w22,37 k21,35 f20,45 K24,35 F25,45"),
  "nordic-hamstring-curl": pad("M3 40V45") + floor() + fig("h36,18 n32,22 p22,33 e35,30 w40,34 k14,44 f4,44.5"),
  "leg-curl": line("M7 33H40M11 33V45M36 33V45", 2.2, 0.55) + pad("M33 21V26")
    + fig("h9,25 n13,28 p28,30 e10,33 w13,33 k38,31 f35,21"),
  "stability-ball-hamstring-curl": floor() + `<circle cx="38" cy="40" r="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/>`
    + fig("h7,40.5 n11.5,42 p24,34 e17,44.5 w22,44.5 k32,29.5 f36,34.5"),
  "leg-extension": line("M13 12L15 30M14 30H31M20 30V45", 2.2, 0.55) + pad("M40 21V27")
    + fig("h16,8 n17,13.5 p18,28 e19,21 w22,28 k29,28 f40,24"),
  kickback: floor() + fig(`${QUAD} k11,26 f3,21`),
  "donkey-kick": floor() + fig(`${QUAD} k8,30 f8,19`),
  "hip-abduction-machine": pad("M8 27V37") + pad("M40 27V37") + left(13, 21, 6) + right(35, 21, 6)
    + fig("= h24,8 n24,13.5 p24,27 e18,20 w17,27 E30,20 W31,27 k12,31 f13,43 K36,31 F35,43"),
  "hip-adduction-machine": pad("M17 26V36") + pad("M31 26V36") + right(6, 21, 6) + left(42, 21, 6)
    + fig("= h24,8 n24,13.5 p24,27 e18,20 w17,27 E30,20 W31,27 k12,31 f13,43 K36,31 F35,43"),
  "cable-hip-abduction": pulley(4, 43) + cable(6, 42, 38, 38) + line("M5 4V30", 2.2, 0.55)
    + fig("= h22,7 n22,12.5 p22,27 e15,17 w6,20 E28,20 W29,27 k21,35.5 f20,44 K31,33 F38,38"),
  "banded-lateral-walk": band("M15 39H33") + sideways(24, 4, 12)
    + fig("= h24,10 n24,15.5 p24,28 e19,21 w21,27 E29,21 W27,27 k16,35 f15,44.5 K32,35 F33,44.5"),
  "calf-raise": line("M17 45H34V40.5H17Z")
    + fig("= h25,6.5 n25,12 p25,26.5 e20.5,19 w20,26 E29.5,19 W30,26 k25.5,33.5 f26,37.5") + line("M26 37.5L30 40.5", 3.4),
  "single-leg-calf-raise": line("M17 45H34V40.5H17Z")
    + fig("h25,6.5 n25,12 p25,26.5 e20.5,19 w20,26 E29.5,19 W30,26 k25.5,33.5 f26,37.5 K23,35 F17,31") + line("M26 37.5L30 40.5", 3.4),
  "seated-calf-raise": pad("M23 25H34") + line("M9 30H22M13 30V45", 2.2, 0.55) + up(38, 44, 6)
    + fig("h14,9 n15,14.5 p16,29 e20,21 w25,25 k29,28.5 f30,40") + line("M30 40L33 42.5", 3.4),
  "copenhagen-plank": bench(33, 46, 36) + floor(3, 45, 46)
    + fig("h7.9,34.2 n13,36 p26.9,35 e13,44 w18.6,44.6 k35.4,34.9 f43.8,34 E13.6,28.2 W14,20.2 K34,39.6 F42,43"),

  /* mobility */
  "neck-tilts": fig("= h20.5,8 n24,12.5 p24,27 e19,20 w18,27 E29,20 W30,27 k22,35.5 f21,44 K26,35.5 F27,44")
    + line("M13 8a9 9 0 0 1 4-6m-3.2.3l3.2-.3-.6 3.2", 1.6),
  "shoulder-circles": posed(FRONT) + turn(15, 9, 3) + turn(33, 9, 3),
  "arm-circles": posed(FRONT, "e15,13 w6,13 E33,13 W42,13") + turn(6, 7, 3.2) + turn(42, 7, 3.2),
  "band-shoulder-dislocate": band("M7 7Q24 0 41 7")
    + fig("= h24,13 n24,18.5 p24,31 e15,13 w7,7 E33,13 W41,7 k22,38 f21,45 K26,38 F27,45"),
  "cat-cow": floor() + fig(`${QUAD} h37,34 c26,17 e33,37 w33,44.5`) + line("M18 12Q26 6 34 12", 1.6, 0.6),
  "thread-the-needle": floor() + fig("h29,37 n29,31 p17,27 e22,40 w12,42 E31,37 W32,44.5 k17,43 f8,44.5"),
  "thoracic-rotation": floor() + fig(`${QUAD} h38,26 e33,21 w34,12 E33,37 W33,44.5`) + turn(42, 12, 3.4),
  "worlds-greatest-stretch": floor()
    + fig("h34,21 n30,24 p22,33 e29,34 w28,44.5 E30,15 W31,6 k30,32 f32,44.5 K14,40 F4,44.5"),
  "hip-90-90-switch": floor() + fig("h22,21.5 n22,27 p22,40 e18,33 w14,40 k32,43 f40,38 K12,43 F6,36") + turn(37, 14, 4),
  "chest-stretch": line("M7 2V46", 2.2, 0.55) + posed(SIDE, "h26,7 n25,12.5 p24.5,27 e16,13 w9,12"),
  "hip-flexor-stretch": floor() + fig("h24,10.5 n23.5,16 p22,30 e25,22 w29,27 k31,33 f32,44.5 K16,44 F6,44.5"),
  "hamstring-stretch": floor() + fig("= h31,26.5 n27,29 p14,41 e33,33.5 w40,39 k27,42 f42,43.5"),
  "quad-stretch": fig("h24.5,7 n24,12.5 p23.5,27 e29,18 w34,18 E19,22 W17,27 k24.5,35.5 f24,44.5 K24,36 F17,28") + floor(14, 34, 46),
  "calf-stretch": line("M42 2V46", 2.2, 0.55) + floor(2, 42, 46)
    + fig("h34,10 n30,14.5 p22,27 e36,17 w41,17 k30,34 f31,44.5 K16,36 F10,44.5"),
  "pigeon-stretch": floor() + fig("h22,18.5 n22,24 p22,38 e25,31 w27,38 k32,43 f22,44 K10,43 F2,44.5"),
  "butterfly-stretch": floor() + fig("= h24,18.5 n24,24 p24,38 e19,33 w22,42 E29,33 W26,42 k11,40 f21,44 K37,40 F27,44"),
  "childs-pose": floor() + fig("h33,40.5 n28,38 p14,38 e37,43 w44,43.5 k24,44 f9,44.5"),
  "downward-dog": floor() + fig("h17,35 n15,30 p26,15 e11,37 w8,44.5 k32,30 f37,44.5"),
  "cobra-stretch": floor() + fig("h11,25.5 n14,30 p26,42 e15,37 w16,44.5 k35,43 f44,44"),

  /* shoulders */
  "overhead-press": bar(5, 43, 5.5) + posed(LOW),
  "dumbbell-shoulder-press": db(14, 7) + db(34, 7) + posed(LOW, "e14,17 w14,9 E34,17 W34,9"),
  "arnold-press": db(17, 9.5, true) + db(31, 9.5, true) + posed(LOW, "e14,22 w17,13 E34,22 W31,13") + turn(42, 7, 3.4),
  "machine-shoulder-press": line("M8 2V46M40 2V46", 1.6, 0.45) + line("M15 3V9M33 3V9")
    + fig("= h24,11.5 n24,17 p24,30 e15,16 w15,8 E33,16 W33,8 k19,34 f19,44 K29,34 F29,44"),
  "kettlebell-press": kb(16, 4.5) + posed(LOW, "e17,12 w16,5 E30,21 W27,16"),
  "landmine-press": line("M5 45L36 9") + plate(38, 7, 3.8)
    + fig("h27,9 n25,14 p22,28 e30,15 w35,10 k25,36 f27,44.5 K19,36 F15,44.5"),
  "push-press": bar(5, 43, 5.5) + posed(LOW, "k20,38 f21,45 K28,38 F27,45") + line("M4 38v6M44 38v6", 1.6, 0.5),
  "pike-push-up": floor() + fig("h17,38 n15,31 p27,16 e9,36 w13,44.5 k33,30 f38,44.5") + down(6, 22, 8),
  "wall-handstand-push-up": line("M5 2V46", 2.2, 0.55) + floor()
    + fig("h18,38.5 n16,32 p14,18 e10,37 w14,44.5 k10,10 f7,3") + down(28, 24, 8),
  "lateral-raises": db(8.5, 18, true) + db(39.5, 18, true) + posed(FRONT, "e16,17 w9,18 E32,17 W39,18"),
  "cable-lateral-raise": pulley(40, 43) + cable(9, 18, 38.5, 41.5) + posed(FRONT, "e16,17 w9,18 E29,20 W30,27"),
  "front-raise": db(38, 13, true) + posed(SIDE, "e31,13 w38,13"),
  "reverse-fly": floor() + db(29, 7) + fig(`${HINGE} e31,14 w29,7 E34,15 W33,8`),
  "reverse-pec-deck": pad("M4 11V19") + pad("M44 11V19") + posed(FSEAT, "e14,15 w5,15 E34,15 W43,15"),
  "upright-row": bar(9, 39, 21) + posed(FRONT, "e14,13 w20,21 E34,13 W28,21"),
  "band-external-rotation": band("M10 21L44 23") + posed(FRONT, "e18,22 w10,21 E29,20 W30,27") + turn(8, 9, 3.4),

  /* skills */
  "l-sit-hold": line("M15 40H31M17 40V45M29 40V45") + fig("h22,16.5 n22,22 p22,36 e24,29 w24,40 k32,36 f42,36") + hold(41, 10),
  "wall-handstand-hold": line("M29 2V46", 2.2, 0.55) + floor(2, 29, 46)
    + fig("= h22,37.5 n22,31.5 p23,17 e18,38 w18,44.5 E26,38 W26,44.5 k25,9.5 f27,3") + hold(39, 30),
  "handstand-hold": floor()
    + fig("= h24,37 n24,31 p24,17 e18,37.5 w16,44.5 E30,37.5 W32,44.5 k22,9 f21,2.5 K26,9 F27,2.5") + hold(41, 26),
  "tuck-front-lever-hold": line("M6 4H42") + fig("h12,21 n17,19 p30,19 e18,11.5 w19,4 k27,12 f34,14") + hold(41, 34),
  "tuck-planche-hold": floor() + fig("h34,27 n29,29 p17,28 e28,36.5 w27,44.5 k23,34 f14,36") + hold(41, 10),
  "ring-support-hold": ring(13, 30) + ring(35, 30)
    + fig("= h24,8.5 n24,14 p24,28 e15,21 w13,30 E33,21 W35,30 k22,36 f22,44 K26,36 F26,44") + hold(41, 41),
  "muscle-up": line("M4 22H44") + fig("= h24,4.5 n24,10 p24,24 e18,16 w17,22 E30,16 W31,22 k22,32 f23,40 K26,32 F25,40") + up(41, 14, 9),
};
