/* Opet QA's network simulator: written by map-qa-worker. Does nothing without a live session profile. */
'use strict'
const KEY = '/__opet-qa-profile'
let held
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
const store = () => caches.open('opet-qa')
async function live() {
  if (held === undefined) {
    try {
      const found = await (await store()).match(KEY)
      held = found ? await found.json() : null
    } catch (_) {
      held = null
    }
  }
  return held && held.expiresAt > Date.now() && held.profile ? held : null
}
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('message', (event) => {
  const said = event.data || {}
  if (said.type === 'qa-profile') {
    held = { profile: said.profile, expiresAt: Number(said.expiresAt) || 0, skip: Array.isArray(said.skip) ? said.skip : [], since: Date.now() }
    event.waitUntil(store().then((cache) => cache.put(KEY, new Response(JSON.stringify(held)))))
  } else if (said.type === 'qa-stop') {
    held = null
    event.waitUntil(store().then((cache) => cache.delete(KEY)))
  }
})
function dropping(session) {
  const drops = session.profile.drops
  if (!drops || !drops.enabled || !(drops.everySeconds > 0)) return false
  const into = ((Date.now() - session.since) / 1000) % drops.everySeconds
  return into >= drops.everySeconds - drops.durationSeconds
}
function paced(response, kbps) {
  if (!response.body || !(kbps > 0)) return response
  const reader = response.body.getReader()
  const body = new ReadableStream({
    async pull(controller) {
      const { done, value } = await reader.read()
      if (done) return controller.close()
      await wait((value.length * 8) / kbps)
      controller.enqueue(value)
    },
    cancel: (reason) => reader.cancel(reason),
  })
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers })
}
self.addEventListener('fetch', (event) => {
  const request = event.request
  // Known to have no live session: the request is the browser's, untouched. Not yet known (a worker just woken): looked up.
  if (held !== undefined && !(held && held.expiresAt > Date.now() && held.profile)) return
  event.respondWith(
    live().then(async (session) => {
      if (!session || session.skip.includes(new URL(request.url).origin)) return fetch(request)
      if (dropping(session)) return Response.error()
      await wait(session.profile.delayMs || 0)
      return paced(await fetch(request), session.profile.downKbps)
    }),
  )
})
