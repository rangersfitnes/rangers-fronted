/** Efectos locales en /public/sounds (Mixkit, uso en producto). */

const SOUNDS = {
  enter: '/sounds/agenda-enter.mp3',
  success: '/sounds/agenda-success.mp3',
}

const VOLUMEN = {
  enter: 0.42,
  success: 0.58,
}

const cache = Object.create(null)

/** Llamar en el clic hacia la agenda (gesto del usuario → audio permitido). */
export function sonidoEntradaAgenda() {
  prepararAgendaAudio()
  playAgendaSound('enter')
}

function puedeReproducir() {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  return true
}

function obtenerAudio(kind) {
  const src = SOUNDS[kind]
  if (!src) return null
  if (!cache[kind]) {
    cache[kind] = new Audio(src)
    cache[kind].preload = 'auto'
  }
  return cache[kind]
}

export function prepararAgendaAudio() {
  if (!puedeReproducir()) return
  Object.keys(SOUNDS).forEach((kind) => {
    try {
      obtenerAudio(kind)?.load()
    } catch {
      /* ignore */
    }
  })
}

export function playAgendaSound(kind) {
  if (!puedeReproducir()) return
  const audio = obtenerAudio(kind)
  if (!audio) return

  const vol = VOLUMEN[kind] ?? 0.45
  try {
    audio.pause()
    audio.currentTime = 0
    audio.volume = vol
    const prom = audio.play()
    if (prom && typeof prom.catch === 'function') {
      prom.catch(() => {})
    }
  } catch {
    /* ignore */
  }
}