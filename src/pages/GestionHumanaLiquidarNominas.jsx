import { useCallback, useEffect, useMemo, useState } from 'react'
import CampoFechaCalendario from '../components/CampoFechaCalendario.jsx'
import ConfirmModal from '../components/ConfirmModal.jsx'
import LiquidarColaboradorModal from '../components/LiquidarColaboradorModal.jsx'
import LoadingOverlay from '../components/LoadingOverlay.jsx'
import { useToast } from '../components/Toast.jsx'
import { etiquetaMetodoPagoColaborador } from '../constants/metodosPagoColaborador.js'
import { SEDES } from '../services/horariosService.js'
import {
  actualizarPresupuestoExternoLiquidacion,
  ejecutarLiquidacionColaborador,
  obtenerEstadoLiquidacionColaboradores,
  obtenerLiquidacionesNomina,
  revertirLiquidacionColaborador,
} from '../services/liquidacionNominaService.js'
import {
  formatearFechaCuenta,
  formatearFechaHoraCuenta,
  formatearPrecioCuenta,
} from './cuenta/cuentaUtils.js'
import './AdministracionGeneral.css'

function fechaHoyColombiaInput() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function etiquetaSede(sedeId) {
  const id = String(sedeId || '').trim()
  return SEDES.find((item) => item.id === id)?.nombre || id || '—'
}

function formatearPeriodo(fechaInicio, fechaFin) {
  if (!fechaInicio || !fechaFin) return '—'
  const inicio = formatearFechaCuenta(
    new Date(`${fechaInicio}T12:00:00`).getTime(),
  )
  const fin = formatearFechaCuenta(new Date(`${fechaFin}T12:00:00`).getTime())
  return `${inicio} – ${fin}`
}

function etiquetaEstado(estado, item) {
  switch (estado) {
    case 'pendiente':
      if (
        item &&
        !(item.turnosPendientes > 0) &&
        item.turnosPendientesPosteriores > 0
      ) {
        return 'Pendiente (fuera de esta fecha)'
      }
      return 'Pendiente por liquidar'
    case 'bloqueado_horas_extra':
      return 'Horas extra pendientes'
    case 'liquidado':
      return 'Liquidado'
    default:
      return 'Sin turnos'
  }
}

