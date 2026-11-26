import { useEffect, useRef, useState } from 'react'
import type { ViewRow, ViewToggleProps } from 'map-engine/core'
import { ViewToggle } from 'map-engine/core'
import { redHillsMap } from '@project/index.ts'
import { MapCorner } from './MapCorner.tsx'
import './ViewOrbit.css'

/**
 * The view controls, and the corner column beside them: full screen, with the
 * zoom pair drawn into it where a view zooms (`ZoomButtons.tsx`).
 *
 * The masterplan's views are turned with West Gate's view picker (the user,
 * 2026-11-24): a step back, a small picture of each view with the one shown in
 * the middle and wider, and a step on. Any other row keeps the engine's own
 * toggle.
 */
export function ViewControls(props: ViewToggleProps) {
  const pictured = props.rows.filter(isFrameRow)
  const rest = props.rows.filter((row) => !isFrameRow(row))
  return (
    <>
      {pictured.map((row) => (
        <ViewOrbit key={row.options.map((option) => option.id).join(' ')} row={row} label={props.label} phase={props.phase} />
      ))}
      {rest.length > 0 ? <ViewToggle {...props} rows={rest} /> : null}
      <MapCorner label={props.label} />
    </>
  )
}

/** How long a press that turned nothing keeps the picker away: a timing choice, not a measurement. */
const TURN_WAIT_MS = 1200
/** After a press, the picker and its arrows take no other for this long (the user, 2026-11-26): two quick presses turned the view twice. */
const PRESS_LOCK_MS = 1000

type Frames = typeof redHillsMap.frames
type FrameId = keyof Frames

const isFrame = (id: string): id is FrameId => id in redHillsMap.frames
/** A row that turns between frames this project serves as tiles: the one the picker draws. */
const isFrameRow = (row: ViewRow) => row.options.length > 1 && row.options.every((option) => picture(option.id) !== undefined)

/**
 * A view's small picture: the top of its tile pyramid, the whole render in one
 * tile. Where the render sits in that tile is read from what `npm run assets`
 * measured — the render's size at the pyramid's top over the tile's — so
 * nothing here is typed.
 */
function picture(id: string) {
  if (!isFrame(id)) return undefined
  const frame = redHillsMap.frames[id]
  if (frame.kind !== 'tiled') return undefined
  const variant = Object.keys(frame.variants)[0]
  const assets = redHillsMap.assets as Record<string, Record<string, { kind: string; path: string } | undefined> | undefined>
  const tiles = variant ? assets[id]?.[variant] : undefined
  if (!tiles || tiles.kind !== 'tiles') return undefined
  const across = frame.width / 2 ** frame.maxZoom / frame.tileSize
  const down = frame.height / 2 ** frame.maxZoom / frame.tileSize
  return { src: `/${tiles.path}/0/0/0.webp`, shape: `${across} / ${down}`, grow: `${100 / across}%` }
}

function ViewOrbit({ row, label, phase }: { row: ViewRow; label: ViewToggleProps['label']; phase: ViewToggleProps['phase'] }) {
  const { options, current, onShow } = row
  const at = Math.max(0, options.findIndex((option) => option.id === current))
  const step = (by: number) => options[(at + by + options.length) % options.length]
  /* The one shown sits in the middle: the others are laid round it, the one before on its left. */
  const middle = Math.floor(options.length / 2)
  const laid = options.map((_, place) => step(place - middle)).filter((option) => option !== undefined)
  /*
   * Out of the way while the view turns (the user, 2026-11-25): pressed, the
   * picker goes, and comes back once the turn's film has played and the new
   * view has settled — the map's phase back at idle. The film starts a moment
   * before the phase moves, so the press itself sends it away; a press that
   * turns nothing (the view already shown) brings it back after a moment.
   */
  const [pressed, setPressed] = useState(false)
  useEffect(() => {
    if (phase !== 'idle') setPressed(false)
  }, [phase])
  useEffect(() => {
    if (!pressed) return
    const back = setTimeout(() => setPressed(false), TURN_WAIT_MS)
    return () => clearTimeout(back)
  }, [pressed])
  /* Read at the press itself, not from state, so a second press before the picker has gone is caught too. */
  const lastPress = useRef(0)
  const show = (id: string) => {
    if (id === current) return
    const now = performance.now()
    if (now - lastPress.current < PRESS_LOCK_MS) return
    lastPress.current = now
    setPressed(true)
    onShow(id)
  }
  const go = (by: number) => {
    const next = step(by)
    if (next) show(next.id)
  }
  const away = pressed || phase !== 'idle'

  return (
    <div className="view-orbit" data-phase={phase} data-away={away ? '' : undefined} aria-hidden={away || undefined} inert={away || undefined}>
      <button
        type="button"
        className="view-orbit__step view-orbit__step--back"
        aria-label={label('view.step.previous')}
        title={label('view.step.previous')}
        onClick={() => go(-1)}
      >
        <svg className="view-orbit__glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M14.5 6 8.5 12l6 6" />
        </svg>
      </button>
      <div className="view-picker" role="group" aria-label={label('view.group.name')}>
        {laid.map((option) => {
          const thumb = picture(option.id)
          const name = label(option.labelKey)
          return (
            <button
              key={option.id}
              type="button"
              className="view-picker__option"
              aria-label={name}
              title={name}
              aria-pressed={option.id === current}
              onClick={() => show(option.id)}
            >
              {thumb ? (
                <span className="view-picker__thumb" aria-hidden="true" style={{ '--shape': thumb.shape, '--grow': thumb.grow } as React.CSSProperties}>
                  <img alt="" decoding="async" src={thumb.src} />
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
      <button
        type="button"
        className="view-orbit__step view-orbit__step--next"
        aria-label={label('view.step.next')}
        title={label('view.step.next')}
        onClick={() => go(1)}
      >
        <svg className="view-orbit__glyph" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9.5 6l6 6-6 6" />
        </svg>
      </button>
    </div>
  )
}
