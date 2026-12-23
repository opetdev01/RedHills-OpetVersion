/**
 * The content dashboard's one server: the engine's `api/edit`, behind the
 * EDIT_PASSWORD the deployment holds. This page only asks; the server checks
 * the password and every text it is asked to publish.
 */

export interface Layer {
  v: 1
  publishedAt: string
  texts: Record<string, Record<string, string>>
  translated?: Record<string, string[]>
  pictures?: Record<string, unknown>
}

export interface Version {
  id: string
  publishedAt: string
  texts: number
}

export interface Published {
  versions: Version[]
  current: string | null
  layer: Layer | null
}

export type Answer<T> =
  | { ok: true; body: T }
  | { ok: false; reason: 'wrong' | 'shut' | 'network' | 'server'; problem?: string }

async function ask<T>(password: string, body: unknown): Promise<Answer<T>> {
  let response: Response
  try {
    response = await fetch('/api/edit', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-edit-password': encodeURIComponent(password) },
      body: JSON.stringify(body),
    })
  } catch {
    return { ok: false, reason: 'network' }
  }
  const answer: unknown = await response.json().catch(() => undefined)
  if (response.ok) return { ok: true, body: answer as T }
  const problem = typeof answer === 'object' && answer !== null && 'problem' in answer ? String((answer as { problem: unknown }).problem) : undefined
  if (response.status === 401) return { ok: false, reason: 'wrong' }
  if (response.status === 503 && typeof answer === 'object' && answer !== null && (answer as { reason?: unknown }).reason === 'shut') return { ok: false, reason: 'shut' }
  // The edit address not set up: the middleware answers the page, and nothing behind it.
  if (response.status === 404 && !problem) return { ok: false, reason: 'shut' }
  return { ok: false, reason: 'server', ...(problem ? { problem } : {}) }
}

export const readPublished = (password: string) => ask<Published>(password, { action: 'versions' })

export const publish = (password: string, layer: Pick<Layer, 'texts' | 'translated' | 'pictures'>) =>
  ask<{ version: Version }>(password, {
    action: 'publish',
    texts: layer.texts,
    ...(layer.translated && Object.keys(layer.translated).length > 0 ? { translated: layer.translated } : {}),
    ...(layer.pictures && Object.keys(layer.pictures).length > 0 ? { pictures: layer.pictures } : {}),
  })

export const restore = (password: string, version: string) => ask<{ version: string; layer: Layer }>(password, { action: 'restore', version })

/**
 * A replacement for one of this project's own pictures (src/site-pictures.ts),
 * made and kept by the server; nothing changes for visitors until a publish
 * carries it. A gallery picture names the copies it replaces.
 */
export const replacePicture = (password: string, key: string, image: string, paths?: { desktop: string; phone?: string }) =>
  ask<{ picture: import('../site-pictures.ts').SwappedPicture }>(password, { action: 'site-picture', key, image, ...(paths ? { paths } : {}) })
