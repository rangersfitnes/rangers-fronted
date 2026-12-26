import { API_BASE_URL } from '../variables/api.jsx'
import { getUserToken } from './userService.js'
import { SEDE_HORARIOS } from './horariosService.js'

function authHeaders(includeJson = false) {
  const token = getUserToken()
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (includeJson) headers['Content-Type'] = 'application/json'
  return headers
}

async function parseResponse(response) {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const err = new Error(data.error || 'Error en la solicitud')
    err.code = data.code
    err.status = response.status
    throw err
  }
  return data
}

export async function obtenerAgendaClasesDia({
  sede = SEDE_HORARIOS,
  fecha,
  signal,
} = {}) {
  const params = new URLSearchParams({ sede })
  if (fecha) params.set('fecha', fecha)

  let response
  try {
    response = await fetch(`${API_BASE_URL}/api/agenda-clases?${params}`, {
      method: 'GET',
      headers: authHeaders(),
      signal,
    })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new Error('No se pudo conectar con el servidor')
  }

  const data = await parseResponse(response)
  return data
}

export async function obtenerMiElegibilidadAgenda({ sede = SEDE_HORARIOS, signal } = {}) {
  const token = getUserToken()
  if (!token) throw new Error('No hay sesión activa')

  const params = new URLSearchParams({ sede })
  let response
  try {
    response = await fetch(
      `${API_BASE_URL}/api/agenda-clases/mi-elegibilidad?${params}`,
      {
        method: 'GET',
        headers: authHeaders(),
        signal,
      },
    )
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new Error('No se pudo conectar con el servidor')
  }

  const data = await parseResponse(response)
  return data.elegibilidad
}

export async function agendarClaseGrupal({
  sede = SEDE_HORARIOS,
  fecha,
  claseId,
  cortesia = false,
}) {
  const token = getUserToken()
  if (!token) throw new Error('Inicia sesión para agendar')

  let response
  try {
    response = await fetch(`${API_BASE_URL}/api/agenda-clases`, {
      method: 'POST',
      headers: authHeaders(true),
      body: JSON.stringify({ sede, fecha, claseId, cortesia }),
    })
  } catch {
    throw new Error('No se pudo conectar con el servidor')
  }

  const data = await parseResponse(response)
  return data.reserva
}

export async function cancelarAgendaClase({
  sede = SEDE_HORARIOS,
  reservaId,
}) {
  const token = getUserToken()
  if (!token) throw new Error('Inicia sesión para cancelar')

  const params = new URLSearchParams({ sede })
  let response
  try {
    response = await fetch(
      `${API_BASE_URL}/api/agenda-clases/${encodeURIComponent(reservaId)}?${params}`,
      {
        method: 'DELETE',
        headers: authHeaders(),
      },
    )
  } catch {
    throw new Error('No se pudo conectar con el servidor')
  }

  return parseResponse(response)
}