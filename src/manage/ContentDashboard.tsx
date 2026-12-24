import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { App, loadLanguage, type ContentLayer } from 'map-engine'
import type { ProjectData } from 'map-engine/core'
import logo from '../../assets/intro/intro-logo.webp'
import render from '../../assets/units/gallery-02/01.webp'
import renderPhone from '../../assets/units/gallery-02/phone/01.webp'
import { compose } from '../composition.ts'
import { mapMoves, watchMapMoves } from '../ui/map-steer.ts'
import { watchAltitude } from '../ui/zoom-steps.ts'
import { LIVE_MAP_ADDRESS } from './live-map.ts'
import { editableList, kindKey, sectionOf, SECTIONS, type EditableText, type Section } from './sections.ts'
import { publish, readPublished, replacePicture, restore, type Layer, type Published } from './server.ts'
import { GALLERY_KEY, PANORAMA_KEY, isSitePicture, sitePicturesOf, withSwappedPanoramas, type SwappedPicture, type Swaps } from '../site-pictures.ts'
import { setGallerySwaps } from '../ui/galleries.ts'
import { GalleriesPage, PanoramasPage, galleryKeys, panoramaItems, panoramaKeys, type PictureItem } from './PicturePages.tsx'
import { prepare, sizeOf } from './picture-upload.ts'
import { showLit } from './show-lit.ts'
import './manage.css'

/**
 * The client's content dashboard (2026-12-23): the names visitors read on the
 * map, in sections, each in every language the map speaks, with the map itself
 * beside them showing every change as it is typed. Each section opens the part
 * of the map it changes; one Publish puts the changes live, and every published
 * version is kept.
 *
 * The pictures too (2026-12-23): each building's card gallery and the
 * masterplan's 360° views, a new one shown on the map before it is published.
 *
 * Every word on it is the project's catalogue's (`manage.*`); every name it
 * offers is one the engine lets a client change (`sections.ts`), and the
 * server checks each again before it publishes.
 */

type Words = Readonly<Record<string, string>>
type Texts = Record<string, Record<string, string>>
type PicturePage = 'galleries' | 'panoramas'
type Page = 'overview' | Section | PicturePage | 'versions'
/** What the pointer is on in the map beside the list: a building, by its id or its name, or a place. */
type Hover = { building: string } | { buildingNamed: string } | { place: string } | { panorama: string } | undefined
type Say = (key: string, values?: Readonly<Record<string, string | number>>) => string

const PICTURE_PAGES: readonly PicturePage[] = ['galleries', 'panoramas']
const PAGES: readonly Page[] = ['overview', ...SECTIONS, ...PICTURE_PAGES, 'versions']
const pictureKind = (key: string): PicturePage | undefined => (GALLERY_KEY.test(key) ? 'galleries' : PANORAMA_KEY.test(key) ? 'panoramas' : undefined)

/** Which part of the map each page opens: the buildings' level for the buildings, the first level for the rest. */
const OPENS: Readonly<Record<Page, 'first' | 'last'>> = { overview: 'first', buildings: 'last', places: 'first', galleries: 'last', panoramas: 'last', versions: 'first' }

/** A word from the catalogue, its `{name}` places filled. */
function sayer(words: Words): Say {
  return (key, values = {}) => (words[key] ?? key).replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole))
}

/** A language's name in itself: English, Deutsch. */
const languageName = (tag: string) => {
  const name = new Intl.DisplayNames([tag], { type: 'language' }).of(tag) ?? tag
  return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1)
}

/* Line icons for the sections, drawn in the text's colour. */
const ICONS: Readonly<Record<Page | 'live' | 'out', ReactNode>> = {
  overview: <path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z" />,
  buildings: <path d="M4 20V6l7-3v17M11 20V9l9 3v8M2 20h20M7 9h1M7 13h1M7 17h1M15 14h1M15 17h1" />,
  places: <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />,
  galleries: <path d="M4 5h16v14H4zM4 15l4.5-4.5 4 4 2.5-2.5L20 17M15.5 9.5h.01" />,
  panoramas: <path d="M12 4c4.4 0 8 3.6 8 8s-3.6 8-8 8-8-3.6-8-8 3.6-8 8-8zM4 12h16M12 4c2.2 2.2 3.2 5 3.2 8s-1 5.8-3.2 8c-2.2-2.2-3.2-5-3.2-8s1-5.8 3.2-8z" />,
  versions: <path d="M3 12a9 9 0 1 0 3-6.7M3 4v4h4M12 7v5l3 2" />,
  live: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  out: <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10" />,
}

