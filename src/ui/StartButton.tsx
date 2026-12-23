import { useEffect } from 'react'
import type { IntroProps } from 'map-engine/core'
import { publishStart } from './map-steer.ts'
import { ShimmerWave } from './ShimmerWave.tsx'
import './StartButton.css'

/**
 * The intro's Start, in the engine's `Intro` slot (Nour, 2026-11-24): the
 * engine's own button, its look and behaviour kept — a real button, focused
 * when it appears so Enter starts the map — with its word moving like a wave
 * every few seconds (src/ui/ShimmerWave.tsx), to invite the press.
 */
export function StartButton({ onStart, label, labelKey }: IntroProps) {
  // The client's content dashboard starts the map it shows beside the names (src/ui/map-steer.ts).
  useEffect(() => {
    publishStart(onStart)
    return () => publishStart(undefined)
  }, [onStart])
  return (
    <div className="intro-start">
      <button type="button" className="intro-start__button" onClick={onStart} autoFocus>
        <ShimmerWave text={label(labelKey)} mode="loop" />
      </button>
    </div>
  )
}
