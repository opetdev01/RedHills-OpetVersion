/**
 * The flats' interior 360° panoramas (renders 20261203): each room's panorama, its
 * name, and which way its picture faces. The panoramas are in assets/panoramas/; where
 * each room's was taken is drawn on its floor's plan (assets/interiors/<code>-rooms.svg)
 * and measured by scripts/measure-interiors.mjs. A flat's card opens its first room;
 * inside, a small map of the flat moves between the rooms (src/ui/interior-map.ts).
 *
 * `northYaw` is the turn, in the viewer's degrees (0 the picture's middle, growing to
 * the right), at which the picture looks towards the plan's top. **Read by eye, to be
 * replaced**: from things in each picture laid over the plan (the counter, the bed,
 * the window, the shower), good to about thirty degrees in rooms this small. Ask the
 * render team for each camera's place and heading; when they come, they replace these.
 *
 * `ways` (the user, 2026-12-03: "the door sign on the door, the
 * arrow on the floor"): from each room, the way on to each room next to it, as it
 * stands in this room's own picture, in the viewer's degrees: `yaw` round, `floor` how
 * far down the arrow lies on the floor (the doorway's foot), and, where a door closes
 * it, `door` how far up or down its sign sits on the door (about the handle). A way with
 * no `door` is an opening. **Read by eye off each picture, to be replaced** by the
 * render team's own. The doors and windows put the `northYaw`s right too.
 */
export const interiors = {
  'B01-01-103E': {
    floor: 'Typical-B01',
    rooms: [
      {
        panorama: 'i103ekitchen',
        wordKey: 'plans.room.kitchen',
        northYaw: 90,
        ways: [
          { to: 'i103ecorridor', yaw: 92, floor: -22 },
          { to: 'i103ebathroom', yaw: 73, floor: -21, door: -2 },
        ],
      },
      {
        panorama: 'i103ecorridor',
        wordKey: 'plans.room.corridor',
        northYaw: 0,
        ways: [
          { to: 'i103ebathroom', yaw: -87, floor: -56, door: -2 },
          { to: 'i103ebedroom', yaw: -8, floor: -21 },
          { to: 'i103ekitchen', yaw: -172, floor: -28 },
        ],
      },
      {
        panorama: 'i103ebedroom',
        wordKey: 'plans.room.bedroom',
        northYaw: 80,
        ways: [
          { to: 'i103ecorridor', yaw: -128, floor: -22 },
        ],
      },
      {
        panorama: 'i103ebathroom',
        wordKey: 'plans.room.bathroom',
        northYaw: 90,
        ways: [
          { to: 'i103ecorridor', yaw: 180, floor: -47, door: -4 },
        ],
      },
    ],
  },
  'B04-04-403F': {
    floor: 'Typical-B04',
    rooms: [
      {
        panorama: 'i403fentrance',
        wordKey: 'plans.room.entrance',
        northYaw: 0,
        ways: [
          { to: 'i403fkitchen', yaw: -18, floor: -30 },
          { to: 'i403fhall', yaw: 12, floor: -16 },
        ],
      },
      {
        panorama: 'i403fkitchen',
        wordKey: 'plans.room.kitchen',
        northYaw: -150,
        ways: [
          { to: 'i403fentrance', yaw: -47, floor: -32 },
          { to: 'i403fhall', yaw: -110, floor: -22 },
          { to: 'i403fliving', yaw: -138, floor: -40 },
        ],
      },
      {
        panorama: 'i403fliving',
        wordKey: 'plans.room.living',
        northYaw: 0,
        ways: [
          { to: 'i403fhall', yaw: 114, floor: -20 },
          { to: 'i403fkitchen', yaw: 142, floor: -38 },
        ],
      },
      {
        panorama: 'i403fhall',
        wordKey: 'plans.room.hall',
        northYaw: 10,
        ways: [
          { to: 'i403fbedroom', yaw: 14, floor: -52, door: -8 },
          { to: 'i403fbathroom', yaw: 87, floor: -54, door: -10 },
          { to: 'i403fliving', yaw: -50, floor: -30 },
          { to: 'i403fkitchen', yaw: -130, floor: -35 },
        ],
      },
      {
        panorama: 'i403fbedroom',
        wordKey: 'plans.room.bedroom',
        northYaw: -80,
        ways: [{ to: 'i403fhall', yaw: 96, floor: -26, door: 0 }],
      },
      {
        panorama: 'i403fbathroom',
        wordKey: 'plans.room.bathroom',
        northYaw: -90,
        ways: [{ to: 'i403fhall', yaw: 180, floor: -46, door: -2 }],
      },
    ],
  },
  'B08-08-803O': {
    floor: 'Third-B08',
    rooms: [
      {
        panorama: 'i803oliving',
        wordKey: 'plans.room.living',
        northYaw: 100,
        ways: [
          { to: 'i803odining', yaw: 72, floor: -24 },
          { to: 'i803ocorridor', yaw: 104, floor: -20 },
        ],
      },
      {
        panorama: 'i803okitchen',
        wordKey: 'plans.room.kitchen',
        northYaw: -90,
        ways: [
          { to: 'i803odining', yaw: 70, floor: -34 },
          { to: 'i803oliving', yaw: 88, floor: -14 },
        ],
      },
      {
        panorama: 'i803odining',
        wordKey: 'plans.room.dining',
        northYaw: 90,
        ways: [
          { to: 'i803okitchen', yaw: 100, floor: -25 },
          { to: 'i803oliving', yaw: -95, floor: -28 },
          { to: 'i803ocorridor', yaw: -140, floor: -22 },
        ],
      },
      {
        panorama: 'i803ocorridor',
        wordKey: 'plans.room.corridor',
        northYaw: -110,
        ways: [
          { to: 'i803obedroom', yaw: -74, floor: -62, door: -18 },
          { to: 'i803obathroom', yaw: -14, floor: -58, door: -20 },
          { to: 'i803omaster', yaw: 80, floor: -46, door: -12 },
          { to: 'i803odining', yaw: -165, floor: -35 },
          { to: 'i803oliving', yaw: 150, floor: -40 },
        ],
      },
      {
        panorama: 'i803obedroom',
        wordKey: 'plans.room.bedroom',
        northYaw: -15,
        ways: [
          { to: 'i803ocorridor', yaw: -112, floor: -38, door: -10 },
        ],
      },
      {
        panorama: 'i803omaster',
        wordKey: 'plans.room.master',
        northYaw: 110,
        ways: [
          { to: 'i803ocorridor', yaw: 38, floor: -29, door: -7 },
        ],
      },
      {
        panorama: 'i803obathroom',
        wordKey: 'plans.room.bathroom',
        northYaw: 0,
        ways: [
          { to: 'i803ocorridor', yaw: -70, floor: -47, door: -15 },
        ],
      },
    ],
  },
} as const

