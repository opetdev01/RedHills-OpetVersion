/**
 * The project's own pictures the client may replace from the content dashboard
 * (2026-12-23): the buildings' card galleries and the masterplan's 360°
 * panoramas. The engine's edit server replaces only the pictures it knows
 * itself (card templates, the company page), so these travel in the same
 * published layer under keys of their own, and this project's map swaps them
 * in: the galleries in the card (src/ui/galleries.ts), the panoramas in the
 * data the map is composed from (below).
 *
 * Plain functions only: the server (api/edit.ts), the visitors' map and the
 * dashboard all read this file.
 */

/** A replaced picture as the engine's picture maker returns it: one served path for each width it was made at. */
export type SwappedPicture = { path: string; widths: readonly { width: number; path: string }[] }
export type Swaps = Readonly<Record<string, SwappedPicture>>

/** A gallery picture: `gallery/<its folder under assets/units>/p<its file's number>`. */
export const GALLERY_KEY = /^gallery\/([a-z0-9]+(?:-[a-z0-9]+)*)\/p([0-9]+)$/
/** A masterplan panorama: `panorama/<its id>/picture`. */
export const PANORAMA_KEY = /^panorama\/([a-z0-9]+(?:-[a-z0-9]+)*)\/picture$/

export const galleryKey = (folder: string, file: string) => `gallery/${folder}/p${file}`
export const panoramaKey = (id: string) => `panorama/${id}/picture`

/** One of this project's own pictures, not a picture the engine replaces itself. */
export const isSitePicture = (key: string) => GALLERY_KEY.test(key) || PANORAMA_KEY.test(key)

/** Only this project's own pictures of a layer's. */
export function sitePicturesOf(pictures: Readonly<Record<string, SwappedPicture>> | undefined): Swaps {
  return Object.fromEntries(Object.entries(pictures ?? {}).filter(([key]) => isSitePicture(key)))
}

/** An address the page can load: the engine's served paths are relative to the site's root. */
export const fromRoot = (path: string) => (path.startsWith('/') ? path : `/${path}`)

type Panorama = { path: string; widths?: readonly { width: number; path: string }[] }

/** The panoramas the map is composed from, each replaced one swapped for its replacement at the same widths. */
export function withSwappedPanoramas<T extends Readonly<Record<string, Panorama>>>(panoramas: T, swaps: Swaps): T {
  const swapped = Object.entries(panoramas).map(([id, panorama]) => {
    const swap = swaps[panoramaKey(id)]
    return [id, swap ? { ...panorama, path: swap.path, widths: swap.widths.map((each) => ({ ...each })) } : panorama] as const
  })
  return Object.fromEntries(swapped) as T
}
