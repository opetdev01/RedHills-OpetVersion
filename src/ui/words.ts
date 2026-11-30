import { useSyncExternalStore } from 'react'

/**
 * The catalogue, for a slot the engine hands no words to (2026-11-19).
 *
 * The card slot (`Selection`) receives the building's name already in words,
 * but nothing to resolve any other key with — and the unit card needs its row
 * names and the type's name. The ladder is handed the catalogue, in the
 * visitor's language, and is always on screen, so it publishes it here and the
 * card reads it. When the engine hands the card `label`, this file goes.
 */
type Label = (key: string) => string

let current: Label | undefined
const listeners = new Set<() => void>()

export function publishLabel(label: Label): void {
  if (label === current) return
  current = label
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The catalogue in the visitor's language; absent until the ladder has drawn. */
export function useLabel(): Label | undefined {
  return useSyncExternalStore(subscribe, () => current, () => undefined)
}

/** The catalogue as it stands, for code outside React (src/ui/plan-layout.ts); absent until the ladder has drawn. */
export function currentLabel(): Label | undefined {
  return current
}

/** Hear when the catalogue changes (the visitor chose another language), for code outside React. */
export function onLabel(listener: () => void): () => void {
  return subscribe(listener)
}
