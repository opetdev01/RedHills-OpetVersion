import { useEffect, useId, useRef, type ReactNode } from 'react'
import buildingsData from '@project/data/buildings.json' with { type: 'json' }
import panoramaData from '@project/data/panorama-assets.json' with { type: 'json' }
import { redHillsMapPresentation } from '@project/presentation.ts'
import { fromRoot, panoramaKey, type SwappedPicture, type Swaps } from '../site-pictures.ts'
import { cardGallery, sharedGalleryOf, type GalleryPicture } from '../ui/galleries.ts'
import { showLit } from './show-lit.ts'
import './PicturePages.css'

/**
 * The content dashboard's pictures (2026-12-23): each building's card gallery
 * and the masterplan's 360° views, every picture with a button to replace it.
 * A new picture is cut to the shape of the one it replaces (picture-upload.ts),
 * made by the server, and shown on the map beside the list until it is
 * published or let go.
 */

type Say = (key: string, values?: Readonly<Record<string, string | number>>) => string

/** One picture the client may replace: where it is shown from, what its size is measured on, and what the server is told. */
export type PictureItem = {
  key: string
  /** The delivered picture, to show and to measure a new one against. */
  original: string
  /** Its widest delivered size, when a new one is drawn wider than the one measured (a panorama's). */
  widest?: number
  /** A gallery picture's served copies, as the server finds them. */
  paths?: { desktop: string; phone?: string }
}

type Building = { id: string; nameKey: string; typeId?: string }
const BUILDINGS = (buildingsData as { buildings: Building[] }).buildings

const servedPath = (url: string) => url.replace(/^\//, '')

const galleryItem = (picture: GalleryPicture): PictureItem => ({
  key: picture.key,
  original: picture.desktop,
  paths: { desktop: servedPath(picture.desktop), ...(picture.phone ? { phone: servedPath(picture.phone) } : {}) },
})

/** The buildings with a card gallery, by the code the client reads on them. */
export function galleryBuildings(name: (key: string) => string, code: (id: string) => string) {
  return BUILDINGS.flatMap((building) => {
    const pictures = cardGallery(building.id, building.typeId)
    return pictures ? [{ id: building.id, name: name(building.nameKey), code: code(building.id), pictures }] : []
  }).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
}


type Panorama = { path: string; widths: readonly { width: number; path: string }[] }
const PANORAMAS = panoramaData as Readonly<Record<string, Panorama>>
const PANORAMA_NAMES: Readonly<Record<string, string>> = redHillsMapPresentation.panoramas?.names ?? {}

/** The masterplan's 360° views, as the masterplan names them. */
export const panoramaItems = (): (PictureItem & { nameKey: string })[] =>
  Object.entries(PANORAMA_NAMES).flatMap(([id, nameKey]) => {
    const panorama = PANORAMAS[id]
    if (!panorama) return []
    const sorted = [...panorama.widths].sort((a, b) => a.width - b.width)
    return [{ key: panoramaKey(id), nameKey, original: fromRoot(sorted[0]?.path ?? panorama.path), widest: sorted.at(-1)?.width ?? 0 }]
  })

/** The keys of every picture each page offers, for the counts beside them. */
export const galleryKeys = () => new Set(BUILDINGS.flatMap((building) => (cardGallery(building.id, building.typeId) ?? []).map((picture) => picture.key)))
export const panoramaKeys = () => new Set(panoramaItems().map((item) => item.key))

/** A replacement's smallest copy, enough for the list. */
const smallestOf = (swap: SwappedPicture) => fromRoot([...swap.widths].sort((a, b) => a.width - b.width)[0]?.path ?? swap.path)

interface TileProps {
  item: PictureItem
  /** Its gallery picture's phone copy, lighter to show in the list. */
  thumbnail: string
  say: Say
  current: Swaps
  pending: boolean
  busy: boolean
  problem: string | undefined
  wide?: boolean
  tags?: readonly string[]
  /** The pointer is on it in the map. */
  lit?: boolean
  /** More to change on it than its picture: a 360° view's name. */
  children?: ReactNode
  onPick: (item: PictureItem, file: File) => void
  onReset: (key: string) => void
}

function Tile({ item, thumbnail, say, current, pending, busy, problem, wide, tags = [], lit, children, onPick, onReset }: TileProps) {
  const id = useId()
  const swap = current[item.key]
  return (
    <li className={`rhd-pic${pending ? ' rhd-pic--pending' : ''}${wide ? ' rhd-pic--wide' : ''}${lit ? ' rhd-pic--lit' : ''}`}>
      <div className="rhd-pic__frame">
        <img src={swap ? smallestOf(swap) : thumbnail} alt="" loading="lazy" decoding="async" />
        {busy ? <span className="rhd-pic__busy">{say('manage.picture.preparing')}</span> : null}
      </div>
      <div className="rhd-pic__meta">
        <div className="rhd-pic__tags">
          {tags.map((tag) => (
            <span key={tag} className="rhd-tag">
              {tag}
            </span>
          ))}
          {pending ? (
            <span className="rhd-chip rhd-chip--pending">{say('manage.field.pending')}</span>
          ) : swap ? (
            <span className="rhd-chip">{say('manage.field.changed')}</span>
          ) : null}
        </div>
        <div className="rhd-pic__actions">
          <label className={`rhd-button rhd-button--small${busy ? ' rhd-button--busy' : ''}`} htmlFor={id}>
            {say('manage.picture.replace')}
          </label>
          <input
            id={id}
            className="rhd-pic__file"
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) onPick(item, file)
            }}
          />
          {swap ? (
            <button type="button" className="rhd-link" onClick={() => onReset(item.key)}>
              {say('manage.field.reset')}
            </button>
          ) : null}
        </div>
        {problem ? <p className="rhd-problem">{problem}</p> : null}
        {children}
      </div>
    </li>
  )
}

