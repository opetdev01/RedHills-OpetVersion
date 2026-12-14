import { useEffect, useRef } from 'react'

/**
 * Back closes what is open (the review, 2026-12-06: "the back button always takes you
 * to the start of the site, not where you were"). The engine gives back a meaning for
 * its altitudes, the floor plans and a building's turn, but the building's card and
 * its Discover page are this project's, so back went past them: with a card open on
 * the masterplan it left the masterplan for the Location view.
 *
 * While the panel is open it holds one entry in the browser's history, as the
 * engine's own panels do: the same address, an opaque mark beside whatever the entry
 * already held (so the engine's depth stays as it was). Back takes that entry away and
 * the panel closes; a panel closed any other way takes its entry back with it, so the
 * next back is not spent on nothing. An entry pushed after it (the engine's floor
 * plans, a Discover page over its card) keeps the mark, so going back to it leaves
 * the panel open.
 */
const MARK = 'rhPanel'

/**
 * Whether the entry now is one the engine pushed over a panel's: it carries the panel's
 * mark and something the panel's own entry did not (`held`). What the entry under the
 * panel already held is the panel's own too: a tour opened over the floor plans holds the
 * plans' mark, and is not an entry over itself.
 */
const newer = (state: unknown, held: ReadonlySet<string>) =>
  typeof state === 'object' && state !== null && Object.keys(state).some((key) => !held.has(key))

const marked = (state: unknown) => (typeof state === 'object' && state !== null ? (state as Record<string, unknown>)[MARK] : undefined)

let made = 0
/** The panels open now, by their marks. */
const live = new Set<string>()
let watching = false

/*
 * Back onto the entry of a panel already closed (it was closed while something the
 * engine opened over it held the newer entry, as the floor plans do) goes on past it,
 * so no press is spent on nothing.
 */
function watchStale() {
  if (watching) return
  watching = true
  window.addEventListener('popstate', (event) => {
    const mark = marked(event.state)
    if (typeof mark === 'string' && !live.has(mark)) history.back()
  })
}

export function useBackCloses(close: () => void) {
  const shut = useRef(close)
  shut.current = close
  const id = useRef('')
  if (!id.current) id.current = `${Date.now()}-${++made}`
  const alive = useRef(false)
  const held = useRef<ReadonlySet<string>>(new Set())

  useEffect(() => {
    alive.current = true
    const mine = id.current
    live.add(mine)
    watchStale()
    let gone = false
    // Once only, though a development render mounts it twice.
    if (marked(history.state) !== mine) {
      const state = history.state
      const entry = { ...(typeof state === 'object' && state !== null ? state : {}), [MARK]: mine }
      held.current = new Set([...Object.keys(entry), 'mapDepth'])
      history.pushState(entry, '', null)
    }
    const depth = history.length
    const onPop = (event: PopStateEvent) => {
      if (marked(event.state) === mine) return
      gone = true
      shut.current()
    }
    window.addEventListener('popstate', onPop)
    return () => {
      alive.current = false
      window.removeEventListener('popstate', onPop)
      // Closed by other means: its entry goes too, unless it was mounted again at once.
      setTimeout(() => {
        if (alive.current) return
        live.delete(mine)
        // Only while its entry is still the newest: one pushed over it (the floor plans) is left as it is.
        if (!gone && marked(history.state) === mine && history.length === depth && !newer(history.state, held.current)) history.back()
      })
    }
  }, [])
}

/** The same, as an element: drawn while the panel it closes is open. */
export function BackCloses({ onClose }: { onClose: () => void }) {
  useBackCloses(onClose)
  return null
}
