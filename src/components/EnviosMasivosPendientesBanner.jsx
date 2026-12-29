import { useCallback, useEffect, useState } from 'react'
import {
  listarEnviosMasivosPendientesWhatsApp,
  reanudarEnvioMasivoWhatsApp,
  WHATSAPP_SESSION_CLOSED_CODE,
} from '../services/whatsappService.js'
import './EnviosMasivosPendientesBanner.css'

function etiquetaJob(item) {
  if (item.plantillaNombre) return item.plantillaNombre
  if (item.tipo) return `Envío (${item.tipo})`
  return `Job ${String(item.jobId).slice(0, 8)}…`
}

function formatearFecha(ms) {
  if (!ms) return null
  try {
    return new Date(ms).toLocaleString('es-CO', {
      dateStyle: 'short',
      timeStyle: 'short',
    })
  } catch {
    return null
  }
}

function EnviosMasivosPendientesBanner({
  whatsappConectado,
  onWhatsAppDesconectado,
  onVerProgreso,
  refreshToken = 0,
}) {
  const [pendientes, setPendientes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [reanudandoId, setReanudandoId] = useState(null)
  const [error, setError] = useState('')

  const cargar = useCallback(async ({ signal } = {}) => {
    try {
      const lista = await listarEnviosMasivosPendientesWhatsApp({ signal })
      if (!signal?.aborted) {
        setPendientes(lista)
        setError('')
      }
    } catch (err) {
      if (err?.name === 'AbortError') return
      if (!signal?.aborted) {
        setError(err.message || 'No se pudieron cargar envíos pendientes')
      }
    } finally {
      if (!signal?.aborted) setCargando(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setCargando(true)
    cargar({ signal: controller.signal })
    const intervalo = window.setInterval(() => {
      cargar({ signal: controller.signal })
    }, 8000)
    return () => {
      controller.abort()
      window.clearInterval(intervalo)
    }
  }, [cargar, refreshToken])

  const handleReanudar = async (jobId) => {
    if (!whatsappConectado) {
      onWhatsAppDesconectado?.()
      return
    }
    setError('')
    setReanudandoId(jobId)
    try {
      await reanudarEnvioMasivoWhatsApp(jobId)
      onVerProgreso?.(jobId)
      await cargar()
    } catch (err) {
      if (err.code === WHATSAPP_SESSION_CLOSED_CODE) {
        onWhatsAppDesconectado?.()
        return
      }
      setError(err.message || 'No se pudo reanudar el envío')
    } finally {
      setReanudandoId(null)
    }
  }

  if (cargando && pendientes.length === 0 && !error) {
    return null
  }

  if (!pendientes.length && !error) {
    return null
  }

  return (
    <div
      className="ag-envio-pendientes"
      role="region"
      aria-label="Envíos masivos de WhatsApp pendientes"
    >
      <div className="ag-envio-pendientes__head">
        <strong>Envíos masivos pausados</strong>
        <span className="ag-envio-pendientes__hint">
          Se detuvieron por desconexión de WhatsApp. Al reconectar puedes continuar con
          quienes no recibieron mensaje.
        </span>
      </div>

      {error ? <p className="ag-envio-pendientes__error">{error}</p> : null}

      <ul className="ag-envio-pendientes__list">
        {pendientes.map((item) => {
          const fecha = formatearFecha(item.actualizadoEn)
          const ocupado = reanudandoId === item.jobId
          return (
            <li key={item.jobId} className="ag-envio-pendientes__item">
              <div className="ag-envio-pendientes__meta">
                <span className="ag-envio-pendientes__titulo">
                  {etiquetaJob(item)}
                </span>
                <span className="ag-envio-pendientes__stats">
                  {item.enviados ?? 0} enviados ·{' '}
                  <strong>{item.pendientes ?? 0} pendientes</strong>
                  {item.total ? ` de ${item.total}` : ''}
                  {fecha ? ` · ${fecha}` : ''}
                </span>
              </div>
              <div className="ag-envio-pendientes__actions">
                <button
                  type="button"
                  className="ag-envio-pendientes__btn ag-envio-pendientes__btn--ghost"
                  onClick={() => onVerProgreso?.(item.jobId)}
                >
                  Ver progreso
                </button>
                <button
                  type="button"
                  className="ag-envio-pendientes__btn"
                  disabled={ocupado}
                  onClick={() => handleReanudar(item.jobId)}
                >
                  {ocupado ? 'Reanudando…' : 'Reanudar envío'}
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default EnviosMasivosPendientesBanner