interface PagesProps {
  say: Say
  current: Swaps
  isPending: (key: string) => boolean
  busy: string | null
  problem: { key: string; text: string } | null
  onPick: (item: PictureItem, file: File) => void
  onReset: (key: string) => void
}

/**
 * One building's card pictures at a time (2026-12-23, the user: simple), in the
 * order its card shows them: picked above, or by tapping the building on the map.
 */
export function GalleriesPage({
  say,
  current,
  isPending,
  busy,
  problem,
  onPick,
  onReset,
  name,
  code,
  lit,
  chosen,
  onChoose,
}: PagesProps & {
  name: (key: string) => string
  code: (id: string) => string
  lit: ReadonlySet<string>
  chosen: string | undefined
  onChoose: (id: string) => void
}) {
  const buildings = galleryBuildings(name, code)
  const building = buildings.find((each) => each.id === chosen) ?? buildings[0]
  const bar = useRef<HTMLDivElement>(null)
  // The building the pointer is on in the map, its button brought into view.
  useEffect(() => {
    const button = bar.current?.querySelector('.rhd-pick--lit')
    button?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }, [lit])
  if (!building) return null
  // The buildings that show the same pictures after their own first one.
  const shared = sharedGalleryOf(building.id)
  const alsoOn = shared ? buildings.filter((each) => each.id !== building.id && sharedGalleryOf(each.id) === shared).map((each) => each.name) : []
  return (
    <>
      <p className="rhd-hint rhd-pics__note">{say('manage.picture.choose')}</p>
      <div className="rhd-picks" ref={bar} role="group" aria-label={say('manage.nav.galleries')}>
        {buildings.map((each) => (
          <button
            key={each.id}
            type="button"
            className={`rhd-pick${lit.has(each.id) ? ' rhd-pick--lit' : ''}`}
            aria-pressed={each.id === building.id}
            onClick={() => onChoose(each.id)}
          >
            {each.name}
            {each.pictures.some((picture) => isPending(picture.key)) ? <span className="rhd-pick__dot" aria-label={say('manage.field.pending')} /> : null}
          </button>
        ))}
      </div>
      <section className="rhd-pics">
        <h2 className="rhd-pics__title">
          {building.name}
          {building.code ? <span className="rhd-code">{building.code}</span> : null}
        </h2>
        <p className="rhd-hint rhd-pics__lead">
          {say('manage.picture.note')}
          {alsoOn.length > 0 ? ` ${say('manage.picture.also', { names: alsoOn.join(', ') })}` : ''}
        </p>
        <ul className="rhd-pics__grid">
          {building.pictures.map((picture, at) => (
            <Tile
              key={picture.key}
              item={galleryItem(picture)}
              thumbnail={picture.phone ?? picture.desktop}
              say={say}
              current={current}
              pending={isPending(picture.key)}
              busy={busy === picture.key}
              problem={problem?.key === picture.key ? problem.text : undefined}
              tags={at === 0 ? [say('manage.picture.cover')] : []}
              onPick={onPick}
              onReset={onReset}
            />
          ))}
        </ul>
      </section>
    </>
  )
}

