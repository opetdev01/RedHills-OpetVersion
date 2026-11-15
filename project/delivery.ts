/**
 * What the artwork teams send: the frames and the overlays.
 *
 * A frame is one camera position. `tiled` for a view the visitor zooms deep
 * into, `still` for one served as a single picture — a tiled frame costs
 * minutes of build time and thousands of files, so use it only where zooming is
 * part of the product.
 *
 * Every variant is named, including the only one. Name them whatever the render
 * team names its files; the engine has no favourites.
 */
export const redHillsMapDelivery = {
  frames: {
    redHillsMap: { kind: 'still', variants: { day: 'red-hills-map-day' } },
  },
  layers: {},
} as const
