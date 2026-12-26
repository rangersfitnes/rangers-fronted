import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useToast } from './Toast.jsx'
import LoadingOverlay from './LoadingOverlay.jsx'
import { useUsuario } from '../contexts/UsuarioContext.jsx'
import { esUsuarioCliente } from '../utils/usuarioRol.js'
import {
  agendarClaseGrupal,
  cancelarAgendaClase,
  obtenerAgendaClasesDia,
  obtenerMiElegibilidadAgenda,
} from '../services/agendaClasesService.js'
import './AgendaClasesPanel.css'

const DIAS_ADELANTE = 14

function hoyIsoColombia() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function sumarDiasIso(fechaIso, dias) {
  const [y, m, d] = fechaIso.split('-').map(Number)
  const utc = Date.UTC(y, m - 1, d) + dias * 86400000
  return new Date(utc).toISOString().slice(0, 10)
}

function etiquetaDiaCorto(fechaIso, hoy) {
  if (fechaIso === hoy) return 'Hoy'
  const [y, m, d] = fechaIso.split('-').map(Number)
  const fecha = new Date(Date.UTC(y, m - 1, d, 12))
  return fecha.toLocaleDateString('es-CO', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

function formatearHora12(hora24) {
  if (!hora24 || !/^\d{2}:\d{2}$/.test(hora24)) return null
  const [hStr, mStr] = hora24.split(':')
  let h = Number(hStr)
  const periodo = h >= 12 ? 'p.m.' : 'a.m.'
  if (h === 0) h = 12
  else if (h > 12) h -= 12
  return `${h}:${mStr} ${periodo}`
}

function inicialesNombre(nombre) {
  const partes = String(nombre || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!partes.length) return '?'
  return partes
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
}

function AgendaClasesPanel() {
  const toast = useToast()
  const navigate = useNavigate()
  const { usuario } = useUsuario()
  const esAtleta = esUsuarioCliente(usuario)

  const hoy = useMemo(() => hoyIsoColombia(), [])
  const fechasDisponibles = useMemo(() => {
    return Array.from({ length: DIAS_ADELANTE + 1 }, (_, i) => sumarDiasIso(hoy, i))
  }, [hoy])

  const [fecha, setFecha] = useState(hoy)
  const [agenda, setAgenda] = useState(null)
  const [elegibilidad, setElegibilidad] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [accionId, setAccionId] = useState(null)

  const cargar = useCallback(async (signal) => {
    setCargando(true)
    try {
      const promesas = [obtenerAgendaClasesDia({ fecha, signal })]
      if (esAtleta) {
        promesas.push(obtenerMiElegibilidadAgenda({ signal }))
      }
      const [dataAgenda, eleg] = await Promise.all(promesas)
      setAgenda(dataAgenda)
      setElegibilidad(eleg || null)
    } catch (err) {
      if (err?.name === 'AbortError') return
      toast.error(err.message || 'No se pudo cargar la agenda')
      setAgenda(null)
    } finally {
      if (!signal?.aborted) setCargando(false)
    }
  }, [fecha, esAtleta, toast])

  useEffect(() => {
    const controller = new AbortController()
    cargar(controller.signal)
    return () => controller.abort()
  }, [cargar])

  const irLogin = () => {
    navigate('/login', { state: { redirectTo: '/clases/agenda' } })
  }

  const handleAgendar = async (claseId, usarCortesia = false) => {
    if (!esAtleta) {
      irLogin()
      return
    }
    setAccionId(claseId)
    try {
      await agendarClaseGrupal({ fecha, claseId, cortesia: usarCortesia })
      toast.success(
        usarCortesia || !elegibilidad?.tienePlan
          ? 'Clase de cortesía agendada. ¡Te esperamos!'
          : 'Asistencia agendada',
      )
      const controller = new AbortController()
      await cargar(controller.signal)
    } catch (err) {
      if (err.code === 'REQUIERE_PLAN') {
        toast.error(err.message)
      } else {
        toast.error(err.message || 'No se pudo agendar')
      }
    } finally {
      setAccionId(null)
    }
  }

  const handleCancelar = async (reservaId) => {
    setAccionId(reservaId)
    try {
      await cancelarAgendaClase({ reservaId })
      toast.success('Reserva cancelada')
      const controller = new AbortController()
      await cargar(controller.signal)
    } catch (err) {
      toast.error(err.message || 'No se pudo cancelar')
    } finally {
      setAccionId(null)
    }
  }

  const clases = agenda?.clases ?? []

  return (
    <div className="agenda-clases">
      <header className="agenda-clases__intro">
        <h2 className="agenda-clases__title">Agendar asistencia</h2>
        <p className="agenda-clases__lead">
          Elige la clase grupal del día. Todos pueden ver quién ya confirmó asistencia.
        </p>
      </header>

      {!esAtleta ? (
        <div className="agenda-clases__banner agenda-clases__banner--guest">
          <p>
            <strong>¿Primera vez?</strong>
            {' '}
            Crea tu cuenta y agenda una
            {' '}
            <strong>clase de cortesía gratis</strong>
            . Si ya la usaste, elige un plan para seguir reservando.
          </p>
          <div className="agenda-clases__banner-actions">
            <button type="button" className="agenda-clases__btn agenda-clases__btn--primary" onClick={irLogin}>
              Iniciar sesión / Registrarme
            </button>
            <Link className="agenda-clases__btn agenda-clases__btn--ghost" to="/planes">
              Ver planes
            </Link>
          </div>
        </div>
      ) : null}

      {esAtleta && elegibilidad ? (
        <div
          className={`agenda-clases__banner ${
            elegibilidad.requierePlan
              ? 'agenda-clases__banner--warn'
              : elegibilidad.cortesiaDisponible && !elegibilidad.tienePlan
                ? 'agenda-clases__banner--cortesia'
                : 'agenda-clases__banner--ok'
          }`}
        >
          {elegibilidad.tienePlan ? (
            <p>Tienes plan activo. Puedes agendar tus sesiones grupales.</p>
          ) : elegibilidad.cortesiaDisponible ? (
            <p>
              Puedes usar tu
              {' '}
              <strong>clase de cortesía gratuita</strong>
              {' '}
              al agendar una sesión.
            </p>
          ) : elegibilidad.requierePlan ? (
            <>
              <p>Ya usaste tu clase de cortesía. Adquiere un plan para seguir agendando.</p>
              <Link className="agenda-clases__btn agenda-clases__btn--primary" to="/planes">
                Ver planes disponibles
              </Link>
            </>
          ) : (
            <p>No puedes agendar en este momento. Revisa tu perfil o contacta al box.</p>
          )}
        </div>
      ) : null}

      <div className="agenda-clases__dias-scroll" role="tablist" aria-label="Elegir día">
        {fechasDisponibles.map((f) => {
          const activo = f === fecha
          return (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={activo}
              className={`agenda-clases__dia-chip ${activo ? 'is-active' : ''}`}
              onClick={() => setFecha(f)}
            >
              <span className="agenda-clases__dia-chip-main">{etiquetaDiaCorto(f, hoy)}</span>
            </button>
          )
        })}
      </div>

      {agenda?.fechaLabel ? (
        <p className="agenda-clases__fecha-larga">{agenda.fechaLabel}</p>
      ) : null}

      {!cargando && clases.length === 0 ? (
        <p className="agenda-clases__empty">
          No hay clases grupales programadas para este día en el cronograma.
        </p>
      ) : null}

      <ul className="agenda-clases__lista">
        {clases.map((clase) => {
          const hora = formatearHora12(clase.horaInicio)
          const ocupado = Boolean(clase.miReservaId)
          const agendando = accionId === clase.id
          const cancelando = accionId === clase.miReservaId

          return (
            <li key={clase.id} className="agenda-clases__card">
              <div className="agenda-clases__card-head">
                <div>
                  <h3 className="agenda-clases__card-title">
                    {clase.nombre || 'Clase grupal'}
                  </h3>
                  {hora ? (
                    <span className="agenda-clases__card-hora">{hora}</span>
                  ) : (
                    <span className="agenda-clases__card-hora agenda-clases__card-hora--dia">
                      Programación del día
                    </span>
                  )}
                </div>
                <span className="agenda-clases__card-badge">
                  {clase.totalAsistentes}
                  {' '}
                  confirmado{clase.totalAsistentes === 1 ? '' : 's'}
                </span>
              </div>

              {clase.descripcion ? (
                <p className="agenda-clases__card-desc">{clase.descripcion}</p>
              ) : null}

              <p className="agenda-clases__abyentes-label">Quién va a asistir</p>
              {clase.asistentes?.length ? (
                <ul className="agenda-clases__asistentes">
                  {clase.asistentes.map((persona) => (
                    <li key={persona.id} className="agenda-clases__asistente">
                      {persona.profileImage ? (
                        <img
                          src={persona.profileImage}
                          alt=""
                          className="agenda-clases__avatar"
                          loading="lazy"
                        />
                      ) : (
                        <span className="agenda-clases__avatar agenda-clases__avatar--iniciales" aria-hidden="true">
                          {inicialesNombre(persona.nombre)}
                        </span>
                      )}
                      <span className="agenda-clases__asistente-nombre">{persona.nombre}</span>
                      {persona.tipoAcceso === 'cortesia' ? (
                        <span className="agenda-clases__tag-cortesia">Cortesía</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="agenda-clases__sin-asistentes">
                  Sé el primero en confirmar asistencia.
                </p>
              )}

              <div className="agenda-clases__card-actions">
                {ocupado ? (
                  <button
                    type="button"
                    className="agenda-clases__btn agenda-clases__btn--danger"
                    disabled={cancelando}
                    onClick={() => handleCancelar(clase.miReservaId)}
                  >
                    {cancelando ? 'Cancelando…' : 'Cancelar mi asistencia'}
                  </button>
                ) : esAtleta && elegibilidad?.puedeAgendar ? (
                  <>
                    {elegibilidad.cortesiaDisponible && !elegibilidad.tienePlan ? (
                      <button
                        type="button"
                        className="agenda-clases__btn agenda-clases__btn--primary"
                        disabled={agendando}
                        onClick={() => handleAgendar(clase.id, true)}
                      >
                        {agendando ? 'Agendando…' : 'Agendar cortesía gratis'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="agenda-clases__btn agenda-clases__btn--primary"
                        disabled={agendando}
                        onClick={() => handleAgendar(clase.id)}
                      >
                        {agendando ? 'Agendando…' : 'Confirmar asistencia'}
                      </button>
                    )}
                  </>
                ) : !esAtleta ? (
                  <button
                    type="button"
                    className="agenda-clases__btn agenda-clases__btn--primary"
                    onClick={irLogin}
                  >
                    Iniciar sesión para agendar
                  </button>
                ) : elegibilidad?.requierePlan ? (
                  <Link className="agenda-clases__btn agenda-clases__btn--primary" to="/planes">
                    Adquirir plan para agendar
                  </Link>
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>

      <LoadingOverlay visible={cargando} label="Cargando agenda de clases" />
    </div>
  )
}

export default AgendaClasesPanel