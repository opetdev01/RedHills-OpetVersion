import { next, rewrite } from '@vercel/functions'
import { SITE_PATHS, siteRoute } from 'map-engine/api/edit-host'

/**
 * The client's dashboard, and the developer's edit version (2026-10-18), each
 * at an address of its own, apart from the map's.
 *
 * Add each address as another domain on this Vercel project (for example
 * dashboard.your-project.com and edit.your-project.com) and set them here:
 *
 * | Variable | What |
 * | --- | --- |
 * | `DASHBOARD_HOST` | the dashboard's own address. Unset, the dashboard answers nowhere |
 * | `EDIT_HOST` | the edit version's own address. Unset, the edit version answers nowhere |
 *
 * At each address, / shows that page. At the map's address, nothing of either
 * answers. Runs only on the few paths that need it, so the map's tiles,
 * pictures and films never pass through it.
 */
export const config = { matcher: ['/', '/index.html', '/dashboard', '/dashboard.html', '/api/dashboard', '/meetings', '/meetings.html', '/leads', '/leads.html', '/edit', '/edit.html', '/api/edit'] }

export default function middleware(request: Request): Response {
  // Written out above because Vercel reads the matcher without running this file; these must agree.
  if (!(SITE_PATHS as readonly string[]).includes(new URL(request.url).pathname)) return next()

  const route = siteRoute(request.url, request.headers.get('host'), { dashboard: process.env['DASHBOARD_HOST'], edit: process.env['EDIT_HOST'] })

  if (route.kind === 'rewrite') return rewrite(new URL(route.path, request.url))
  if (route.kind === 'refuse') return new Response('Not found', { status: 404 })
  return next()
}
