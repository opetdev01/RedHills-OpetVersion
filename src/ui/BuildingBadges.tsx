import { useEffect } from 'react'
import type { BuildingIndexProps } from 'map-engine/core'
import './BuildingBadges.css'

/**
 * Badges on the masterplan's buildings (2026-11-19), in the engine's `Index`
 * slot — the one handed `onBadges`. It draws no menu: the buildings menu waits
 * for the UI team's design, and the engine ships none.
 *
 * The words are a placeholder until the sales figures exist: every building
 * shows its phase, the one thing known about all of them. When the figures
 * arrive, each building gets its own words here (homes left, a status).
 */
const PLACEHOLDER_KEY = 'building.badge.placeholder'

export function BuildingBadges({ entries, onBadges, label }: BuildingIndexProps) {
  const words = label(PLACEHOLDER_KEY)

  useEffect(() => {
    onBadges(Object.fromEntries(entries.map((entry) => [entry.id, words])))
    return () => onBadges({})
  }, [entries, onBadges, words])

  return null
}
