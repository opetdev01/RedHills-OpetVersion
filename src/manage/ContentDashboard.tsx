import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { loadLanguage } from 'map-engine'
import type { ProjectData } from 'map-engine/core'
import { editableList, kindKey, sectionOf, SECTIONS, type EditableText, type Section } from './sections.ts'
import { publish, readPublished, restore, type Layer, type Published } from './server.ts'
import './manage.css'

/**
 * The client's content dashboard (2026-12-23): the names visitors read on the
 * map, in sections, each in every language the map speaks, published with one
 * button and every published version kept. In the map's own look, plain enough
 * that nobody needs telling how it works.
 *
 * Every word on it is the project's catalogue's (`manage.*`); every name it
 * offers is one the engine lets a client change (`sections.ts`), and the
 * server checks each again before it publishes.
 */

type Words = Readonly<Record<string, string>>
type Texts = Record<string, Record<string, string>>
type Page = 'overview' | Section | 'versions'

const PAGES: readonly Page[] = ['overview', ...SECTIONS, 'versions']

/** A word from the catalogue, its `{name}` places filled. */
function sayer(words: Words) {
  return (key: string, values: Readonly<Record<string, string | number>> = {}) =>
    (words[key] ?? key).replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole))
}

/** A language's name in itself: English, Deutsch. */
const languageName = (tag: string) => {
  const name = new Intl.DisplayNames([tag], { type: 'language' }).of(tag) ?? tag
  return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1)
}

export function ContentDashboard({ project }: { project: ProjectData }) {
  const own = project.defaultLocale
  const words = project.catalogues[own] as Words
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

function SignIn({ say, onIn }: { say: ReturnType<typeof sayer>; onIn: (password: string, published: Published) => void }) {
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
    <main className="rhd rhd--signin">
      <form className="rhd-signin" onSubmit={submit}>
        <p className="rhd-brand">
          <span className="rhd-brand__name">{say('app.shell.name')}</span>
          <span className="rhd-brand__sub">{say('manage.brand.subtitle')}</span>
        </p>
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
    </main>
  )
}

