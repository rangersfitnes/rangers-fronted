export const CATEGORIAS_ATLETA = Object.freeze([
  'iniciante',
  'comando',
  'experto',
  'elite',
])

export const CATEGORIA_ATLETA_OPCIONES = Object.freeze([
  { value: '', label: 'Sin asignar' },
  { value: 'iniciante', label: 'Iniciante' },
  { value: 'comando', label: 'Comando' },
  { value: 'experto', label: 'Experto' },
  { value: 'elite', label: 'Élite' },
])

const ETIQUETAS = Object.freeze({
  iniciante: 'Iniciante',
  comando: 'Comando',
  experto: 'Experto',
  elite: 'Élite',
})

export function normalizarCategoriaAtleta(valor) {
  if (valor === null || valor === undefined || valor === '') return null
  const limpio = String(valor).trim().toLowerCase()
  const sinTilde = limpio.normalize('NFD').replace(/\p{M}/gu, '')
  if (CATEGORIAS_ATLETA.includes(limpio)) return limpio
  if (sinTilde === 'elite') return 'elite'
  return null
}

export function etiquetaCategoriaAtleta(categoria) {
  const key = normalizarCategoriaAtleta(categoria)
  return key ? ETIQUETAS[key] : null
}

/** Servidos desde public/categorias (fuentes HD en assets/categorias/). */
const ESCUDOS_CATEGORIA = Object.freeze({
  iniciante: '/categorias/escudo-iniciante.png',
  comando: '/categorias/escudo-comando.png',
  experto: '/categorias/escudo-experto.png',
  elite: '/categorias/escudo-elite.png',
})

export function escudoCategoriaSrc(categoria) {
  const key = normalizarCategoriaAtleta(categoria)
  return key ? ESCUDOS_CATEGORIA[key] : null
}