const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg className="rhd-icon" viewBox="0 0 24 24" aria-hidden="true">
    {ICONS[name]}
  </svg>
)

export function ContentDashboard({ project }: { project: ProjectData }) {
  const words = project.catalogues[project.defaultLocale] as Words
  const say = useMemo(() => sayer(words), [words])
  const [session, setSession] = useState<{ password: string; published: Published } | null>(null)

  useEffect(() => {
    document.title = `${say('app.shell.name')} · ${say('manage.brand.subtitle')}`
  }, [say])

  return session ? (
    <Workspace project={project} say={say} password={session.password} first={session.published} onSignOut={() => setSession(null)} />
  ) : (
    <SignIn say={say} onIn={(password, published) => setSession({ password, published })} />
  )
}

function SignIn({ say, onIn }: { say: Say; onIn: (password: string, published: Published) => void }) {
  const [password, setPassword] = useState('')
  const [checking, setChecking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (checking) return
    setChecking(true)
    setProblem(null)
    const answer = await readPublished(password)
    setChecking(false)
    if (answer.ok) return onIn(password, answer.body)
    setProblem(
      answer.reason === 'wrong'
        ? say('manage.login.wrong')
        : answer.reason === 'shut'
          ? say('manage.login.shut')
          : answer.reason === 'network'
            ? say('manage.problem.network')
            : say('manage.problem.server', { problem: answer.problem ?? '' }),
    )
  }

  return (
    <main className="rhd-signin">
      <section className="rhd-signin__art">
        {/* One of the project's own renders behind the wordmark; a phone loads its own smaller copy only. */}
        <picture className="rhd-signin__render">
          <source media="(max-width: 760px)" srcSet={renderPhone} />
          <img src={render} alt="" />
        </picture>
        <div className="rhd-signin__brand">
          <img className="rhd-signin__logo" src={logo} alt={say('app.shell.name')} />
          <p className="rhd-signin__tagline">{say('manage.login.tagline')}</p>
        </div>
      </section>
      <section className="rhd-signin__side">
        <form className="rhd-signin__form" onSubmit={submit}>
          <p className="rhd-eyebrow">{say('manage.brand.subtitle')}</p>
          <h1 className="rhd-signin__title">{say('manage.login.heading')}</h1>
          <p className="rhd-muted">{say('manage.login.intro')}</p>
          <label className="rhd-label" htmlFor="rhd-password">
            {say('manage.login.password')}
          </label>
          <input
            id="rhd-password"
            className="rhd-input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            autoFocus
          />
          <p className="rhd-problem" aria-live="polite">
            {problem}
          </p>
          <button className="rhd-button rhd-button--primary rhd-button--wide" type="submit" disabled={checking}>
            {checking ? say('manage.login.checking') : say('manage.login.submit')}
          </button>
        </form>
      </section>
    </main>
  )
}

interface WorkspaceProps {
  project: ProjectData
  say: Say
  password: string
  first: Published
  onSignOut: () => void
}