function GestionHumanaLiquidarNominas({ onVolver }) {
  const toast = useToast()
  const [fechaLiquidacion, setFechaLiquidacion] = useState(fechaHoyColombiaInput)
  const [estado, setEstado] = useState(null)
  const [historial, setHistorial] = useState([])
  const [loading, setLoading] = useState(true)
  const [liquidando, setLiquidando] = useState(false)
  const [revertiendo, setRevertiendo] = useState(false)
  const [editandoPresupuesto, setEditandoPresupuesto] = useState(false)
  const [colaboradorLiquidar, setColaboradorLiquidar] = useState(null)
  const [colaboradorRevertir, setColaboradorRevertir] = useState(null)
  const [liquidacionEditar, setLiquidacionEditar] = useState(null)

  const hoyColombia = fechaHoyColombiaInput()
  const usandoFechaPasada = Boolean(
    fechaLiquidacion && fechaLiquidacion < hoyColombia,
  )

  const cargarHistorial = useCallback(async () => {
    try {
      const lista = await obtenerLiquidacionesNomina()
      setHistorial(lista)
    } catch {
      setHistorial([])
    }
  }, [])

  const cargarEstado = useCallback(async () => {
    setLoading(true)
    try {
      const data = await obtenerEstadoLiquidacionColaboradores({
        fechaLiquidacion,
      })
      setEstado(data)
    } catch (err) {
      toast.error(err.message || 'No se pudo cargar el estado de liquidación')
      setEstado(null)
    } finally {
      setLoading(false)
    }
  }, [fechaLiquidacion, toast])

  useEffect(() => {
    cargarHistorial()
  }, [cargarHistorial])

  useEffect(() => {
    cargarEstado()
  }, [cargarEstado])

  const colaboradores = estado?.colaboradores ?? []
  const fechaMaximaTurnos = estado?.fechaMaxima || ''

  const resumen = useMemo(
    () => ({
      pendientes: estado?.totalPendientes ?? 0,
      // Con fecha pasada: totales reales hasta hoy (no ocultar lo posterior).
      turnos: usandoFechaPasada
        ? (estado?.totalTurnosPendientesHoy ?? estado?.totalTurnosPendientes ?? 0)
        : (estado?.totalTurnosPendientes ?? 0),
      totalPago: usandoFechaPasada
        ? (estado?.totalPagoPendienteHoy ?? estado?.totalPagoPendiente ?? 0)
        : (estado?.totalPagoPendiente ?? 0),
      turnosEnFecha: estado?.totalTurnosPendientes ?? 0,
      pagoEnFecha: estado?.totalPagoPendiente ?? 0,
      liquidados: colaboradores.filter((c) => c.estado === 'liquidado').length,
    }),
    [estado, colaboradores, usandoFechaPasada],
  )

  const handleLiquidar = async (colaborador, opciones = {}) => {
    const colaboradorUid = String(
      opciones.colaboradorUid || colaborador?.uid || '',
    ).trim()
    if (!colaboradorUid) return
    if (
      colaborador?.uid &&
      colaboradorUid !== String(colaborador.uid).trim()
    ) {
      toast.error(
        'El colaborador del detalle no coincide con la selección. Cierra el modal, vuelve a abrirlo e intenta de nuevo.',
      )
      return
    }

    setLiquidando(true)
    try {
      const montoExterno = Math.round(
        Number(opciones.montoPresupuestoExterno) || 0,
      )
      const origenes = Array.isArray(opciones.origenesPresupuesto)
        ? opciones.origenesPresupuesto
        : []
      const montoCaja = origenes.reduce(
        (acc, item) => acc + (Math.round(Number(item?.monto) || 0)),
        0,
      )

      await ejecutarLiquidacionColaborador({
        colaboradorUid,
        fechaLiquidacion,
        presupuestoExterno: Boolean(opciones.presupuestoExterno),
        montoPresupuestoExterno: montoExterno,
        cargoAdicional: Number(opciones.cargoAdicional) || 0,
        cargoAdicionalConcepto: opciones.cargoAdicionalConcepto,
        origenesPresupuesto: origenes,
      })

      let mensaje = `Nómina de ${colaborador.nombre} liquidada`
      if (montoExterno > 0 && montoCaja > 0) {
        mensaje = `Nómina de ${colaborador.nombre} liquidada en pago mixto (externo ${formatearPrecioCuenta(montoExterno)} + caja ${formatearPrecioCuenta(montoCaja)})`
      } else if (montoExterno > 0 && montoCaja === 0) {
        mensaje = `Nómina de ${colaborador.nombre} liquidada con presupuesto externo (sin salida en caja)`
      }
      toast.success(mensaje)
      setColaboradorLiquidar(null)
      await cargarHistorial()
      // Tras liquidar con fecha pasada, volver a hoy para ver turnos restantes.
      // El cambio de fecha dispara cargarEstado vía useEffect.
      if (fechaLiquidacion && fechaLiquidacion < fechaHoyColombiaInput()) {
        setFechaLiquidacion(fechaHoyColombiaInput())
      } else {
        await cargarEstado()
      }
    } catch (err) {
      toast.error(err.message || 'No se pudo liquidar la nómina')
    } finally {
      setLiquidando(false)
    }
  }

  const handleConfirmarPresupuestoExterno = async () => {
    if (!liquidacionEditar?.id) return

    const marcarExterno = !liquidacionEditar.presupuestoExterno
    setEditandoPresupuesto(true)
    try {
      const resultado = await actualizarPresupuestoExternoLiquidacion({
        liquidacionId: liquidacionEditar.id,
        presupuestoExterno: marcarExterno,
      })

      if (marcarExterno) {
        toast.success(
          resultado.movimientoEliminado
            ? 'Liquidación marcada como presupuesto externo. Se eliminó el movimiento de caja.'
            : 'Liquidación marcada como presupuesto externo.',
        )
      } else {
        toast.success(
          resultado.movimientoCreado
            ? 'Liquidación vuelve a caja del box. Se registró la salida en finanzas.'
            : 'Liquidación actualizada.',
        )
      }

      setLiquidacionEditar(null)
      await cargarHistorial()
    } catch (err) {
      toast.error(err.message || 'No se pudo actualizar la liquidación')
    } finally {
      setEditandoPresupuesto(false)
    }
  }

  const handleRevertir = async () => {
    if (!colaboradorRevertir?.uid) return

    setRevertiendo(true)
    try {
      const resultado = await revertirLiquidacionColaborador({
        colaboradorUid: colaboradorRevertir.uid,
        liquidacionId: colaboradorRevertir.ultimaLiquidacion?.id,
      })

      const movimientoMsg = resultado.movimientoFinancieroEliminado
        ? 'Se eliminó también el movimiento de salida.'
        : 'El movimiento financiero ya no existía (fue eliminado antes).'

      toast.success(
        `Liquidación de ${colaboradorRevertir.nombre} revertida. ${movimientoMsg}`,
      )
      setColaboradorRevertir(null)
      await Promise.all([cargarEstado(), cargarHistorial()])
    } catch (err) {
      toast.error(err.message || 'No se pudo revertir la liquidación')
    } finally {
      setRevertiendo(false)
    }
  }

  const accionesDeshabilitadas =
    loading || liquidando || revertiendo || editandoPresupuesto
  const ultima = colaboradorRevertir?.ultimaLiquidacion
  const editandoAExterno = Boolean(
    liquidacionEditar && !liquidacionEditar.presupuestoExterno,
  )

  return (
    <section className="ag-page__view">
      <header className="ag-page__view-header ag-page__view-header--with-action ag-finanzas__sub-header">
        <div className="ag-finanzas__sub-header-main">
          <button
            type="button"
            className="ag-action-btn ag-action-btn--ghost ag-finanzas__volver"
            onClick={onVolver}
            disabled={accionesDeshabilitadas}
          >
            ← Volver a Gestión humana
          </button>
          <div>
            <h1 className="ag-page__title">Liquidar nóminas</h1>
            <p className="ag-page__subtitle">
              Se calculan automáticamente los turnos pendientes hasta el día
              anterior a la fecha de liquidación. Si no registraste el pago el
              día correcto, elige una fecha pasada. Puedes revertir la última
              liquidación de cada colaborador.
            </p>
          </div>
        </div>
        <div className="ag-page__view-actions">
          <button
            type="button"
            className="ag-action-btn ag-action-btn--ghost"
            onClick={cargarEstado}
            disabled={accionesDeshabilitadas}
          >
            Actualizar
          </button>
        </div>
      </header>

      <div className="ag-liquidacion__fecha-bar">
        <CampoFechaCalendario
          label="Fecha de liquidación"
          value={fechaLiquidacion}
          onChange={(valor) => {
            const siguiente = valor || fechaHoyColombiaInput()
            setFechaLiquidacion(siguiente)
            setColaboradorLiquidar(null)
          }}
          max={hoyColombia}
          disabled={accionesDeshabilitadas}
        />
        <p className="ag-liquidacion__fecha-ayuda">
          {fechaMaximaTurnos
            ? `Al liquidar incluye turnos finalizados hasta ${formatearFechaCuenta(
                new Date(`${fechaMaximaTurnos}T12:00:00`).getTime(),
              )}.`
            : 'Al liquidar incluye turnos finalizados hasta el día anterior a esa fecha.'}
          {usandoFechaPasada
            ? ' Los turnos posteriores a esa fecha siguen pendientes.'
            : ''}
        </p>
      </div>

      {estado ? (
        <div className="ag-horas-extra__resumen-grid">
          <article className="ag-horas-extra__resumen-card">
            <span>Colaboradores pendientes</span>
            <strong>{resumen.pendientes}</strong>
          </article>
          <article className="ag-horas-extra__resumen-card">
            <span>
              {usandoFechaPasada ? 'Turnos pendientes (hasta hoy)' : 'Turnos pendientes'}
            </span>
            <strong>{resumen.turnos}</strong>
          </article>
          <article className="ag-horas-extra__resumen-card ag-horas-extra__resumen-card--destacado">
            <span>
              {usandoFechaPasada ? 'Total pendiente (hasta hoy)' : 'Total pendiente'}
            </span>
            <strong>{formatearPrecioCuenta(resumen.totalPago)}</strong>
          </article>
          <article className="ag-horas-extra__resumen-card">
            <span>
              {usandoFechaPasada
                ? `En esta fecha (${resumen.turnosEnFecha} turnos)`
                : 'Al día (liquidados)'}
            </span>
            <strong>
              {usandoFechaPasada
                ? formatearPrecioCuenta(resumen.pagoEnFecha)
                : resumen.liquidados}
            </strong>
          </article>
        </div>
      ) : null}

      {colaboradores.length > 0 ? (
        <div className="ag-liquidacion__cards">
          {colaboradores.map((item) => {
            const pendiente = item.estado === 'pendiente'
            const bloqueado = item.estado === 'bloqueado_horas_extra'
            const liquidado = item.estado === 'liquidado'
            const puedeRevertir = Boolean(item.puedeRevertir)
            const soloPosteriores =
              pendiente &&
              !(item.turnosPendientes > 0) &&
              item.turnosPendientesPosteriores > 0
            const badgeTurnos = soloPosteriores
              ? item.turnosPendientesPosteriores
              : item.turnosPendientes
            const montoVisible = soloPosteriores
              ? item.totalPagoPendienteTotal
              : item.totalPago

            return (
              <article
                key={item.uid}
                className={[
                  'ag-liquidacion__card',
                  pendiente ? 'ag-liquidacion__card--pendiente' : '',
                  bloqueado ? 'ag-liquidacion__card--bloqueado' : '',
                  liquidado ? 'ag-liquidacion__card--liquidado' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <button
                  type="button"
                  className="ag-liquidacion__card-main"
                  onClick={() =>
                    setColaboradorLiquidar({
                      uid: item.uid,
                      nombre: item.nombre,
                      documento: item.documento,
                      sede: item.sede,
                      metodoPago: item.metodoPago,
                      estado: item.estado,
                      puedeLiquidar: item.puedeLiquidar,
                    })
                  }
                  disabled={accionesDeshabilitadas}
                >
                  <span className="ag-liquidacion__card-top">
                    <span className="ag-liquidacion__card-nombre">
                      {item.nombre}
                    </span>
                    {pendiente && badgeTurnos > 0 ? (
                      <span
                        className="ag-liquidacion__card-badge"
                        aria-label="Turnos pendientes"
                      >
                        {badgeTurnos}
                      </span>
                    ) : null}
                  </span>

                  <span className="ag-liquidacion__card-meta">
                    <span>Sede: {etiquetaSede(item.sede)}</span>
                    <span>CC: {item.documento || '—'}</span>
                  </span>

                  <span
                    className={[
                      'ag-liquidacion__card-estado',
                      pendiente ? 'ag-liquidacion__card-estado--pendiente' : '',
                      bloqueado ? 'ag-liquidacion__card-estado--bloqueado' : '',
                      liquidado ? 'ag-liquidacion__card-estado--ok' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {etiquetaEstado(item.estado, item)}
                    {pendiente && montoVisible > 0
                      ? ` · ${formatearPrecioCuenta(montoVisible)}`
                      : ''}
                    {pendiente &&
                    item.turnosPendientes > 0 &&
                    item.turnosPendientesPosteriores > 0
                      ? ` (+${item.turnosPendientesPosteriores} después)`
                      : ''}
                    {bloqueado && item.horasExtraPendientes > 0
                      ? ` (${item.horasExtraPendientes})`
                      : ''}
                  </span>

                  <span className="ag-liquidacion__card-accion">
                    {soloPosteriores
                      ? 'Cambia la fecha para liquidar estos turnos'
                      : pendiente
                        ? 'Ver detalle y liquidar'
                        : liquidado
                          ? 'Sin turnos pendientes'
                          : bloqueado
                            ? 'Resolver horas extra'
                            : 'Sin turnos'}
                  </span>
                </button>

                {puedeRevertir ? (
                  <button
                    type="button"
                    className="ag-liquidacion__card-revertir"
                    onClick={(event) => {
                      event.stopPropagation()
                      setColaboradorRevertir(item)
                    }}
                    disabled={accionesDeshabilitadas}
                  >
                    Revertir liquidación
                  </button>
                ) : null}
              </article>
            )
          })}
        </div>
      ) : !loading ? (
        <div className="ag-panel">
          <p className="ag-panel__empty">No hay colaboradores registrados.</p>
        </div>
      ) : null}

      {historial.length > 0 && (
        <section className="ag-liquidacion__historial">
          <h2 className="ag-horas-extra__panel-title">Historial de liquidaciones</h2>
          <div className="ag-finanzas__tabla-wrap">
            <table className="ag-finanzas__tabla">
              <thead>
                <tr>
                  <th>Colaborador</th>
                  <th>Turnos liquidados</th>
                  <th>Método de pago</th>
                  <th>Origen del pago</th>
                  <th>Turnos</th>
                  <th>Total</th>
                  <th>Liquidado</th>
                  <th>Por</th>
                  <th aria-label="Acciones" />
                </tr>
              </thead>
              <tbody>
                {historial.map((item) => (
                  <tr key={item.id}>
                    <td>{item.colaboradorNombre}</td>
                    <td>{formatearPeriodo(item.fechaInicio, item.fechaFin)}</td>
                    <td>
                      {item.metodoPago
                        ? etiquetaMetodoPagoColaborador(item.metodoPago)
                        : '—'}
                    </td>
                    <td>
                      <span className="ag-liquidacion__origenes">
                        {(item.presupuestoMixto ||
                          (Number(item.montoPresupuestoExterno) > 0 &&
                            Array.isArray(item.origenesPresupuesto) &&
                            item.origenesPresupuesto.length > 0)) && (
                          <span className="ag-liquidacion__badge ag-liquidacion__badge--externo">
                            Externo{' '}
                            {formatearPrecioCuenta(
                              item.montoPresupuestoExterno || 0,
                            )}
                          </span>
                        )}
                        {item.presupuestoExterno &&
                        !item.presupuestoMixto &&
                        !(
                          Array.isArray(item.origenesPresupuesto) &&
                          item.origenesPresupuesto.length > 0
                        ) ? (
                          <span className="ag-liquidacion__badge ag-liquidacion__badge--externo">
                            Presupuesto externo
                          </span>
                        ) : null}
                        {Array.isArray(item.origenesPresupuesto) &&
                        item.origenesPresupuesto.length > 0
                          ? item.origenesPresupuesto.map((origen) => (
                              <span
                                key={`${item.id}-${origen.metodo}`}
                                className="ag-liquidacion__badge"
                              >
                                {origen.metodo === 'efectivo'
                                  ? 'Efectivo'
                                  : origen.metodo === 'wompi'
                                    ? 'Wompi'
                                    : 'Transferencia'}{' '}
                                {formatearPrecioCuenta(origen.monto)}
                              </span>
                            ))
                          : !item.presupuestoExterno &&
                              !(Number(item.montoPresupuestoExterno) > 0) ? (
                              <span className="ag-liquidacion__badge">
                                Caja del box
                              </span>
                            ) : null}
                      </span>
                    </td>
                    <td>{item.totalTurnos}</td>
                    <td>{formatearPrecioCuenta(item.totalPago)}</td>
                    <td>{formatearFechaHoraCuenta(item.liquidadoEn)}</td>
                    <td>{item.liquidadoPorNombre || '—'}</td>
                    <td className="ag-finanzas__tabla-acciones">
                      <button
                        type="button"
                        className="ag-action-btn ag-action-btn--ghost"
                        onClick={() => setLiquidacionEditar(item)}
                        disabled={accionesDeshabilitadas}
                      >
                        {item.presupuestoExterno
                          ? 'Pasar a caja del box'
                          : 'Marcar presupuesto externo'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <LiquidarColaboradorModal
        key={
          colaboradorLiquidar
            ? `${colaboradorLiquidar.uid}-${fechaLiquidacion}`
            : 'cerrado'
        }
        open={Boolean(colaboradorLiquidar)}
        onClose={() => {
          if (liquidando) return
          setColaboradorLiquidar(null)
        }}
        colaborador={colaboradorLiquidar}
        fechaLiquidacion={fechaLiquidacion}
        onLiquidar={handleLiquidar}
        liquidando={liquidando}
        onTurnosCambiados={cargarEstado}
      />

      <ConfirmModal
        open={Boolean(colaboradorRevertir)}
        onClose={() => {
          if (revertiendo) return
          setColaboradorRevertir(null)
        }}
        onConfirm={handleRevertir}
        title="Revertir liquidación"
        message={
          colaboradorRevertir
            ? `¿Revertir la última liquidación de ${colaboradorRevertir.nombre}? Se liberarán ${ultima?.totalTurnos ?? 0} turno(s) por ${formatearPrecioCuenta(ultima?.totalPago ?? 0)}. Si el movimiento de salida aún existe en finanzas, también se eliminará.`
            : ''
        }
        confirmLabel="Revertir"
        variant="danger"
        loading={revertiendo}
      />

      <ConfirmModal
        open={Boolean(liquidacionEditar)}
        onClose={() => {
          if (editandoPresupuesto) return
          setLiquidacionEditar(null)
        }}
        onConfirm={handleConfirmarPresupuestoExterno}
        title={
          editandoAExterno
            ? 'Marcar como presupuesto externo'
            : 'Pasar a caja del box'
        }
        message={
          liquidacionEditar
            ? editandoAExterno
              ? `¿Marcar la liquidación de ${liquidacionEditar.colaboradorNombre} (${formatearPrecioCuenta(liquidacionEditar.totalPago)}) como presupuesto externo? Se eliminará el movimiento de caja y dejará de aparecer en egresos/salidas.`
              : `¿Registrar de nuevo la liquidación de ${liquidacionEditar.colaboradorNombre} (${formatearPrecioCuenta(liquidacionEditar.totalPago)}) como salida de la caja del box? Volverá a contar en egresos y liquidez.`
            : ''
        }
        confirmLabel={editandoAExterno ? 'Marcar externo' : 'Registrar en caja'}
        variant={editandoAExterno ? 'danger' : 'default'}
        loading={editandoPresupuesto}
      />

      <LoadingOverlay
        visible={
          liquidando ||
          revertiendo ||
          editandoPresupuesto ||
          (loading && !colaboradorLiquidar)
        }
        label={
          liquidando
            ? 'Registrando liquidación'
            : revertiendo
              ? 'Revirtiendo liquidación'
              : editandoPresupuesto
                ? 'Actualizando liquidación'
                : 'Cargando colaboradores'
        }
      />
    </section>
  )
}

export default GestionHumanaLiquidarNominas
