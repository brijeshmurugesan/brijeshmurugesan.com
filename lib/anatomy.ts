/**
 * Anatomy of the ORIGINAL hand-drawn stick man: the single source of truth for the rig.
 *
 * Everything here was measured off the original SVG (viewBox 0 0 48 84, every line 2 wide with round caps and joins).
 * Units are SVG units; the sprite is drawn 100 px tall, so one unit is about 1.19 px.
 *
 *   FRONT                              SIDE (facing right)
 *   head      circle (24, 15.5) r 10.5   head      circle (25, 15.5) r 10.5   (1 forward of the body line)
 *   torso     rect x16..32 y26..52 rx1.8 torso     rect x18..30 y26..52 rx1.8 (16 wide from the front, 12 deep)
 *   shoulders (16.5, 29) (31.5, 29)      shoulder  (24, 29)                   (3 below the top of the torso)
 *   arms      curved, hand at y 50       arm       (24,29) > (24,39) > (24,49) two segments of 10
 *             hands 6 out from shoulder
 *   hips      (21, 52) (27, 52)          hip       (24, 52)
 *   legs      straight to (20,79) (28,79) leg       (24,52) > (24,66) > (24,79) thigh 14, shin 13
 *   feet      3.5 ticks pointing OUT     foot      (24,79) > (29,79) 5 long, pointing FORWARD
 *   eyes      (20.6,15) (27.4,15) 1.3x1.8  eye       (30.4, 15)                 (5.4 forward of the head centre)
 *   mouth     smile (21.4,20.6) Q(24,22.6) (26.6,20.6)   smile (29.4,20.6) Q(31.6,22.4) (33.4,20.4)
 *
 * Things the original does that a 3D skeleton would not, and that we keep on purpose because they ARE the character:
 *   - the foot tick points sideways seen from the front or back, and forward seen from the side
 *   - the head sits 1 unit forward of the torso line in profile
 *   - arms are soft arcs, not stiff sticks
 *   - the head sits directly on the shoulders (no neck): its bottom edge is the top edge of the torso
 */

export const A = {
  floor: 79, // y of the foot line while planted
  cx: 24, // x of the body centre

  // --- torso
  hip: 27, // standing hip height above the floor line (52 -> 79)
  torso: 26, // hip to the top of the torso
  halfW: 8, // half width seen from the front
  halfD: 6, // half thickness seen from the side
  corner: 1.8, // corner radius of the torso rectangle
  shoulderDrop: 3, // the shoulder joint is 3 below the top of the torso
  shoulderLat: 7.5, // and 7.5 out from the centre line

  // --- legs
  hipLat: 3, // hip joints 3 either side of the centre line
  thigh: 14,
  shin: 13,
  footSide: 5, // foot tick seen from the side (pointing forward)
  footFront: 3.5, // foot tick seen from the front or back (pointing out)
  standFootLat: 4, // standing, the feet are 4 either side of the centre line (20 and 28)

  // --- arms
  upper: 10.5,
  fore: 10.5,
  handOut: 6, // standing, the hand hangs 6 out from the shoulder (front view)

  // --- head and face (offsets from the head centre)
  head: 10.5,
  headFwd: 1, // the head sits 1 forward of the torso line in profile
  eyeLat: 3.4,
  eyeUp: 0.5, // eyes sit just above the middle of the head
  eyeFwd: 5.4, // how far forward the eyes are in profile
  eyeRx: 1.3,
  eyeRy: 1.8,
  mouthUp: -5.1, // the ends of the smile are 5.1 below the head centre
  mouthFwd: 6.4, // and 6.4 forward in profile
  mouthHalf: 2.6, // half width of the smile from the front
  mouthHalfSide: 2.0, // half width from the side
  stroke: 2,
};

/** The original drawings, character for character, for the model sheet (red in scripts/rig-model-sheet.mjs). */
export const ORIGINAL = {
  front: [
    "M21 52 L20 79 M20 79 H16.5",
    "M27 52 L28 79 M28 79 H31.5",
    "M16.5 29 Q9.5 37 10.5 50",
    "M31.5 29 Q38.5 37 37.5 50",
  ],
  side: ["M24 52 V66 M24 66 V79 H29", "M24 29 V39 M24 39 V49"],
};
