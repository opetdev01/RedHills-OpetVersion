import { useSyncExternalStore } from 'react'
import { sharedGalleries } from '@project/galleries.ts'
import { fromRoot, galleryKey, type SwappedPicture, type Swaps } from '../site-pictures.ts'

/*
 * Each building's own pictures (the user, 2026-12-20), taken by
 * scripts/take-building-gallery.mjs into assets/units/<the map's own id>/, the card's first,
 * with a smaller copy of each for a phone in its phone/ folder. The hotel's
 * (Building 11) is assets/units/hotel/ (the user, 2026-12-02), by its type; the
 * galleries buildings share are assets/units/gallery-0N/ (project/galleries.ts).
 *
 * Read by the card (src/ui/UnitCard.tsx) and by the client's content dashboard,
 * which replaces them (src/site-pictures.ts).
 */

/** One picture of a gallery: its folder and file, its served copies, and its key on the dashboard. */
export type GalleryPicture = { key: string; folder: string; file: string; desktop: string; phone: string | undefined }

const FOUND: Record<string, Record<string, { desktop?: string; phone?: string }>> = {}
for (const [path, url] of Object.entries(
  import.meta.glob<string>(['../../assets/units/*/*.webp', '../../assets/units/*/phone/*.webp'], {
    eager: true,
    query: '?url',
    import: 'default',
  }),
)) {
  const [folder, ...rest] = path.split('/units/')[1]!.split('/')
  const file = rest.at(-1)!.replace(/\.webp$/, '')
  const copies = ((FOUND[folder!] ??= {})[file] ??= {})
  if (rest.length > 1) copies.phone = url
  else copies.desktop = url
}

const GALLERIES: Readonly<Record<string, readonly GalleryPicture[]>> = Object.fromEntries(
  Object.entries(FOUND).map(([folder, files]) => [
    folder,
    Object.entries(files)
      .filter(([, copies]) => copies.desktop !== undefined)
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
      .map(([file, copies]) => ({ key: galleryKey(folder, file), folder, file, desktop: copies.desktop!, phone: copies.phone })),
  ]),
)

/** The pictures of a folder: a building's own, a shared gallery or a type's. */
export const galleryOf = (folder: string | undefined): readonly GalleryPicture[] | undefined =>
  folder === undefined ? undefined : GALLERIES[folder]

/** The gallery a building shares with its neighbours, when it has one (project/galleries.ts). */
export const sharedGalleryOf = (id: string): string | undefined => (sharedGalleries as Readonly<Record<string, string>>)[id]

/**
 * A building's card pictures: its own first, the card's (the user, 2026-12-20), then
 * the gallery it shares with its neighbours in place of the rest of its own
 * (2026-12-21, project/galleries.ts). A building with no shared gallery keeps all its
 * own; one with none at all, its type's (the hotel's).
 */
export function cardGallery(id: string, typeId: string | undefined): readonly GalleryPicture[] | undefined {
  const own = galleryOf(id)
  const shared = galleryOf(sharedGalleryOf(id))
  if (!shared) return own ?? galleryOf(typeId)
  return own?.[0] === undefined ? shared : [own[0], ...shared]
}

/* ------------------------------------------------------------------------ */
/* The replacements the client published, or is trying out on the dashboard. */

let swaps: Swaps = {}
const listeners = new Set<() => void>()

/** Hand the card the replaced pictures: from what was published (src/main.tsx), or the dashboard's draft. */
export function setGallerySwaps(next: Swaps): void {
  if (next === swaps) return
  swaps = next
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The replaced pictures, redrawn when they change. */
export const useGallerySwaps = (): Swaps => useSyncExternalStore(subscribe, () => swaps)

const PHONE = window.matchMedia('(max-width: 40rem)')

/** A replacement's copy for this screen: a phone its smallest, never the desktop one. */
const swappedCopy = (swap: SwappedPicture) =>
  fromRoot(PHONE.matches ? ([...swap.widths].sort((a, b) => a.width - b.width)[0]?.path ?? swap.path) : swap.path)

/** Where a gallery picture is loaded from on this screen: its replacement when it has one, a phone's own copy on a phone. */
export function pictureAddress(picture: GalleryPicture, replaced: Swaps): string {
  const swap = replaced[picture.key]
  if (swap) return swappedCopy(swap)
  return PHONE.matches ? (picture.phone ?? picture.desktop) : picture.desktop
}
