import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App, EditVersion } from 'map-engine'
import './index.css'
import { compose, project } from './composition.ts'

/**
 * The edit version: the project's developer changes the map's texts in the
 * language they write, has the others translated by the project's AI, and
 * publishes — every version kept, any one restorable. Behind the password the
 * deployment holds as EDIT_PASSWORD.
 *
 * Draw the map here exactly as src/main.tsx draws it — a skin passed there is
 * passed to compose() here too — so the developer edits the map visitors see.
 */
const container = document.getElementById('root')

if (!container) throw new Error('Root container is missing from the document')

createRoot(container).render(
  <StrictMode>
    <EditVersion
      project={project}
      compose={(locale, data) => compose(locale, data)}
      renderMap={(composition, analytics) => <App {...composition} analytics={analytics} />}
      url="/api/edit"
    />
  </StrictMode>,
)
