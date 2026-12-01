/**
 * The sea under the visitor's finger (Nour, 2026-11-09): every press on a
 * button sends out water rings from the point pressed.
 *
 * One listener on the document, so no component has to know about it. The water
 * drop that used to sound with each press is gone (Nour, 2026-11-30: it felt like a
 * game); the intro's surf, behind the map's own sound control, is unchanged.
 *
 * No rings on a phone or under a finger (the user, 2026-12-01: "lma bados 3al shasha
 * by3ml bublle zar2a kda msh 3ayzha fel mobile version"): the web keeps them.
 */

const PHONE = window.matchMedia('(max-width: 40rem)')

function rings(x: number, y: number) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const ripple = document.createElement('span')
  ripple.className = 'rh-ripple'
  ripple.style.left = `${x}px`
  ripple.style.top = `${y}px`
  document.body.append(ripple)
  window.setTimeout(() => ripple.remove(), 1000)
}

export function startSea() {
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!(event.target instanceof Element)) return
      if (PHONE.matches || event.pointerType === 'touch') return
      const pressed = event.target.closest('button, a, [role="button"]')
      if (!pressed || pressed.matches(':disabled')) return
      rings(event.clientX, event.clientY)
    },
    { capture: true, passive: true },
  )
}
