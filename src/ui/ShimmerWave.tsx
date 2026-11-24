import type { CSSProperties } from 'react'
import './ShimmerWave.css'

/**
 * Words that move like a wave (Nour, 2026-11-24, after the "TextShimmerWave"
 * effect she sent): each letter in turn rises a little, grows a touch and
 * takes the light colour, then settles — a swell passing along the line.
 * `loop` sends a wave every few seconds; `once` sends one as the words appear.
 *
 * Arabic letters are joined, so moving each on its own would break the word:
 * for Arabic the light sweeps across the whole word instead, its letters kept
 * whole. Drawn in CSS alone (src/ui/ShimmerWave.css), nothing installed. The
 * words are read whole by a screen reader; the moving letters are hidden from it.
 */
const JOINED_SCRIPT = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/

export function ShimmerWave({ text, mode }: { text: string; mode: 'loop' | 'once' }) {
  if (JOINED_SCRIPT.test(text)) {
    return (
      <span className="shimmer-wave shimmer-wave--sweep" data-mode={mode}>
        {text}
      </span>
    )
  }

  return (
    <span className="shimmer-wave" data-mode={mode}>
      <span className="shimmer-wave__read">{text}</span>
      <span aria-hidden="true">
        {[...text].map((letter, index) => (
          <span key={index} className="shimmer-wave__letter" style={{ '--i': index } as CSSProperties}>
            {letter}
          </span>
        ))}
      </span>
    </span>
  )
}
