import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useToast } from './Toast.jsx'
import LoadingOverlay from './LoadingOverlay.jsx'
import { useUsuario } from '../contexts/UsuarioContext.jsx'
import { esUsuarioCliente } from '../utils/usuarioRol.js'
import { obtenerClasesSemana } from '../services/clasesHoyService.js'
import {
  agendarClaseGrupal,
  cancelarAgendaClase,
  obtenerAgendaClasesDia,
  obtenerMiElegibilidadAgenda,
} from '../services/agendaClasesService.js'
import {
  diaSemanaDesdeFechaIso,
  fechasVentanaAgendaSemana,
  formatearHora12,
  hoyIsoColombia,
  ordenarClasesPorHora,
  resumenHorariosDia,
} from '../utils/agendaFechas.js'
import {
  playAgendaSound,
  prepararAgendaAudio,
} from '../utils/agendaSounds.js'
import EscudoCategoria from './EscudoCategoria.jsx'
import './AgendaClasesPanel.css'

function etiquetaDiaCortoLocal(fechaIso, hoy) {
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

const MAX_RESERVAS_VISIBLES = 4

function tituloReservas(asistentes) {
  if (!asistentes?.length) return 'Sin reservas'
  return asistentes.map((a) => a.nombre).filter(Boolean).join(', ')
}

function ListaReservasAsistentes({ asistentes }) {
  if (!asistentes?.length) {
    return (
      <span className="agenda-clases__reservas-vacio">Sin reservas</span>
    )
  }

  const visibles = asistentes.slice(0, MAX_RESERVAS_VISIBLES)
  const resto = asistentes.length - visibles.length

  return (
    <ul className="agenda-clases__reservas-lista">
      {visibles.map((asistente) => (
        <li key={asistente.id} className="agenda-clases__reserva-chip">
          {asistente.categoriaAtleta ? (
            <EscudoCategoria
              categoria={asistente.categoriaAtleta}
              size="sm"
            />
          ) : null}
          <span className="agenda-clases__reserva-nombre">{asistente.nombre}</span>
        </li>
      ))}
      {resto > 0 ? (
        <li className="agenda-clases__reserva-chip agenda-clases__reserva-chip--mas">
          +{resto}
        </li>
      ) : null}
    </ul>
  )
}

function AgendaClasesPanel() {
  const toast = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { usuario } = useUsuario()
  const esAtleta = esUsuarioCliente(usuario)

  const hoy = useMemo(() => hoyIsoColombia(), [])
  const ventanaLocal = useMemo(() => fechasVentanaAgendaSemana(hoy), [hoy])

  const fechaQuery = searchParams.get('fecha')
  const claseQuery = searchParams.get('clase')

  const [fecha, setFecha] = useState(() => {
    if (fechaQuery && /^\d{4}-\d{2}-\d{2}$/.test(fechaQuery)) return fechaQuery
    return hoy
  })
  const [agenda, setAgenda] = useState(null)
  const [elegibilidad, setElegibilidad] = useState(null)
  const [cronogramaPorDia, setCronogramaPorDia] = useState({})
  const [cargando, setCargando] = useState(true)
  const [accionId, setAccionId] = useState(null)
  const [claseDestacada, setClaseDestacada] = useState(claseQuery || null)
  const [celebracionClaseId, setCelebracionClaseId] = useState(null)
  const [mensajeCelebracion, setMensajeCelebracion] = useState('')
  const scrollHecho = useRef(false)
  const timerCelebracion = useRef(null)

  const fechasDisponibles = agenda?.ventana?.fechas ?? ventanaLocal.fechas
  const fechaMax =
    agenda?.ventana?.fechaMax ?? ventanaLocal.fechaMax

  useEffect(() => {
    if (fechaQuery && /^\d{4}-\d{2}-\d{2}$/.test(fechaQuery)) {
      setFecha(fechaQuery)
    }
    if (claseQuery) setClaseDestacada(claseQuery)
    scrollHecho.current = false
  }, [fechaQuery, claseQuery])

  useEffect(() => {
    prepararAgendaAudio()
  }, [])

  useEffect(
    () => () => {
      if (timerCelebracion.current) window.clearTimeout(timerCelebracion.current)
    },
    [],
  )

  const dispararCelebracion = useCallback((claseId, mensaje) => {
    setCelebracionClaseId(claseId)
    setMensajeCelebracion(mensaje)
    if (timerCelebracion.current) window.clearTimeout(timerCelebracion.current)
    timerCelebracion.current = window.setTimeout(() => {
      setCelebracionClaseId(null)
      setMensajeCelebracion('')
    }, 2600)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    obtenerClasesSemana(undefined, { signal: controller.signal })
      .then((data) => {
        const map = {}
        ;(data?.semana || []).forEach((dia) => {
          map[dia.dia] = dia.clases || []
        })
        setCronogramaPorDia(map)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  const resumenPorFecha = useMemo(() => {
    const out = {}
    fechasDisponibles.forEach((f) => {
      const diaKey = diaSemanaDesdeFechaIso(f)
      const clases = diaKey ? cronogramaPorDia[diaKey] || [] : []
      out[f] = resumenHorariosDia(clases)
    })
    return out
  }, [fechasDisponibles, cronogramaPorDia])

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

  useEffect(() => {
    if (!fechasDisponibles?.length) return
    const min = fechasDisponibles[0]
    const max = fechasDisponibles[fechasDisponibles.length - 1]
    if (fecha < min || fecha > max) setFecha(min)
  }, [fecha, fechasDisponibles])

  const clases = useMemo(
    () => ordenarClasesPorHora(agenda?.clases ?? []),
    [agenda?.clases],
  )

  useEffect(() => {
    if (!claseDestacada || cargando || scrollHecho.current) return
    const el = document.getElementById(`agenda-clase-${claseDestacada}`)
    if (el) {
      scrollHecho.current = true
      window.setTimeout(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }, 120)
    }
  }, [claseDestacada, cargando, clases])

  const irLogin = () => {
    navigate('/login', { state: { redirectTo: '/clases/agenda' } })
  }

  const handleAgendar = async (claseId, usarCortesia = false) => {
    if (!esAtleta) {
      irLogin()
      return
    }
    prepararAgendaAudio()
    setAccionId(claseId)
    try {
      await agendarClaseGrupal({ fecha, claseId, cortesia: usarCortesia })
      playAgendaSound('success')
      const mensajeToast =
        usarCortesia || !elegibilidad?.tienePlan
          ? 'Clase de cortesía agendada. ¡Te esperamos!'
          : 'Asistencia agendada'
      dispararCelebracion(claseId, mensajeToast)
      toast.success(mensajeToast)
      const controller = new AbortController()
      await cargar(controller.signal)
    } catch (err) {
      if (err.code === 'REQUIERE_PLAN' || err.code === 'HORA_CERRADA') {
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

  return (
    <div className="agenda-clases">
      <header className="agenda-clases__intro">
        <Link to="/clases" className="agenda-clases__volver">
          ← Cronograma semanal
        </Link>
        <h2 className="agenda-clases__title">Agendar asistencia</h2>
        <p className="agenda-clases__lead">
          Agenda de hoy hasta el domingo
          {fechaMax ? ` (${fechaMax})` : ''}
          . Los horarios ya iniciados se cierran; el domingo a la 1:00 a. m. se
          reinicia la semana.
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
          const resumen = resumenPorFecha[f]
          return (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={activo}
              className={`agenda-clases__dia-chip ${activo ? 'is-active' : ''} ${
                resumen?.vacio ? 'is-sin-clases' : ''
              }`}
              onClick={() => {
                setFecha(f)
                setClaseDestacada(null)
                scrollHecho.current = false
              }}
            >
              <span className="agenda-clases__dia-chip-main">
                {etiquetaDiaCortoLocal(f, hoy)}
              </span>
              {resumen?.vacio ? (
                <span className="agenda-clases__dia-chip-horas">Sin clases</span>
              ) : resumen?.horas?.length ? (
                <span className="agenda-clases__dia-chip-horas">{resumen.texto}</span>
              ) : (
                <span className="agenda-clases__dia-chip-horas">{resumen?.texto}</span>
              )}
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

      {clases.length > 0 ? (
        <div className="agenda-clases__tabla-wrap">
          <div className="agenda-clases__tabla-head" aria-hidden="true">
            <span>Hora</span>
            <span>Clase</span>
            <span>Atletas reservados</span>
            <span>Acción</span>
          </div>
          <ul className="agenda-clases__tabla">
            {clases.map((clase) => {
              const hora = formatearHora12(clase.horaInicio)
              const horaCorta = hora || 'Todo el día'
              const ocupado = Boolean(clase.miReservaId)
              const agendando = accionId === clase.id
              const cancelando = accionId === clase.miReservaId
              const destacada = claseDestacada === clase.id
              const celebrando = celebracionClaseId === clase.id
              const reservasTitulo = tituloReservas(clase.asistentes)
              const total = clase.totalAsistentes ?? 0
              const horaCerrada = Boolean(clase.horaCerrada || clase.agendable === false)
              const puedeReservar =
                !horaCerrada && esAtleta && elegibilidad?.puedeAgendar

              return (
                <li
                  key={clase.id}
                  id={`agenda-clase-${clase.id}`}
                  className={`agenda-clases__fila${
                    destacada ? ' is-highlight' : ''
                  }${ocupado ? ' is-mia' : ''}${celebrando ? ' is-celebracion' : ''}${
                    horaCerrada && !ocupado ? ' is-cerrada' : ''
                  }`}
                >
                  <div className="agenda-clases__col agenda-clases__col--hora">
                    <time dateTime={clase.horaInicio || undefined}>{horaCorta}</time>
                  </div>

                  <div className="agenda-clases__col agenda-clases__col--clase">
                    <p className="agenda-clases__nombre">
                      {clase.nombre || 'Clase grupal'}
                    </p>
                    {total > 0 ? (
                      <span className="agenda-clases__contador">
                        {total}
                        {' '}
                        reserva{total === 1 ? '' : 's'}
                      </span>
                    ) : null}
                  </div>

                  <div
                    className="agenda-clases__col agenda-clases__col--reservas"
                    title={reservasTitulo}
                  >
                    <ListaReservasAsistentes asistentes={clase.asistentes} />
                  </div>

                  <div className="agenda-clases__col agenda-clases__col--accion">
                    {ocupado ? (
                      <button
                        type="button"
                        className="agenda-clases__btn-mini agenda-clases__btn-mini--danger"
                        disabled={cancelando}
                        onClick={() => handleCancelar(clase.miReservaId)}
                      >
                        {cancelando ? '…' : 'Cancelar'}
                      </button>
                    ) : horaCerrada ? (
                      <span className="agenda-clases__btn-mini agenda-clases__btn-mini--cerrada">
                        Cerrado
                      </span>
                    ) : puedeReservar ? (
                      <button
                        type="button"
                        className="agenda-clases__btn-mini agenda-clases__btn-mini--primary"
                        disabled={agendando}
                        onClick={() =>
                          handleAgendar(
                            clase.id,
                            Boolean(
                              elegibilidad.cortesiaDisponible
                                && !elegibilidad.tienePlan,
                            ),
                          )
                        }
                      >
                        {agendando
                          ? '…'
                          : elegibilidad.cortesiaDisponible && !elegibilidad.tienePlan
                            ? 'Cortesía'
                            : 'Reservar'}
                      </button>
                    ) : !esAtleta ? (
                      <button
                        type="button"
                        className="agenda-clases__btn-mini agenda-clases__btn-mini--primary"
                        onClick={irLogin}
                      >
                        Entrar
                      </button>
                    ) : elegibilidad?.requierePlan ? (
                      <Link
                        className="agenda-clases__btn-mini agenda-clases__btn-mini--primary"
                        to="/planes"
                      >
                        Plan
                      </Link>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}

      {celebracionClaseId ? (
        <div
          className="agenda-clases__celebracion"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <div className="agenda-clases__celebracion-burst" aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => (
              <span
                key={i}
                className="agenda-clases__celebracion-particle"
                style={{ '--i': i }}
              />
            ))}
          </div>
          <p className="agenda-clases__celebracion-card">
            <span className="agenda-clases__celebracion-icon" aria-hidden="true">
              ✓
            </span>
            <span>{mensajeCelebracion || '¡Reserva confirmada!'}</span>
          </p>
        </div>
      ) : null}

      <LoadingOverlay visible={cargando} label="Cargando agenda de clases" />
    </div>
  )
}

export default AgendaClasesPanel