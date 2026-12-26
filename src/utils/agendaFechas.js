const DIA_SEMANA_EN = {
  monday: 'lunes',
  tuesday: 'martes',
  wednesday: 'miercoles',
  thursday: 'jueves',
  friday: 'viernes',
  saturday: 'sabado',
  sunday: 'domingo',
}

export function hoyIsoColombia() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function sumarDiasIso(fechaIso, dias) {
  const [y, m, d] = fechaIso.split('-').map(Number)
  const utc = Date.UTC(y, m - 1, d) + Number(dias) * 86400000
  return new Date(utc).toISOString().slice(0, 10)
}

export function diaSemanaDesdeFechaIso(fechaIso) {
  const [y, m, d] = String(fechaIso || '').split('-').map(Number)
  if (!y || !m || !d) return null
  const en = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
  })
    .format(new Date(Date.UTC(y, m - 1, d, 12)))
    .toLowerCase()
  return DIA_SEMANA_EN[en] ?? null
}

const DIAS_HASTA_DOMINGO = {
  lunes: 6,
  martes: 5,
  miercoles: 4,
  jueves: 3,
  viernes: 2,
  sabado: 1,
  domingo: 0,
}

export function domingoSemanaIso(desdeIso = hoyIsoColombia()) {
  const dia = diaSemanaDesdeFechaIso(desdeIso)
  const offset = DIAS_HASTA_DOMINGO[dia] ?? 0
  return sumarDiasIso(desdeIso, offset)
}

export function fechasVentanaAgendaSemana(hoy = hoyIsoColombia()) {
  const max = domingoSemanaIso(hoy)
  const fechas = []
  for (let f = hoy; f <= max; f = sumarDiasIso(f, 1)) fechas.push(f)
  return { fechaHoy: hoy, fechaMax: max, fechas }
}

/** Próxima fecha (≥ hoy) que coincide con diaKey, hasta el domingo de la semana. */
export function proximaFechaParaDiaSemana(diaKey, {
  desdeIso = hoyIsoColombia(),
} = {}) {
  const clave = String(diaKey || '').trim().toLowerCase()
  if (!clave) return null
  const max = domingoSemanaIso(desdeIso)
  const maxDias = DIAS_HASTA_DOMINGO[diaSemanaDesdeFechaIso(desdeIso)] ?? 0
  for (let i = 0; i <= maxDias; i += 1) {
    const candidata = sumarDiasIso(desdeIso, i)
    if (candidata > max) return null
    if (diaSemanaDesdeFechaIso(candidata) === clave) return candidata
  }
  return null
}

export function linkAgendaClase({ fecha, claseId } = {}) {
  const params = new URLSearchParams()
  if (fecha) params.set('fecha', fecha)
  if (claseId) params.set('clase', claseId)
  const q = params.toString()
  return q ? `/clases/agenda?${q}` : '/clases/agenda'
}

export function formatearHora12(hora24) {
  const texto = String(hora24 || '').trim()
  if (!/^\d{2}:\d{2}$/.test(texto)) return null
  const [hStr, mStr] = texto.split(':')
  let h = Number(hStr)
  const periodo = h >= 12 ? 'p.m.' : 'a.m.'
  if (h === 0) h = 12
  else if (h > 12) h -= 12
  return `${h}:${mStr} ${periodo}`
}

/** Etiqueta compacta para chips (móvil). */
export function formatearHoraCorta(hora24) {
  const texto = String(hora24 || '').trim()
  if (!/^\d{2}:\d{2}$/.test(texto)) return null
  const [hStr, mStr] = texto.split(':')
  let h = Number(hStr)
  const suf = h >= 12 ? 'p' : 'a'
  if (h === 0) h = 12
  else if (h > 12) h -= 12
  const min = mStr === '00' ? '' : `:${mStr}`
  return `${h}${min}${suf}`
}

export function ordenarClasesPorHora(clases = []) {
  return [...clases].sort((a, b) => {
    const ha = a?.horaInicio || '99:99'
    const hb = b?.horaInicio || '99:99'
    return ha.localeCompare(hb)
  })
}

export function resumenHorariosDia(clases = []) {
  const lista = ordenarClasesPorHora(clases)
  if (!lista.length) {
    return { vacio: true, texto: 'Sin clases', horas: [], cantidad: 0 }
  }
  const conHora = lista.filter((c) => c.horaInicio)
  const horas = conHora.map((c) => formatearHoraCorta(c.horaInicio)).filter(Boolean)
  if (horas.length === 0) {
    return {
      vacio: false,
      texto: lista.length === 1 ? '1 clase' : `${lista.length} clases`,
      horas: [],
      cantidad: lista.length,
    }
  }
  return {
    vacio: false,
    texto: horas.join(' · '),
    horas,
    cantidad: lista.length,
  }
}