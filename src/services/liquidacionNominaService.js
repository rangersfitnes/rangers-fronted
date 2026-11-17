import { API_BASE_URL } from '../variables/api.jsx'
import { requerirAdminToken } from './authService.js'

async function parseJsonResponse(response, fallbackError) {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || fallbackError)
  }
  return data
}

async function authHeaders() {
  const token = await requerirAdminToken()
  return { Authorization: `Bearer ${token}` }
}

export async function obtenerEstadoLiquidacionColaboradores({
  fechaLiquidacion,
} = {}) {
  const params = new URLSearchParams()
  if (fechaLiquidacion) params.set('fechaLiquidacion', fechaLiquidacion)
  const query = params.toString()
  let response
  try {
    response = await fetch(
      `${API_BASE_URL}/api/nominas/liquidaciones/colaboradores${query ? `?${query}` : ''}`,
      {
        method: 'GET',
        headers: await authHeaders(),
      },
    )
  } catch {
    throw new Error('No se pudo conectar con el servidor')
  }

  const data = await parseJsonResponse(
    response,
    'No se pudo cargar el estado de liquidación',
  )
  return data.estado
}

export async function obtenerPreviewColaborador({
  colaboradorUid,
  fechaLiquidacion,
}) {
  const params = new URLSearchParams({ colaboradorUid })
  if (fechaLiquidacion) params.set('fechaLiquidacion', fechaLiquidacion)
  let response
  try {
    response = await fetch(
      `${API_BASE_URL}/api/nominas/liquidaciones/colaborador/preview?${params}`,
      {
        method: 'GET',
        headers: await authHeaders(),
      },
    )
  } catch {
    throw new Error('No se pudo conectar con el servidor')
  }

  const data = await parseJsonResponse(
    response,
    'No se pudo obtener el detalle de liquidación',
  )
  return data.preview
}

export async function ejecutarLiquidacionColaborador({
  colaboradorUid,
  fechaLiquidacion,
  presupuestoExterno = false,
  montoPresupuestoExterno = 0,
  cargoAdicional = 0,
  cargoAdicionalConcepto = 'Cargo adicional',
  origenesPresupuesto = null,
}) {
  let response
  try {
    response = await fetch(
      `${API_BASE_URL}/api/nominas/liquidaciones/colaborador`,
      {
        method: 'POST',
        headers: {
          ...(await authHeaders()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          colaboradorUid,
          fechaLiquidacion: fechaLiquidacion || undefined,
          presupuestoExterno: Boolean(presupuestoExterno),
          montoPresupuestoExterno: Math.round(Number(montoPresupuestoExterno) || 0),
          cargoAdicional,
          cargoAdicionalConcepto,
          origenesPresupuesto,
        }),
      },
    )
  } catch {
    throw new Error('No se pudo conectar con el servidor')
  }

  const data = await parseJsonResponse(
    response,
    'No se pudo ejecutar la liquidación',
  )
  return data
}

export async function actualizarPresupuestoExternoLiquidacion({
  liquidacionId,
  presupuestoExterno,
}) {
  let response
  try {
    response = await fetch(
      `${API_BASE_URL}/api/nominas/liquidaciones/${encodeURIComponent(liquidacionId)}/presupuesto-externo`,
      {
        method: 'PATCH',
        headers: {
          ...(await authHeaders()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ presupuestoExterno: Boolean(presupuestoExterno) }),
      },
    )
  } catch {
    throw new Error('No se pudo conectar con el servidor')
  }

  const data = await parseJsonResponse(
    response,
    'No se pudo actualizar la liquidación',
  )
  return data
}

export async function revertirLiquidacionColaborador({
  colaboradorUid,
  liquidacionId,
}) {
  let response
  try {
    response = await fetch(
      `${API_BASE_URL}/api/nominas/liquidaciones/colaborador/revertir`,
      {
        method: 'POST',
        headers: {
          ...(await authHeaders()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ colaboradorUid, liquidacionId }),
      },
    )
  } catch {
    throw new Error('No se pudo conectar con el servidor')
  }

  const data = await parseJsonResponse(
    response,
    'No se pudo revertir la liquidación',
  )
  return data
}

export async function obtenerLiquidacionesNomina() {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/api/nominas/liquidaciones`, {
      method: 'GET',
      headers: await authHeaders(),
    })
  } catch {
    throw new Error('No se pudo conectar con el servidor')
  }

  const data = await parseJsonResponse(
    response,
    'No se pudieron cargar las liquidaciones',
  )
  return data.liquidaciones ?? []
}

export async function obtenerHistorialLiquidacionesColaborador({ colaboradorUid }) {
  let response
  try {
    response = await fetch(
      `${API_BASE_URL}/api/nominas/liquidaciones/colaborador/${encodeURIComponent(colaboradorUid)}/historial`,
      {
        method: 'GET',
        headers: await authHeaders(),
      },
    )
  } catch {
    throw new Error('No se pudo conectar con el servidor')
  }

  const data = await parseJsonResponse(
    response,
    'No se pudo cargar el historial de liquidaciones',
  )
  return data.historial ?? []
}

export async function obtenerDesprendibleNomina({
  liquidacionId,
  colaboradorUid,
}) {
  let response
  try {
    response = await fetch(
      `${API_BASE_URL}/api/nominas/liquidaciones/${encodeURIComponent(liquidacionId)}/desprendibles/${encodeURIComponent(colaboradorUid)}`,
      {
        method: 'GET',
        headers: await authHeaders(),
      },
    )
  } catch {
    throw new Error('No se pudo conectar con el servidor')
  }

  const data = await parseJsonResponse(
    response,
    'No se pudo cargar el desprendible de nómina',
  )
  return data.desprendible
}
