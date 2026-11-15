/**
 * Places in one control that another control draws into.
 *
 * The redesign of 2026-10-06 puts the search button right after the breadcrumb,
 * on the same line. The breadcrumb is the engine's `Ladder` slot; search needs
 * the building list, which only the `Index` slot is handed. So the breadcrumb
 * leaves a place beside itself and publishes it here, and search draws into it
 * through a portal — two of the project's own components joined, as
 * `current-altitude.ts` joins them for the altitude.
 *
 * Laid out by the breadcrumb's own flex line rather than by a measured offset,
 * so a breadcrumb that grows (a longer word, a second language) pushes the
 * search button along instead of running under it.
 */

type Slot = 'after-breadcrumb' | 'corner-zoom'

const elements = new Map<Slot, HTMLElement>()
const listeners = new Set<() => void>()

/** A callback ref: the element mounting, or `null` as it goes. */
export const publishSlot =
  (slot: Slot) =>
  (element: HTMLElement | null): void => {
    if (element) elements.set(slot, element)
    else elements.delete(slot)
    for (const listener of listeners) listener()
  }

export function subscribeSlots(listener: () => void): () => void {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

export const readSlot = (slot: Slot) => (): HTMLElement | undefined => elements.get(slot)