function Workspace({ project, say, password, first, onSignOut }: WorkspaceProps) {
  const own = project.defaultLocale
  const languages = useMemo(() => [own, ...Object.keys(project.catalogues).filter((tag) => tag !== own)], [project, own])
  const [base, setBase] = useState<Record<string, Words> | null>(null)
  const [published, setPublished] = useState(first)
  const [draft, setDraft] = useState<Texts>({})
  const [page, setPage] = useState<Page>('overview')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'good' | 'bad'; text: string; live?: true } | null>(null)
  /* The pictures replaced this round, by key: a new one, or null for back to the delivered one. */
  const [pictureDraft, setPictureDraft] = useState<Record<string, SwappedPicture | null>>({})
  const [making, setMaking] = useState<string | null>(null)
  const [pictureProblem, setPictureProblem] = useState<{ key: string; text: string } | null>(null)
  const [hover, setHover] = useState<Hover>(undefined)
  /* The building whose card pictures the Galleries page shows. */
  const [galleryFor, setGalleryFor] = useState<string | undefined>(undefined)
  // The same thing pointed at again changes nothing.
  const pointAt = useCallback((next: Hover) => setHover((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next)), [])

  // A page of its own: the last page's message stays behind.
  const open = (next: Page) => {
    setPage(next)
    setSearch('')
    setNotice(null)
  }

  // Every language's own words, the originals every change is measured against.
  useEffect(() => {
    let live = true
    void Promise.all(languages.map((tag) => loadLanguage(project, tag).then((loaded) => [tag, loaded.catalogues[tag] as Words] as const))).then((each) => {
      if (live) setBase(Object.fromEntries(each))
    })
    return () => {
      live = false
    }
  }, [project, languages])

  const list = useMemo(() => (base?.[own] ? editableList(project, base[own]) : []), [project, base, own])
  const layer = published.layer

  const original = (key: string, tag: string) => base?.[tag]?.[key] ?? ''
  const live = (key: string, tag: string) => layer?.texts[key]?.[tag] ?? original(key, tag)
  const value = (key: string, tag: string) => draft[key]?.[tag] ?? live(key, tag)
  const differs = (key: string, from: (key: string, tag: string) => string) => languages.some((tag) => value(key, tag) !== from(key, tag))
  const pending = list.filter((entry) => draft[entry.key] && differs(entry.key, live))
  const changed = list.filter((entry) => differs(entry.key, original))
  const empty = list.filter((entry) => languages.some((tag) => value(entry.key, tag).trim() === ''))
  // The 360° views' names (2026-12-24): this project's own texts, which its server keeps beside the engine's.
  const siteTexts = useMemo(() => (base ? panoramaItems().map((item) => item.nameKey) : []), [base])
  const textsPending = siteTexts.filter((key) => draft[key] && differs(key, live))
  const textsChanged = siteTexts.filter((key) => differs(key, original))
  const textsEmpty = siteTexts.filter((key) => languages.some((tag) => value(key, tag).trim() === ''))

  // This project's own pictures as they are live, and with this round's over them.
  const livePictures = useMemo(() => sitePicturesOf(layer?.pictures as Swaps | undefined), [layer])
  const pictures = useMemo<Swaps>(() => {
    const now: Record<string, SwappedPicture> = { ...livePictures }
    for (const [key, picture] of Object.entries(pictureDraft)) {
      if (picture) now[key] = picture
      else delete now[key]
    }
    return now
  }, [livePictures, pictureDraft])
  const picturesPending = Object.keys(pictureDraft)
  const waiting = pending.length + textsPending.length + picturesPending.length
  // The card on the map beside the list shows the pictures as they would be published.
  useEffect(() => setGallerySwaps(pictures), [pictures])
  // The pictures the engine itself replaces, kept as they are: none of this project's.
  const enginePictures = useMemo(() => Object.fromEntries(Object.entries(layer?.pictures ?? {}).filter(([key]) => !isSitePicture(key))), [layer])

  // The whole set of changes from the original: what is live, with this round's changes over it.
  const changes = (): Texts => {
    const texts: Texts = {}
    for (const key of [...list.map((entry) => entry.key), ...siteTexts]) {
      if (differs(key, original)) texts[key] = Object.fromEntries(languages.map((tag) => [tag, value(key, tag).trim() || original(key, tag)]))
    }
    return texts
  }

  // What the map beside the names shows: everything typed so far, published or not.
  const preview = useMemo<ContentLayer>(
    () => ({ v: 1, publishedAt: layer?.publishedAt ?? new Date(0).toISOString(), texts: changes(), ...(Object.keys(enginePictures).length > 0 ? { pictures: enginePictures } : {}) }) as ContentLayer,
    [draft, layer, base, list, enginePictures], // eslint-disable-line react-hooks/exhaustive-deps
  )

  // Leaving with changes not published asks first.
  useEffect(() => {
    if (waiting === 0) return
    const stay = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', stay)
    return () => window.removeEventListener('beforeunload', stay)
  }, [waiting])

  const write = (key: string, tag: string, text: string) =>
    setDraft((now) => {
      const next = { ...now, [key]: { ...Object.fromEntries(languages.map((each) => [each, value(key, each)])), [tag]: text } }
      // Back to what is live: nothing left to publish for it.
      if (languages.every((each) => next[key]?.[each] === live(key, each))) delete next[key]
      return next
    })

  const toOriginal = (key: string) =>
    setDraft((now) => {
      const next = { ...now }
      if (languages.every((tag) => original(key, tag) === live(key, tag))) delete next[key]
      else next[key] = Object.fromEntries(languages.map((tag) => [tag, original(key, tag)]))
      return next
    })

  /* A new picture: cut to the shape of the one it replaces here, made by the server, shown on the map until it is published. */
  const pickPicture = async (item: PictureItem, file: File) => {
    if (making) return
    setMaking(item.key)
    setPictureProblem(null)
    const fail = (text: string) => setPictureProblem({ key: item.key, text })
    try {
      const least = await sizeOf(item.original)
      if (!least) return fail(say('manage.picture.unreadable'))
      const ready = await prepare(file, least, { width: item.widest ?? least.width, height: least.height })
      if (!ready.ok) {
        return fail(
          'needed' in ready
            ? say('manage.picture.small', { width: ready.needed.width, height: ready.needed.height })
            : 'heavy' in ready
              ? say('manage.picture.heavy')
              : say('manage.picture.unreadable'),
        )
      }
      const answer = await replacePicture(password, item.key, ready.image, item.paths)
      if (!answer.ok) return fail(problemText(answer))
      setPictureDraft((now) => ({ ...now, [item.key]: answer.body.picture }))
    } finally {
      setMaking(null)
    }
  }

  const resetPicture = (key: string) => {
    setPictureProblem(null)
    setPictureDraft((now) => {
      const next = { ...now }
      if (livePictures[key]) next[key] = null
      else delete next[key]
      return next
    })
  }

  const reload = async () => {
    const answer = await readPublished(password)
    if (answer.ok) setPublished(answer.body)
  }

  const problemText = (answer: { reason: string; problem?: string }) =>
    answer.reason === 'wrong'
      ? say('manage.login.wrong')
      : answer.reason === 'network'
        ? say('manage.problem.network')
        : say('manage.problem.server', { problem: answer.problem ?? '' })

  const doPublish = async () => {
    if (busy || waiting === 0) return
    if (empty.length + textsEmpty.length > 0) return setNotice({ tone: 'bad', text: say('manage.bar.fix') })
    setBusy(true)
    setNotice(null)
    const texts = changes()
    // Machine-translated marks only for the names this round left alone.
    const translated = Object.fromEntries(Object.entries(layer?.translated ?? {}).filter(([key]) => texts[key] && !draft[key]))
    const sent = { ...enginePictures, ...pictures }
    const answer = await publish(password, { texts, translated, ...(Object.keys(sent).length > 0 ? { pictures: sent } : {}) } satisfies Pick<Layer, 'texts' | 'translated' | 'pictures'>)
    if (answer.ok) {
      await reload()
      setDraft({})
      setPictureDraft({})
      setNotice({ tone: 'good', text: say('manage.bar.published'), live: true })
    } else {
      setNotice({ tone: 'bad', text: problemText(answer) })
    }
    setBusy(false)
  }

  const doDiscard = () => {
    if (waiting > 0 && window.confirm(say('manage.bar.discard-confirm'))) {
      setDraft({})
      setPictureDraft({})
      setPictureProblem(null)
      setNotice(null)
    }
  }

  const doRestore = async (version: string) => {
    if (busy || !window.confirm(say('manage.versions.restore-confirm'))) return
    setBusy(true)
    setNotice(null)
    const answer = await restore(password, version)
    if (answer.ok) {
      await reload()
      setDraft({})
      setPictureDraft({})
      setNotice({ tone: 'good', text: say('manage.versions.restored'), live: true })
    } else {
      setNotice({ tone: 'bad', text: problemText(answer) })
    }
    setBusy(false)
  }

  const date = (iso: string) => new Intl.DateTimeFormat(own, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
  const navName = (each: Page) => say(`manage.nav.${each}`)
  const inSection = (section: Section) => list.filter((entry) => sectionOf(entry.kind) === section)
  const own_ = base?.[own] ?? {}
  const hoveredBuildings = useMemo(() => {
    if (!hover) return new Set<string>()
    if ('building' in hover) return new Set([hover.building])
    if ('buildingNamed' in hover) return new Set(list.filter((entry) => entry.kind === 'building' && value(entry.key, own) === hover.buildingNamed).map((entry) => entry.owner))
    return new Set<string>()
  }, [hover, list, draft, base]) // eslint-disable-line react-hooks/exhaustive-deps
  const lit = useMemo(
    () =>
      new Set(
        list
          .filter((entry) => (entry.kind === 'building' && hoveredBuildings.has(entry.owner)) || (entry.kind === 'place' && hover !== undefined && 'place' in hover && entry.owner === hover.place))
          .map((entry) => entry.key),
      ),
    [list, hover, hoveredBuildings],
  )
  // A building tapped on the map: its card pictures on the Galleries page.
  const chooseOnMap = useCallback(
    (on: Hover) => {
      if (!on || 'place' in on || 'panorama' in on) return
      const id = 'building' in on ? on.building : list.find((entry) => entry.kind === 'building' && value(entry.key, own) === on.buildingNamed)?.owner
      if (id) setGalleryFor(id)
    },
    [list, draft, base], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const pictureCount = (kind: PicturePage) => picturesPending.filter((key) => pictureKind(key) === kind).length
  const pictureTotal = (kind: PicturePage) => (kind === 'galleries' ? galleryKeys() : panoramaKeys()).size
  const liveVersion = published.versions.find((each) => each.id === published.current)
  const lead = page === 'overview' ? say('manage.overview.intro') : page === 'versions' ? say('manage.versions.intro') : say(`manage.section.${page}`)

  return (
    <div className="rhd">
      <aside className="rhd-side">
        <div className="rhd-side__brand">
          <img className="rhd-side__logo" src={logo} alt={say('app.shell.name')} />
          <p className="rhd-side__sub">{say('manage.brand.subtitle')}</p>
        </div>
        <nav className="rhd-nav" aria-label={say('manage.nav.label')}>
          <ul className="rhd-nav__list">
            {PAGES.map((each) => {
              const count =
                each === 'overview' || each === 'versions'
                  ? 0
                  : each === 'galleries' || each === 'panoramas'
                    ? pictureCount(each) + (each === 'panoramas' ? textsPending.length : 0)
                    : inSection(each).filter((entry) => pending.includes(entry)).length
              return (
                <li key={each}>
                  <button type="button" className="rhd-nav__item" aria-current={page === each ? 'page' : undefined} onClick={() => open(each)}>
                    <Icon name={each} />
                    <span className="rhd-nav__name">{navName(each)}</span>
                    {count > 0 ? (
                      <span className="rhd-count" aria-label={say('manage.bar.pending', { count })}>
                        {count}
                      </span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="rhd-side__foot">
          <a className="rhd-nav__item" href={LIVE_MAP_ADDRESS} target="_blank" rel="noopener">
            <Icon name="live" />
            <span className="rhd-nav__name">{say('manage.live.open')}</span>
          </a>
          <button type="button" className="rhd-nav__item" onClick={onSignOut}>
            <Icon name="out" />
            <span className="rhd-nav__name">{say('manage.nav.signout')}</span>
          </button>
        </div>
      </aside>

      <div className="rhd-body">
        <header className="rhd-head">
          <div className="rhd-head__titles">
            <h1 className="rhd-title">{navName(page)}</h1>
            <p className="rhd-muted">{lead}</p>
          </div>
          <div className="rhd-head__actions">
            <span className={`rhd-pill ${waiting > 0 ? 'rhd-pill--pending' : 'rhd-pill--clean'}`} aria-live="polite">
              {waiting > 0 ? say('manage.bar.pending', { count: waiting }) : say('manage.bar.clean')}
            </span>
            {waiting > 0 ? (
              <button className="rhd-button" type="button" onClick={doDiscard} disabled={busy}>
                {say('manage.bar.discard')}
              </button>
            ) : null}
            <button className="rhd-button rhd-button--primary" type="button" onClick={doPublish} disabled={busy || making !== null || waiting === 0}>
              {busy ? say('manage.bar.publishing') : say('manage.bar.publish')}
            </button>
          </div>
        </header>

        <div className="rhd-split">
          <main className="rhd-main">
            {notice ? (
              <div className={`rhd-notice rhd-notice--${notice.tone}`} role="status">
                <span>{notice.text}</span>
                {notice.live ? (
                  <a className="rhd-button rhd-button--small" href={LIVE_MAP_ADDRESS} target="_blank" rel="noopener">
                    {say('manage.live.check')}
                  </a>
                ) : null}
              </div>
            ) : null}

            {page === 'overview' ? (
              <>
                <div className="rhd-stats">
                  <div className="rhd-stat">
                    <span className="rhd-stat__label">{say('manage.overview.live')}</span>
                    <span className="rhd-stat__value rhd-stat__value--small">{liveVersion ? date(liveVersion.publishedAt) : say('manage.overview.never')}</span>
                  </div>
                  <div className="rhd-stat">
                    <span className="rhd-stat__label">{say('manage.overview.pending')}</span>
                    <span className="rhd-stat__value">{waiting}</span>
                  </div>
                  <div className="rhd-stat">
                    <span className="rhd-stat__label">{say('manage.overview.changed')}</span>
                    <span className="rhd-stat__value">{changed.length + textsChanged.length + Object.keys(pictures).length}</span>
                  </div>
                </div>
                <div className="rhd-cards">
                  {SECTIONS.map((section) => (
                    <button key={section} type="button" className="rhd-card" onClick={() => open(section)}>
                      <span className="rhd-card__icon">
                        <Icon name={section} />
                      </span>
                      <span className="rhd-card__text">
                        <span className="rhd-card__title">{navName(section)}</span>
                        <span className="rhd-muted">{say(`manage.section.${section}`)}</span>
                      </span>
                      <span className="rhd-card__foot">
                        <span>{say('manage.overview.count', { count: inSection(section).length })}</span>
                        <span className="rhd-card__open">{say('manage.overview.open')}</span>
                      </span>
                    </button>
                  ))}
                  {PICTURE_PAGES.map((kind) => (
                    <button key={kind} type="button" className="rhd-card" onClick={() => open(kind)}>
                      <span className="rhd-card__icon">
                        <Icon name={kind} />
                      </span>
                      <span className="rhd-card__text">
                        <span className="rhd-card__title">{navName(kind)}</span>
                        <span className="rhd-muted">{say(`manage.section.${kind}`)}</span>
                      </span>
                      <span className="rhd-card__foot">
                        <span>{say('manage.overview.pictures', { count: pictureTotal(kind) })}</span>
                        <span className="rhd-card__open">{say('manage.overview.open')}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </>
            ) : page === 'galleries' ? (
              <GalleriesPage
                say={say}
                current={pictures}
                isPending={(key) => key in pictureDraft}
                busy={making}
                problem={pictureProblem}
                onPick={pickPicture}
                onReset={resetPicture}
                name={(key) => value(key, own)}
                code={(id) => own_[`building.${id}.code`] ?? ''}
                lit={hoveredBuildings}
                chosen={galleryFor}
                onChoose={setGalleryFor}
              />
            ) : page === 'panoramas' ? (
              <PanoramasPage
                say={say}
                current={pictures}
                isPending={(key) => key in pictureDraft}
                busy={making}
                problem={pictureProblem}
                onPick={pickPicture}
                onReset={resetPicture}
                languages={languages}
                languageName={languageName}
                value={value}
                original={original}
                isTextPending={(key) => textsPending.includes(key)}
                isTextChanged={(key) => textsChanged.includes(key)}
                onWrite={write}
                onOriginal={toOriginal}
                lit={hover && 'panorama' in hover ? hover.panorama : undefined}
              />
            ) : page === 'versions' ? (
              published.versions.length === 0 ? (
                <p className="rhd-empty">{say('manage.versions.none')}</p>
              ) : (
                <ol className="rhd-list">
                  {published.versions.map((each) => {
                    const isLive = each.id === published.current
                    return (
                      <li key={each.id} className={`rhd-version${isLive ? ' rhd-version--live' : ''}`}>
                        <span className="rhd-version__mark" aria-hidden="true" />
                        <div className="rhd-version__text">
                          <p className="rhd-version__date">{date(each.publishedAt)}</p>
                          <p className="rhd-muted">{say('manage.versions.count', { count: each.texts })}</p>
                        </div>
                        {isLive ? (
                          <span className="rhd-pill rhd-pill--clean">{say('manage.versions.live')}</span>
                        ) : (
                          <button className="rhd-button rhd-button--small" type="button" onClick={() => doRestore(each.id)} disabled={busy}>
                            {say('manage.versions.restore')}
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ol>
              )
            ) : (
              <SectionPage
                entries={inSection(page)}
                languages={languages}
                say={say}
                search={search}
                onSearch={setSearch}
                value={value}
                original={original}
                isPending={(key) => pending.some((entry) => entry.key === key)}
                isChanged={(key) => changed.some((entry) => entry.key === key)}
                onWrite={write}
                onOriginal={toOriginal}
                words={own_}
                lit={lit}
              />
            )}
          </main>

          <MapPreview project={project} content={preview} panoramas={pictures} opens={OPENS[page]} say={say} onHover={pointAt} onChoose={chooseOnMap} />
        </div>
      </div>
    </div>
  )
}

/**
 * The map itself, beside the names, with every change typed so far on it. It
 * starts by itself and goes to the part of the map the page changes; after
 * that the client can move around it as a visitor does.
 */
interface MapPreviewProps {
  project: ProjectData
  content: ContentLayer
  /** The pictures as they would be published: the 360° views among them are swapped in here. */
  panoramas: Swaps
  opens: 'first' | 'last'
  say: Say
  onHover: (hover: Hover) => void
  /** A building or place tapped on the map. */
  onChoose: (on: Hover) => void
}

function MapPreview({ project, content, panoramas, opens, say, onHover, onChoose }: MapPreviewProps) {
  const composition = useMemo(
    () =>
      compose(project.defaultLocale, {
        ...project,
        content,
        ...(project.panoramaAssets ? { panoramaAssets: withSwappedPanoramas(project.panoramaAssets, panoramas) } : {}),
      }),
    [project, content, panoramas],
  )
  const frame = useRef<HTMLDivElement>(null)

  /*
   * What the pointer is on (2026-12-23), so the list lights the row it means: a
   * building's outline names it, its number and label carry its id, a place's pin
   * its id.
   */
  useEffect(() => {
    const element = frame.current
    if (!element) return
    const pointedAt = (event: Event): Hover => {
      const target = event.target instanceof Element ? event.target : null
      const building = target?.closest('[data-building]')?.getAttribute('data-building')
      // The masterplan's outlines (the map view's) and a still view's, each named by the building's name.
      const outline = target?.closest('.mapview__hotspot[aria-label], .stillview__hotspots polygon[aria-label]')?.getAttribute('aria-label')
      const place = target?.closest('.place-mark[data-member]')?.getAttribute('data-member')
      const panorama = target?.closest('[data-panorama]')?.getAttribute('data-panorama')
      return panorama ? { panorama } : building ? { building } : outline ? { buildingNamed: outline } : place ? { place } : undefined
    }
    const over = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') onHover(pointedAt(event))
    }
    const out = () => onHover(undefined)
    // Seen before the map acts on it, so the map's own handling cannot hide it.
    const tap = (event: MouseEvent) => onChoose(pointedAt(event))
    element.addEventListener('pointerover', over)
    element.addEventListener('pointerleave', out)
    element.addEventListener('click', tap, true)
    return () => {
      element.removeEventListener('pointerover', over)
      element.removeEventListener('pointerleave', out)
      element.removeEventListener('click', tap, true)
    }
  }, [onHover, onChoose])
  const rungs = composition.ladder
  const target = opens === 'last' ? rungs[rungs.length - 1]?.id : rungs[0]?.id
  const showing = useRef<string | undefined>(undefined)
  const wanted = useRef<string | undefined>(undefined)

  useEffect(() => watchAltitude((id) => (showing.current = id)), [])

  useEffect(() => {
    wanted.current = target
    const steer = () => {
      const { start, goTo } = mapMoves()
      // The intro's Start first: the map beside the names opens on the map, not on its welcome.
      if (start) return start()
      if (!goTo || !wanted.current) return
      if (showing.current === wanted.current) {
        wanted.current = undefined
        return
      }
      goTo(wanted.current)
    }
    steer()
    const stopMoves = watchMapMoves(steer)
    // Told again once the map lands, in case a move made while it was still flying was let go.
    const stopAltitude = watchAltitude(() => queueMicrotask(steer))
    return () => {
      stopMoves()
      stopAltitude()
    }
  }, [target])

  return (
    <section className="rhd-preview" aria-label={say('manage.map.label')}>
      <p className="rhd-preview__note">{say('manage.map.note')}</p>
      <div className="rhd-map" ref={frame}>
        {/* The visitors' map's look is written for #root (src/theme/red-hills.css). */}
        <div id="root" className="rhd-map__root">
          <App {...composition} />
        </div>
      </div>
    </section>
  )
}

interface SectionPageProps {
  entries: EditableText[]
  languages: readonly string[]
  say: Say
  search: string
  onSearch: (text: string) => void
  value: (key: string, tag: string) => string
  original: (key: string, tag: string) => string
  isPending: (key: string) => boolean
  isChanged: (key: string) => boolean
  onWrite: (key: string, tag: string, text: string) => void
  onOriginal: (key: string) => void
  words: Words
  /** The rows the pointer is on in the map. */
  lit: ReadonlySet<string>
}

function SectionPage({ entries, languages, say, search, onSearch, value, original, isPending, isChanged, onWrite, onOriginal, words, lit }: SectionPageProps) {
  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => showLit(listRef.current?.querySelector('.rhd-row--lit') ?? null), [lit])
  const needle = search.trim().toLocaleLowerCase()
  const shown = needle
    ? entries.filter((entry) => languages.some((tag) => value(entry.key, tag).toLocaleLowerCase().includes(needle) || original(entry.key, tag).toLocaleLowerCase().includes(needle)))
    : entries

  return (
    <>
      <input
        className="rhd-input rhd-search"
        type="search"
        placeholder={say('manage.search.label')}
        aria-label={say('manage.search.label')}
        value={search}
        onChange={(event) => onSearch(event.target.value)}
      />

      {shown.length === 0 ? <p className="rhd-empty">{say('manage.search.none')}</p> : null}

      <ul className="rhd-list" ref={listRef}>
        {shown.map((entry) => {
          const code = entry.kind === 'building' ? words[`building.${entry.owner}.code`] : undefined
          const pending = isPending(entry.key)
          const changed = isChanged(entry.key)
          return (
            <li key={entry.key} className={`rhd-row${pending ? ' rhd-row--pending' : ''}${lit.has(entry.key) ? ' rhd-row--lit' : ''}`}>
              <div className="rhd-row__head">
                <span className="rhd-tag">{say(kindKey(entry.kind))}</span>
                {code ? <span className="rhd-code">{code}</span> : null}
                {pending ? (
                  <span className="rhd-chip rhd-chip--pending">{say('manage.field.pending')}</span>
                ) : changed ? (
                  <span className="rhd-chip">{say('manage.field.changed')}</span>
                ) : null}
                {changed ? (
                  <button type="button" className="rhd-link" onClick={() => onOriginal(entry.key)}>
                    {say('manage.field.reset')}
                  </button>
                ) : null}
              </div>
              <div className="rhd-row__fields">
                {languages.map((tag) => {
                  const id = `rhd-${entry.key}-${tag}`
                  const text = value(entry.key, tag)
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
                        onChange={(event) => onWrite(entry.key, tag, event.target.value)}
                        aria-invalid={text.trim() === '' || undefined}
                      />
                      {text !== original(entry.key, tag) ? <span className="rhd-hint">{say('manage.field.original', { text: original(entry.key, tag) })}</span> : null}
                    </div>
                  )
                })}
              </div>
              {languages.some((tag) => value(entry.key, tag).trim() === '') ? <p className="rhd-problem">{say('manage.field.empty')}</p> : null}
            </li>
          )
        })}
      </ul>
    </>
  )
}
