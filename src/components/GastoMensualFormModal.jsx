import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import './CrearPlanModal.css'

const VACIO = {
  nombre: '',
  valor: '',
  nota: '',
}

function parseNumero(valor) {
  const n = Number(String(valor ?? '').replace(/,/g, '.').trim())
  return Number.isFinite(n) ? n : NaN
}

function GastoMensualFormModal({
  open,
  onClose,
  onSubmit,
  submitting = false,
  error = '',
  initialValues = null,
}) {
  const [form, setForm] = useState(VACIO)

  useEffect(() => {
    if (!open) return
    if (initialValues) {
      setForm({
        nombre: initialValues.nombre || '',
        valor: initialValues.valor != null ? String(initialValues.valor) : '',
        nota: initialValues.nota || '',
      })
    } else {
      setForm(VACIO)
    }
  }, [open, initialValues])

  const handleChange = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }))
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    onSubmit?.({
      nombre: form.nombre.trim(),
      valor: parseNumero(form.valor),
      nota: form.nota.trim(),
    })
  }

  const editando = Boolean(initialValues?.id)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editando ? 'Editar gasto mensual' : 'Agregar gasto mensual'}
      footer={
        <>
          <button
            type="button"
            className="ag-action-btn ag-action-btn--ghost"
            onClick={onClose}
            disabled={submitting}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="gasto-mensual-form"
            className="ag-action-btn"
            disabled={submitting}
          >
            {submitting ? 'Guardando…' : editando ? 'Guardar' : 'Agregar'}
          </button>
        </>
      }
    >
      <form
        id="gasto-mensual-form"
        className="crear-plan__form"
        onSubmit={handleSubmit}
      >
        {error ? (
          <p className="crear-plan__error" role="alert">
            {error}
          </p>
        ) : null}

        <label className="crear-plan__field">
          <span className="crear-plan__label">Nombre</span>
          <input
            className="crear-plan__input"
            type="text"
            maxLength={120}
            value={form.nombre}
            onChange={handleChange('nombre')}
            placeholder="Ej. Arriendo, internet, servicios"
            required
            autoFocus
          />
        </label>

        <label className="crear-plan__field">
          <span className="crear-plan__label">Valor mensual</span>
          <input
            className="crear-plan__input"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={form.valor}
            onChange={handleChange('valor')}
            placeholder="Ej. 2500000"
            required
          />
        </label>

        <label className="crear-plan__field">
          <span className="crear-plan__label">Nota (opcional)</span>
          <input
            className="crear-plan__input"
            type="text"
            maxLength={300}
            value={form.nota}
            onChange={handleChange('nota')}
            placeholder="Ej. Pago el día 5 · Cuenta Bancolombia"
          />
        </label>
      </form>
    </Modal>
  )
}

export default GastoMensualFormModal
