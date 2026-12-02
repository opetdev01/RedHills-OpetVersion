/**
 * Walking between the 360° panoramas (the user, 2026-12-01: spots inside each
 * panorama that take the visitor to the others, the move between them like a walk),
 * and the small map inside each with its radar (2026-12-02).
 *
 * Where each panorama stands is measured from the render team's key
 * (`src/ui/panorama-key.json`, scripts/measure-panorama-key.mjs). What the key cannot
 * say is which way each picture faces: the cameras were not all turned alike. So
 * here, for each panorama, is the turn — in the viewer's degrees, 0 the picture's
 * middle, growing to the right — at which it looks towards the key's top.
 *
 * **Read by eye, to be replaced.** Each was found by laying two things seen in the
 * picture over where the top view has them (PanoramasUpdate02-12): 01 the rocks and the
 * hotel, 02 the rocks and the main pool, 03 the long pool and the rocks, 04 the long
 * pool, its building and the small lagoon, 05 the lane and the two rows of buildings,
 * 06 the main pool and the hotel, 07 the lagoon and the row behind it; each is good to
 * about fifteen degrees. Ask the render team for each 360° camera's heading; when it
 * comes, it replaces these.
 */
export const panoramaFacing = {
  '01panorama': -150,
  '02panorama': 180,
  '03panorama': -100,
  '04panorama': 140,
  '05panorama': -80,
  '06panorama': -50,
  '07panorama': -125,
} as const
