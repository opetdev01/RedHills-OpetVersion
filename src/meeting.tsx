import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { applyDocumentLocale, createLanguageChoice, inTheCall, loadLanguage, MeetingPage } from 'map-engine'
import './index.css'
import { compose, project } from './composition.ts'
import { startMapBehaviours } from './map-behaviours.ts'
// In a call this page is also the map both sides look at, in a frame of itself: it wears the map's own look.
import './theme/red-hills.css'
import './ui/Chat.css'
import './ui/motion.css'

/**
 * A visitor’s own meeting, at the link they were given when they booked it.
 *
 * The map shown in its video call is handed no availability, as the visitors' map is
 * not (the client, 2026-12-14): nobody in a call is shown what is for sale.
 */
if (inTheCall()) {
  document.documentElement.dataset['call'] = ''
  startMapBehaviours()
}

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
      <MeetingPage composition={composition} language={language} />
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
