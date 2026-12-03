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
 * B08-08-803O: in its master bedroom's and bathroom's pictures the bed and the shower
 * stand otherwise than on the plan; their turn follows the doors and the windows.
 */
export const interiors = {
  'B01-01-103E': {
    floor: 'Typical-B01',
    rooms: [
      { panorama: 'i103ekitchen', wordKey: 'plans.room.kitchen', northYaw: 90 },
      { panorama: 'i103ecorridor', wordKey: 'plans.room.corridor', northYaw: 0 },
      { panorama: 'i103ebedroom', wordKey: 'plans.room.bedroom', northYaw: 90 },
      { panorama: 'i103ebathroom', wordKey: 'plans.room.bathroom', northYaw: 60 },
    ],
  },
  'B04-04-403F': {
    floor: 'Typical-B04',
    rooms: [
      { panorama: 'i403fentrance', wordKey: 'plans.room.entrance', northYaw: 0 },
      { panorama: 'i403fkitchen', wordKey: 'plans.room.kitchen', northYaw: 180 },
      { panorama: 'i403fliving', wordKey: 'plans.room.living', northYaw: -15 },
      { panorama: 'i403fhall', wordKey: 'plans.room.hall', northYaw: -45 },
      { panorama: 'i403fbedroom', wordKey: 'plans.room.bedroom', northYaw: -95 },
      { panorama: 'i403fbathroom', wordKey: 'plans.room.bathroom', northYaw: 180 },
    ],
  },
  'B08-08-803O': {
    floor: 'Third-B08',
    rooms: [
      { panorama: 'i803oliving', wordKey: 'plans.room.living', northYaw: 90 },
      { panorama: 'i803okitchen', wordKey: 'plans.room.kitchen', northYaw: -90 },
      { panorama: 'i803odining', wordKey: 'plans.room.dining', northYaw: 90 },
      { panorama: 'i803ocorridor', wordKey: 'plans.room.corridor', northYaw: -95 },
      { panorama: 'i803obedroom', wordKey: 'plans.room.bedroom', northYaw: 0 },
      { panorama: 'i803omaster', wordKey: 'plans.room.master', northYaw: 90 },
      { panorama: 'i803obathroom', wordKey: 'plans.room.bathroom', northYaw: 0 },
    ],
  },
} as const
