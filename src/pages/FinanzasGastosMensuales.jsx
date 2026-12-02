import { useCallback, useEffect, useState } from 'react'
import ConfirmModal from '../components/ConfirmModal.jsx'
import FinanzasSubvistaHeader from '../components/FinanzasSubvistaHeader.jsx'
import GastoMensualFormModal from '../components/GastoMensualFormModal.jsx'
import LoadingOverlay from '../components/LoadingOverlay.jsx'
import { useToast } from '../components/Toast.jsx'
import {
  actualizarGastoMensual,
  crearGastoMensual,
  eliminarGastoMensual,
  obtenerGastosMensuales,
} from '../services/gastosMensualesService.js'
import { formatearPrecioCuenta } from './cuenta/cuentaUtils.js'
import './AdministracionGeneral.css'

function FinanzasGastosMensuales({ onVolver }) {
  const toast = useToast()
  const [items, setItems] = useState([])
  const [resumen, setResumen] = useState({ cantidad: 0, totalMensual: 0 })
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editando, setEditando] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [eliminarTarget, setEliminarTarget] = useState(null)
  const [eliminando, setEliminando] = useState(false)

  const cargar = useCallback(
    async ({ signal } = {}) => {
      setLoading(true)
      try {
        const data = await obtenerGastosMensuales({ signal })
        setItems(data.items)
        setResumen(data.resumen)
      } catch (err) {
        if (err?.name === 'AbortError') return
        toast.error(err.message || 'No se pudieron cargar los gastos mensuales')
        setItems([])
        setResumen({ cantidad: 0, totalMensual: 0 })
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [toast],
  )

  useEffect(() => {
    const controller = new AbortController()
    cargar({ signal: controller.signal })
    return () => controller.abort()
  }, [cargar])

  const abrirCrear = () => {
    setEditando(null)
    setFormError('')
    setModalOpen(true)
  }

  const abrirEditar = (item) => {
    setEditando(item)
    setFormError('')
    setModalOpen(true)
  }

  const cerrarModal = () => {
    if (submitting) return
    setModalOpen(false)
    setEditando(null)
    setFormError('')
  }

  const handleGuardar = async (payload) => {
    setFormError('')
    setSubmitting(true)
    try {
      if (editando?.id) {
        await actualizarGastoMensual(editando.id, payload)
        toast.success('Gasto actualizado')
      } else {
        await crearGastoMensual(payload)
        toast.success('Gasto mensual agregado')
      }
      setModalOpen(false)
      setEditando(null)
      await cargar()
    } catch (err) {
      setFormError(err.message || 'No se pudo guardar')
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmEliminar = async () => {
    if (!eliminarTarget?.id) return
    setEliminando(true)
    try {
      await eliminarGastoMensual(eliminarTarget.id)
      toast.success('Gasto eliminado')
      setEliminarTarget(null)
      await cargar()
    } catch (err) {
      toast.error(err.message || 'No se pudo eliminar')
    } finally {
      setEliminando(false)
    }
  }

  return (
    <section className="ag-page__view">
      <LoadingOverlay visible={loading || submitting || eliminando} />

      <FinanzasSubvistaHeader
        titulo="Gastos mensuales fijos"
        subtitulo="Catálogo de control: arriendo, servicios, internet y demás costos fijos del mes"
        onVolver={onVolver}
      />

      <div className="ag-comidas-ia__stats ag-inventario__stats">
        <article>
          <strong>{resumen.cantidad.toLocaleString('es-CO')}</strong>
          <span>Gastos fijos registrados</span>
        </article>
        <article>
          <strong>{formatearPrecioCuenta(resumen.totalMensual)}</strong>
          <span>Total mensual fijo</span>
        </article>
      </div>

      <div className="ag-inventario__actions">
        <button type="button" className="ag-action-btn" onClick={abrirCrear}>
          Agregar gasto
        </button>
        <button
          type="button"
          className="ag-action-btn ag-action-btn--ghost"
          onClick={() => cargar()}
          disabled={loading}
        >
          Actualizar
        </button>
      </div>

      {!loading && items.length === 0 ? (
        <div className="ag-panel">
          <p className="ag-panel__empty">
            Aún no hay gastos mensuales. Agrega arriendo, servicios u otros costos
            fijos para llevar el control.
          </p>
        </div>
      ) : (
        <div className="ag-finanzas__tabla-wrap">
          <table className="ag-finanzas__tabla">
            <thead>
              <tr>
                <th>Gasto</th>
                <th>Nota</th>
                <th>Valor mensual</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.nombre}</td>
                  <td>{item.nota || '—'}</td>
                  <td className="ag-finanzas__tabla-monto">
                    {formatearPrecioCuenta(item.valor)}
                  </td>
                  <td className="ag-finanzas__tabla-acciones">
                    <div className="ag-inventario__row-actions">
                      <button
                        type="button"
                        className="ag-action-btn ag-action-btn--ghost"
                        onClick={() => abrirEditar(item)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="ag-action-btn ag-action-btn--ghost pf-action-btn--danger"
                        onClick={() => setEliminarTarget(item)}
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <GastoMensualFormModal
        open={modalOpen}
        onClose={cerrarModal}
        onSubmit={handleGuardar}
        submitting={submitting}
        error={formError}
        initialValues={editando}
      />

      <ConfirmModal
        open={Boolean(eliminarTarget)}
        onClose={eliminando ? undefined : () => setEliminarTarget(null)}
        onConfirm={handleConfirmEliminar}
        title="Eliminar gasto mensual"
        message={
          eliminarTarget
            ? `¿Eliminar "${eliminarTarget.nombre}" de los gastos mensuales fijos?`
            : ''
        }
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        variant="danger"
        loading={eliminando}
      />
    </section>
  )
}

export default FinanzasGastosMensuales
