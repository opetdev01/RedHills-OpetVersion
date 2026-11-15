import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { applyDocumentLocale, createLanguageChoice, Dashboard, loadLanguage, readPublished } from 'map-engine'
import './index.css'
import { compose, project } from './composition.ts'

/**
 * The client's dashboard: what visitors did and what sold, from the nightly
 * summaries, behind the password the deployment holds as DASHBOARD_PASSWORD.
 *
 * Composed like the map, so it shows the map's own names for buildings, views
 * and layers, in the project's own words — and dressed in the map's own look,
 * read off its altitude ladder. Compose it exactly as src/main.tsx does: a
 * skin passed there must be passed here too, or the dashboard reads the
 * engine's default controls instead of the project's. index.css is loaded for
 * the fonts those controls are set in.
 */
const container = document.getElementById('root')

if (!container) throw new Error('Root container is missing from the document')

/* The visitor's language, chosen and loaded as on the map, and switched from the dashboard's own control. */
const offered = compose()
const language = createLanguageChoice(offered.languages, offered.project.defaultLocale)
// With the developer's published edits, so the dashboard names things as the map does (2026-10-18).
const [first, published] = await Promise.all([loadLanguage(project, language.current).catch(() => undefined), readPublished('/api/content')])
const withEdits = <T extends object>(data: T): T => (published ? { ...data, content: published } : data)
let composition = first ? compose(language.current, withEdits(first)) : compose()

applyDocumentLocale(document, composition.catalogue)

const root = createRoot(container)
const draw = () =>
  root.render(
    <StrictMode>
      <Dashboard composition={composition} url="/api/dashboard" language={language} />
    </StrictMode>,
  )

language.subscribe(() => {
  const chosen = language.current
  void loadLanguage(project, chosen).then((ready) => {
    if (language.current !== chosen) return
    composition = compose(chosen, withEdits(ready))
    applyDocumentLocale(document, composition.catalogue)
    draw()
  })
})

draw()
