import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { applyDocumentLocale, createLanguageChoice, loadLanguage, MeetingsTeam } from 'map-engine'
import './index.css'
import { compose, project } from './composition.ts'

/** The sales team’s meetings, at /meetings on the dashboard’s address, behind MEETINGS_PASSWORD. */
const container = document.getElementById('root')

if (!container) throw new Error('Root container is missing from the document')

/* The reader's language, chosen and loaded as on the map, and switched from the page's own control. */
const offered = compose()
const language = createLanguageChoice(offered.languages, offered.project.defaultLocale)
const first = await loadLanguage(project, language.current).catch(() => undefined)
let composition = first ? compose(language.current, first) : offered

applyDocumentLocale(document, composition.catalogue)

const root = createRoot(container)
const draw = () =>
  root.render(
    <StrictMode>
      <MeetingsTeam composition={composition} language={language} />
    </StrictMode>,
  )

language.subscribe(() => {
  const chosen = language.current
  void loadLanguage(project, chosen).then((ready) => {
    if (language.current !== chosen) return
    composition = compose(chosen, ready)
    applyDocumentLocale(document, composition.catalogue)
    draw()
  })
})

draw()