interface WorkspaceProps {
  project: ProjectData
  say: ReturnType<typeof sayer>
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
  const [notice, setNotice] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null)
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

  // Leaving with changes not published asks first.
  useEffect(() => {
    if (pending.length === 0) return
    const stay = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', stay)
    return () => window.removeEventListener('beforeunload', stay)
  }, [pending.length])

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

  const reload = async () => {
    const answer = await readPublished(password)
    if (answer.ok) setPublished(answer.body)
    return answer.ok
  }

  const problemText = (answer: { reason: string; problem?: string }) =>
    answer.reason === 'wrong'
      ? say('manage.login.wrong')
      : answer.reason === 'network'
        ? say('manage.problem.network')
        : say('manage.problem.server', { problem: answer.problem ?? '' })

  const doPublish = async () => {
    if (busy || pending.length === 0) return
    if (empty.length > 0) return setNotice({ tone: 'bad', text: say('manage.bar.fix') })
    setBusy(true)
    setNotice(null)
    // The whole set of changes from the original: what was live, with this round's changes over it.
    const texts: Texts = {}
    for (const entry of list) {
      if (differs(entry.key, original)) texts[entry.key] = Object.fromEntries(languages.map((tag) => [tag, value(entry.key, tag).trim()]))
    }
    // Machine-translated marks only for the names this round left alone.
    const translated = Object.fromEntries(Object.entries(layer?.translated ?? {}).filter(([key]) => texts[key] && !draft[key]))
    const answer = await publish(password, { texts, translated, ...(layer?.pictures ? { pictures: layer.pictures } : {}) } satisfies Pick<Layer, 'texts' | 'translated' | 'pictures'>)
    if (answer.ok) {
      await reload()
      setDraft({})
      setNotice({ tone: 'good', text: say('manage.bar.published') })
    } else {
      setNotice({ tone: 'bad', text: problemText(answer) })
    }
    setBusy(false)
  }

  const doDiscard = () => {
    if (pending.length > 0 && window.confirm(say('manage.bar.discard-confirm'))) {
      setDraft({})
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
      setNotice({ tone: 'good', text: say('manage.versions.restored') })
    } else {
      setNotice({ tone: 'bad', text: problemText(answer) })
    }
    setBusy(false)
  }

  const date = (iso: string) => new Intl.DateTimeFormat(own, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
  const navName = (each: Page) => say(`manage.nav.${each}`)
  const inSection = (section: Section) => list.filter((entry) => sectionOf(entry.kind) === section)
  const liveVersion = published.versions.find((each) => each.id === published.current)

  return (
    <div className="rhd">
      <header className="rhd-top">
        <p className="rhd-brand">
          <span className="rhd-brand__name">{say('app.shell.name')}</span>
          <span className="rhd-brand__sub">{say('manage.brand.subtitle')}</span>
        </p>
        <div className="rhd-top__actions">
          <span className={`rhd-pill ${pending.length > 0 ? 'rhd-pill--pending' : 'rhd-pill--clean'}`} aria-live="polite">
            {pending.length > 0 ? say('manage.bar.pending', { count: pending.length }) : say('manage.bar.clean')}
          </span>
          {pending.length > 0 ? (
            <button className="rhd-button" type="button" onClick={doDiscard} disabled={busy}>
              {say('manage.bar.discard')}
            </button>
          ) : null}
          <button className="rhd-button rhd-button--primary" type="button" onClick={doPublish} disabled={busy || pending.length === 0}>
            {busy ? say('manage.bar.publishing') : say('manage.bar.publish')}
          </button>
        </div>
      </header>

      <nav className="rhd-nav" aria-label={say('manage.nav.label')}>
        <ul className="rhd-nav__list">
          {PAGES.map((each) => {
            const count = each === 'overview' || each === 'versions' ? 0 : inSection(each).filter((entry) => pending.includes(entry)).length
            return (
              <li key={each}>
                <button
                  type="button"
                  className="rhd-nav__item"
                  aria-current={page === each ? 'page' : undefined}
                  onClick={() => open(each)}
                >
                  <span>{navName(each)}</span>
                  {count > 0 ? <span className="rhd-dot" aria-label={say('manage.bar.pending', { count })} /> : null}
                </button>
              </li>
            )
          })}
        </ul>
        <button type="button" className="rhd-nav__item rhd-nav__out" onClick={onSignOut}>
          {say('manage.nav.signout')}
        </button>
      </nav>

      <main className="rhd-main">
        {notice ? (
          <p className={`rhd-notice rhd-notice--${notice.tone}`} role="status">
            {notice.text}
          </p>
        ) : null}

        {page === 'overview' ? (
          <section className="rhd-page">
            <h1 className="rhd-title">{navName('overview')}</h1>
            <p className="rhd-muted rhd-lead">{say('manage.overview.intro')}</p>
            <div className="rhd-stats">
              <div className="rhd-stat">
                <span className="rhd-stat__label">{say('manage.overview.live')}</span>
                <span className="rhd-stat__value">{liveVersion ? date(liveVersion.publishedAt) : say('manage.overview.never')}</span>
              </div>
              <div className="rhd-stat">
                <span className="rhd-stat__label">{say('manage.overview.pending')}</span>
                <span className="rhd-stat__value">{pending.length}</span>
              </div>
              <div className="rhd-stat">
                <span className="rhd-stat__label">{say('manage.overview.changed')}</span>
                <span className="rhd-stat__value">{changed.length}</span>
              </div>
            </div>
            <div className="rhd-cards">
              {SECTIONS.map((section) => (
                <button key={section} type="button" className="rhd-card" onClick={() => open(section)}>
                  <span className="rhd-card__title">{navName(section)}</span>
                  <span className="rhd-muted">{say(`manage.section.${section}`)}</span>
                  <span className="rhd-card__foot">
                    <span>{say('manage.overview.count', { count: inSection(section).length })}</span>
                    <span className="rhd-card__open">{say('manage.overview.open')}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : page === 'versions' ? (
          <section className="rhd-page">
            <h1 className="rhd-title">{navName('versions')}</h1>
            <p className="rhd-muted rhd-lead">{say('manage.versions.intro')}</p>
            {published.versions.length === 0 ? (
              <p className="rhd-empty">{say('manage.versions.none')}</p>
            ) : (
              <ol className="rhd-versions">
                {published.versions.map((each) => {
                  const isLive = each.id === published.current
                  return (
                    <li key={each.id} className={`rhd-version${isLive ? ' rhd-version--live' : ''}`}>
                      <div>
                        <p className="rhd-version__date">{date(each.publishedAt)}</p>
                        <p className="rhd-muted">{say('manage.versions.count', { count: each.texts })}</p>
                      </div>
                      {isLive ? (
                        <span className="rhd-pill rhd-pill--clean">{say('manage.versions.live')}</span>
                      ) : (
                        <button className="rhd-button" type="button" onClick={() => doRestore(each.id)} disabled={busy}>
                          {say('manage.versions.restore')}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        ) : (
          <SectionPage
            section={page}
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
            words={base?.[own] ?? {}}
          />
        )}
      </main>
    </div>
  )
}

interface SectionPageProps {
  section: Section
  entries: EditableText[]
  languages: readonly string[]
  say: ReturnType<typeof sayer>
  search: string
  onSearch: (text: string) => void
  value: (key: string, tag: string) => string
  original: (key: string, tag: string) => string
  isPending: (key: string) => boolean
  isChanged: (key: string) => boolean
  onWrite: (key: string, tag: string, text: string) => void
  onOriginal: (key: string) => void
  words: Words
}

function SectionPage({ section, entries, languages, say, search, onSearch, value, original, isPending, isChanged, onWrite, onOriginal, words }: SectionPageProps) {
  const needle = search.trim().toLocaleLowerCase()
  const shown = needle
    ? entries.filter((entry) => languages.some((tag) => value(entry.key, tag).toLocaleLowerCase().includes(needle) || original(entry.key, tag).toLocaleLowerCase().includes(needle)))
    : entries

  return (
    <section className="rhd-page">
      <div className="rhd-page__head">
        <div>
          <h1 className="rhd-title">{say(`manage.nav.${section}`)}</h1>
          <p className="rhd-muted">{say(`manage.section.${section}`)}</p>
        </div>
        <input
          className="rhd-input rhd-search"
          type="search"
          placeholder={say('manage.search.label')}
          aria-label={say('manage.search.label')}
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
      </div>

      {shown.length === 0 ? <p className="rhd-empty">{say('manage.search.none')}</p> : null}

      <ul className="rhd-rows">
        {shown.map((entry) => {
          const code = entry.kind === 'building' ? words[`building.${entry.owner}.code`] : undefined
          const pending = isPending(entry.key)
          const changed = isChanged(entry.key)
          return (
            <li key={entry.key} className={`rhd-row${pending ? ' rhd-row--pending' : ''}`}>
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
    </section>
  )
}
