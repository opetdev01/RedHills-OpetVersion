/**
 * Walking between the 360° panoramas (the user, 2026-12-01: spots inside each
 * panorama that take the visitor to the others, the move between them like a walk).
 *
 * Where each panorama stands is measured from the render team's key
 * (`src/ui/panorama-key.json`, scripts/measure-panorama-key.mjs). What the key cannot
 * say is which way each picture faces: the cameras were not all turned alike. So
 * here, for each panorama, is the turn — in the viewer's degrees, 0 the picture's
 * middle, growing to the right — at which it looks towards the key's top.
 *
 * **Read by eye, to be replaced.** Each was found by laying a building, a pool or
 * the next panorama seen in the picture over where the key has it (01 the glass-
 * fronted building on its right, 08 the long pool ahead, and so on), and is good
 * to about fifteen degrees. Ask the render team for each 360° camera's heading;
 * when it comes, it replaces these.
 */
export const panoramaFacing = {
  '01panorama': -15,
  '02panorama': -15,
  '03panorama': -107,
  '04panorama': 0,
  '06panorama': 180,
  '07panorama': -70,
  '08panorama': 90,
} as const