interface PanoramasProps extends PagesProps {
  languages: readonly string[]
  languageName: (tag: string) => string
  value: (key: string, tag: string) => string
  original: (key: string, tag: string) => string
  isTextPending: (key: string) => boolean
  isTextChanged: (key: string) => boolean
  onWrite: (key: string, tag: string, text: string) => void
  onOriginal: (key: string) => void
  /** The 360° view the pointer is on in the map, by its id. */
  lit: string | undefined
}

/** The masterplan's 360° views: each one's picture and its name (2026-12-24). */
export function PanoramasPage({ say, current, isPending, busy, problem, onPick, onReset, languages, languageName, value, original, isTextPending, isTextChanged, onWrite, onOriginal, lit }: PanoramasProps) {
  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => showLit(listRef.current?.querySelector('.rhd-pic--lit') ?? null), [lit])
  return (
    <>
      <p className="rhd-hint rhd-pics__note">{say('manage.panorama.note')}</p>
      <ul className="rhd-pics__grid rhd-pics__grid--wide" ref={listRef}>
        {panoramaItems().map((item) => {
          const named = item.nameKey
          const empty = languages.some((tag) => value(named, tag).trim() === '')
          return (
            <Tile
              key={item.key}
              item={item}
              thumbnail={item.original}
              say={say}
              current={current}
              pending={isPending(item.key) || isTextPending(named)}
              busy={busy === item.key}
              problem={problem?.key === item.key ? problem.text : undefined}
              wide
              lit={lit !== undefined && panoramaKey(lit) === item.key}
              onPick={onPick}
              onReset={onReset}
            >
              <div className="rhd-pic__names">
                <div className="rhd-pic__names-head">
                  <span className="rhd-label">{say('manage.panorama.name')}</span>
                  {isTextChanged(named) ? (
                    <button type="button" className="rhd-link" onClick={() => onOriginal(named)}>
                      {say('manage.field.reset')}
                    </button>
                  ) : null}
                </div>
                {languages.map((tag) => {
                  const id = `rhd-${named}-${tag}`
                  const text = value(named, tag)
                  return (
                    <div key={tag} className="rhd-field">
                      <label className="rhd-label" htmlFor={id}>
                        {languageName(tag)}
                      </label>
                      <input
                        id={id}
                        className={`rhd-input${text.trim() === '' ? ' rhd-input--empty' : ''}`}
                        lang={tag}
                        dir="auto"
                        value={text}
                        onChange={(event) => onWrite(named, tag, event.target.value)}
                        aria-invalid={text.trim() === '' || undefined}
                      />
                      {text !== original(named, tag) ? <span className="rhd-hint">{say('manage.field.original', { text: original(named, tag) })}</span> : null}
                    </div>
                  )
                })}
                {empty ? <p className="rhd-problem">{say('manage.field.empty')}</p> : null}
              </div>
            </Tile>
          )
        })}
      </ul>
    </>
  )
}
