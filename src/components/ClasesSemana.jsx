import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import LoadingOverlay from './LoadingOverlay.jsx'
import BotonAgendarClases from './BotonAgendarClases.jsx'
import { obtenerClasesSemana } from '../services/clasesHoyService.js'
import {
  formatearHora12,
  hoyIsoColombia,
  linkAgendaClase,
  ordenarClasesPorHora,
  proximaFechaParaDiaSemana,
  resumenHorariosDia,
} from '../utils/agendaFechas.js'
import { sonidoEntradaAgenda } from '../utils/agendaSounds.js'
import EntrenamientoLibreAviso from './EntrenamientoLibreAviso.jsx'
import './ClasesSemana.css'

function ListaClasesDia({ clases, diaKey }) {
  const fechaReserva = proximaFechaParaDiaSemana(diaKey, {
    desdeIso: hoyIsoColombia(),
  })
  const ordenadas = ordenarClasesPorHora(clases)

  if (ordenadas.length === 0) {
    return (
      <p className="clases-semana__dia-vacio">Sin clases programadas este día.</p>
    )
  }

  return (
    <ul className="clases-semana__lista">
      {ordenadas.map((clase) => {
        const hora = formatearHora12(clase.horaInicio)
        return (
          <li key={clase.id} className="clases-semana__item">
            <div className="clases-semana__item-head">
              <h4 className="clases-semana__item-nombre">
                {clase.nombre || 'Clase grupal'}
              </h4>
              {hora ? (
                <span className="clases-semana__item-hora">{hora}</span>
              ) : (
                <span className="clases-semana__item-hora clases-semana__item-hora--dia">
                  Todo el día
                </span>
              )}
            </div>
            {clase.descripcion ? (
              <p className="clases-semana__item-desc">{clase.descripcion}</p>
            ) : null}
            {fechaReserva ? (
              <Link
                to={linkAgendaClase({ fecha: fechaReserva, claseId: clase.id })}
                onClick={sonidoEntradaAgenda}
                className="clases-semana__reservar"
              >
                Reservar este horario
                {hora ? ` · ${hora}` : ''}
              </Link>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

function ClasesSemana() {
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    const cargar = async () => {
      setCargando(true)
      setError('')
      try {
        const res = await obtenerClasesSemana(undefined, {
          signal: controller.signal,
        })
        setDatos(res)
      } catch (err) {
        if (err?.name === 'AbortError') return
        setError(err.message || 'No se pudieron cargar las clases')
        setDatos(null)
      } finally {
        if (!controller.signal.aborted) setCargando(false)
      }
    }

    cargar()
    return () => controller.abort()
  }, [])

  const semana = datos?.semana ?? []
  const tieneAlgunaClase = semana.some((d) => d.clases?.length > 0)
  const mostrarContenido = !cargando

  return (
    <section
      className="clases-semana"
      aria-labelledby="clases-semana-title"
    >
      {mostrarContenido && (
        <div className="clases-semana__contenedor">
          <header className="clases-semana__header">
            <span className="clases-semana__eyebrow">Clases grupales</span>
            <h1 id="clases-semana-title" className="clases-semana__title">
              Cronograma semanal
            </h1>
            {datos?.diaHoyLabel ? (
              <p className="clases-semana__subtitulo">
                Hoy es {datos.diaHoyLabel}
                {datos.fecha ? (
                  <span className="clases-semana__fecha"> · {datos.fecha}</span>
                ) : null}
              </p>
            ) : null}
            <div className="clases-semana__cta-agendar">
              <BotonAgendarClases
                variant="bar"
                fecha={datos?.fecha || hoyIsoColombia()}
                sublabel="Disponibilidad por día y hora"
              />
            </div>
          </header>

          {error ? (
            <p className="clases-semana__estado clases-semana__estado--error" role="alert">
              {error}
            </p>
          ) : null}

          {!error && !tieneAlgunaClase && (
            <p className="clases-semana__estado">
              Aún no hay clases grupales publicadas para esta semana. Vuelve
              pronto para ver el cronograma actualizado.
            </p>
          )}

          {!error && semana.length > 0 && (
            <div className="clases-semana__grid">
              {semana.map((dia) => {
                const resumen = resumenHorariosDia(dia.clases || [])
                return (
                  <article
                    key={dia.dia}
                    className={`clases-semana__dia-card${
                      dia.esHoy ? ' clases-semana__dia-card--hoy' : ''
                    }`}
                  >
                    <header className="clases-semana__dia-card-head">
                      <div>
                        <h2 className="clases-semana__dia-card-titulo">
                          {dia.diaLabel}
                        </h2>
                        {!resumen.vacio ? (
                          <p className="clases-semana__dia-horarios">
                            {resumen.horas.length > 0
                              ? `Horarios: ${resumen.texto}`
                              : resumen.texto}
                          </p>
                        ) : null}
                      </div>
                      {dia.esHoy ? (
                        <span className="clases-semana__dia-card-badge">Hoy</span>
                      ) : null}
                    </header>
                    <ListaClasesDia clases={dia.clases || []} diaKey={dia.dia} />
                  </article>
                )
              })}
            </div>
          )}

          {!cargando && <EntrenamientoLibreAviso />}
        </div>
      )}

      <LoadingOverlay visible={cargando} label="Cargando clases grupales" />
    </section>
  )
}

export default ClasesSemana