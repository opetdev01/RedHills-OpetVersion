/**
 * The map's own moves, kept for the client's content dashboard (2026-12-23),
 * which shows the map beside the names and opens the part each section
 * changes. The engine hands these to this project's slots — going to an
 * altitude to the ladder (src/ui/Ladder.tsx), starting the map to the intro's
 * Start (src/ui/StartButton.tsx) — and each slot leaves them here. On the
 * visitors' map nobody reads them.
 */
type Moves = { goTo?: ((altitude: string) => void) | undefined; start?: (() => void) | undefined }

let moves: Moves = {}
const listeners = new Set<() => void>()

function publish(next: Moves): void {
  if (next.goTo === moves.goTo && next.start === moves.start) return
  moves = next
  for (const listener of listeners) listener()
}

/** From the ladder slot: how it goes to an altitude. */
export const publishGoTo = (goTo: ((altitude: string) => void) | undefined) => publish({ ...moves, goTo })

/** From the intro's Start: how the map starts; absent once it has. */
export const publishStart = (start: (() => void) | undefined) => publish({ ...moves, start })

/** The moves the map has handed over so far. */
export const mapMoves = (): Readonly<Moves> => moves

/** Told each time a move arrives or goes. */
export function watchMapMoves(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
