import { useEffect, useId, useRef } from 'react'
import buildingsData from '@project/data/buildings.json' with { type: 'json' }
import panoramaData from '@project/data/panorama-assets.json' with { type: 'json' }
import { redHillsMapPresentation } from '@project/presentation.ts'
import { fromRoot, panoramaKey, type SwappedPicture, type Swaps } from '../site-pictures.ts'
import { cardGallery, galleryOf, sharedGalleryOf, type GalleryPicture } from '../ui/galleries.ts'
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

type Owner = { building: string; name: string; code: string }
type Block = {
  id: string
  title: string
  code: string
  pictures: readonly GalleryPicture[]
  buildings: readonly string[]
  shared: boolean
  /** When the block gathers one picture from each of several buildings: whose each is. */
  owners?: readonly Owner[]
}

/**
 * The galleries, each picture once: every building's own (its card picture, and
 * the rest when it shares none), by the code the client reads on it; then each
 * gallery buildings share, named by the buildings that show it.
 */
export function galleryBlocks(name: (key: string) => string, code: (id: string) => string, say: Say): Block[] {
  const owned: Block[] = []
  const sharers = new Map<string, Building[]>()
  for (const building of BUILDINGS) {
    const pictures = cardGallery(building.id, building.typeId)
    if (!pictures) continue
    const shared = sharedGalleryOf(building.id)
    if (shared) sharers.set(shared, [...(sharers.get(shared) ?? []), building])
    const own = pictures.filter((picture) => picture.folder !== shared)
    if (own.length > 0) owned.push({ id: building.id, title: name(building.nameKey), code: code(building.id), pictures: own, buildings: [building.id], shared: false })
  }
  const byCode = (a: { code: string }, b: { code: string }) => a.code.localeCompare(b.code, undefined, { numeric: true })
  const shared = [...sharers].map(([folder, buildings]) => {
    const sorted = [...buildings].map((building) => ({ building, code: code(building.id) })).sort(byCode)
    return {
      id: folder,
      title: say('manage.picture.shared-title', { names: sorted.map(({ building }) => name(building.nameKey)).join(', ') }),
      code: sorted[0]?.code ?? '',
      pictures: galleryOf(folder) ?? [],
      buildings: sorted.map(({ building }) => building.id),
      shared: true,
    }
  })
  // The buildings with one picture of their own, their card's, gathered in one block, each named.
  const singles = owned.filter((block) => block.pictures.length === 1)
  if (singles.length < 2) return [...owned.sort(byCode), ...shared.sort(byCode)]
  singles.sort(byCode)
  const cards: Block = {
    id: 'cards',
    title: say('manage.picture.cards-title'),
    code: '',
    pictures: singles.map((block) => block.pictures[0]!),
    buildings: singles.flatMap((block) => block.buildings),
    shared: false,
    owners: singles.map((block) => ({ building: block.id, name: block.title, code: block.code })),
  }
  return [cards, ...owned.filter((block) => block.pictures.length > 1).sort(byCode), ...shared.sort(byCode)]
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
  /** The pointer is on its building in the map. */
  lit?: boolean
  /** Whose card picture it is, in a block gathering several buildings'. */
  owner?: Owner | undefined
  tags?: readonly string[]
  onPick: (item: PictureItem, file: File) => void
  onReset: (key: string) => void
}

function Tile({ item, thumbnail, say, current, pending, busy, problem, wide, lit, owner, tags = [], onPick, onReset }: TileProps) {
  const id = useId()
  const swap = current[item.key]
  return (
    <li className={`rhd-pic${pending ? ' rhd-pic--pending' : ''}${wide ? ' rhd-pic--wide' : ''}${lit ? ' rhd-pic--lit' : ''}`}>
      <div className="rhd-pic__frame">
        <img src={swap ? smallestOf(swap) : thumbnail} alt="" loading="lazy" decoding="async" />
        {busy ? <span className="rhd-pic__busy">{say('manage.picture.preparing')}</span> : null}
      </div>
      <div className="rhd-pic__meta">
        {owner ? (
          <p className="rhd-pic__owner">
            {owner.name}
            {owner.code ? <span className="rhd-code">{owner.code}</span> : null}
          </p>
        ) : null}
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

/** Each building's card pictures, in the order its card shows them. */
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
}: PagesProps & { name: (key: string) => string; code: (id: string) => string; lit: ReadonlySet<string> }) {
  const blocks = galleryBlocks(name, code, say)
  const page = useRef<HTMLDivElement>(null)
  // The building the pointer is on in the map, brought into view.
  useEffect(() => showLit(page.current?.querySelector('.rhd-pics--lit, .rhd-pic--lit')), [lit])
  return (
    <div ref={page}>
      <p className="rhd-hint rhd-pics__note">{say('manage.picture.note')}</p>
      {blocks.map((block) => (
        <section key={block.id} className={`rhd-pics${!block.owners && block.buildings.some((id) => lit.has(id)) ? ' rhd-pics--lit' : ''}`}>
          <h2 className="rhd-pics__title">
            {block.title}
            {block.code && !block.shared ? <span className="rhd-code">{block.code}</span> : null}
          </h2>
          {block.shared ? (
            <p className="rhd-hint rhd-pics__lead">{say('manage.picture.shared-note')}</p>
          ) : block.owners ? (
            <p className="rhd-hint rhd-pics__lead">{say('manage.picture.cards-note')}</p>
          ) : null}
          <ul className="rhd-pics__grid">
            {block.pictures.map((picture, at) => {
              const owner = block.owners?.[at]
              const tags = !block.shared && !owner && at === 0 ? [say('manage.picture.cover')] : []
              return (
                <Tile
                  key={picture.key}
                  item={galleryItem(picture)}
                  thumbnail={picture.phone ?? picture.desktop}
                  say={say}
                  current={current}
                  pending={isPending(picture.key)}
                  busy={busy === picture.key}
                  problem={problem?.key === picture.key ? problem.text : undefined}
                  tags={tags}
                  owner={owner}
                  lit={owner ? lit.has(owner.building) : false}
                  onPick={onPick}
                  onReset={onReset}
                />
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** The masterplan's 360° views. */
export function PanoramasPage({ say, current, isPending, busy, problem, onPick, onReset, name }: PagesProps & { name: (key: string) => string }) {
  return (
    <>
      <p className="rhd-hint rhd-pics__note">{say('manage.panorama.note')}</p>
      <ul className="rhd-pics__grid rhd-pics__grid--wide">
        {panoramaItems().map((item) => (
          <Tile
            key={item.key}
            item={item}
            thumbnail={item.original}
            say={say}
            current={current}
            pending={isPending(item.key)}
            busy={busy === item.key}
            problem={problem?.key === item.key ? problem.text : undefined}
            wide
            tags={[name(item.nameKey)]}
            onPick={onPick}
            onReset={onReset}
          />
        ))}
      </ul>
    </>
  )
}