/**
 * The studios the toured studio is not lent to (the user, 2026-12-14: "any studio of this
 * shape, take the 360 tour off it", on B04-G0-4B): one straight room with the kitchen along
 * its wall and the bathroom at its end. The toured studio (B01-01-103E) is the other shape,
 * its bathroom in the middle and its kitchen in the passage beside the stairs, so its tour
 * showed these as they are not. Told apart by their drawings, every studio laid side by side;
 * buildings 9 and 10 have none of this shape.
 */
export const straightStudios: ReadonlySet<string> = new Set([
  'B01-G0-1B', 'B01-G0-1G', 'B01-01-101B', 'B01-01-101G', 'B01-01-102B', 'B01-01-102G', 'B01-01-103B', 'B01-01-103G',
  'B02-G0-2G', 'B02-02-201B', 'B02-02-201G', 'B02-02-202B', 'B02-02-202G', 'B02-02-203B', 'B02-02-203G',
  'B03-03-301B', 'B03-03-302B', 'B03-03-303B',
  'B04-G0-4B', 'B04-04-402B', 'B04-04-403B',
  'B05-G0-5B', 'B05-G0-5G', 'B05-05-501B', 'B05-05-501G', 'B05-05-502B', 'B05-05-502G', 'B05-05-502J', 'B05-05-502N',
  'B05-05-503B', 'B05-05-503G', 'B05-05-503J', 'B05-05-503O', 'B05-05-504B', 'B05-05-504G', 'B05-05-504J', 'B05-05-504O',
  'B07-G0-7B', 'B07-G0-7G', 'B07-07-701B', 'B07-07-701G', 'B07-07-702B', 'B07-07-702G', 'B07-07-703B', 'B07-07-703G',
  'B08-08-801N', 'B08-08-802G/',
])
