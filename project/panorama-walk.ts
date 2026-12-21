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
 * **Read by eye, to be replaced.** Each was found by laying two or three things seen in the
 * picture over where the new key has them (21-12Renders/Panoramas, 2026-12-21): 01 the long
 * pool to its west and the rocks to its south-west, 02 the small pool to its north-east, the
 * turning circle to its west and the rocks to its south, 03 the lane out to the main road and
 * the small pool to its west, 04 its small pool to the east and its building to the west, 05
 * the main pool to the south-east and the building to the north-east, 06 the main pool to
 * the north and the hotel to the south-east; each is good to about thirty degrees. Ask the
 * render team for each 360° camera's heading; when it comes, it replaces these.
 */
export const panoramaFacing = {
  '01panorama': 85,
  '02panorama': -20,
  '03panorama': -120,
  '04panorama': 0,
  '05panorama': 85,
  '06panorama': 0,
} as const
