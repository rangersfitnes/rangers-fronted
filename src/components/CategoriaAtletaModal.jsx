import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import EscudoCategoria from './EscudoCategoria.jsx'
import { CATEGORIA_ATLETA_OPCIONES } from '../constants/categoriaAtleta.js'
import './CrearUsuarioModal.css'

function CategoriaAtletaModal({
  open,
  onClose,
  onSubmit,
  submitting,
  error,
  usuario,
}) {
  const [categoriaAtleta, setCategoriaAtleta] = useState('')
  const [localError, setLocalError] = useState('')

  useEffect(() => {
    if (!open) {
      setCategoriaAtleta('')
      setLocalError('')
      return
    }
    setCategoriaAtleta(usuario?.categoriaAtleta || '')
  }, [open, usuario])

  const handleSubmit = (event) => {
    event.preventDefault()
    setLocalError('')
    onSubmit?.({
      categoriaAtleta: categoriaAtleta || null,
    })
  }

  const mensajeError = error || localError

  return (
    <Modal
      open={open}
      onClose={submitting ? undefined : onClose}
      title={
        usuario?.categoriaAtleta
          ? 'Actualizar categoría Rangers'
          : 'Definir categoría Rangers'
      }
      footer={
        <>
          <button
            type="button"
            className="crear-usuario__btn crear-usuario__btn--ghost"
            onClick={onClose}
            disabled={submitting}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="categoria-atleta-form"
            className="crear-usuario__btn crear-usuario__btn--primary"
            disabled={submitting}
          >
            {submitting ? 'Guardando…' : 'Guardar categoría'}
          </button>
        </>
      }
    >
      <form
        id="categoria-atleta-form"
        className="crear-usuario__form"
        onSubmit={handleSubmit}
      >
        {mensajeError ? (
          <p className="crear-usuario__error" role="alert">
            {mensajeError}
          </p>
        ) : null}

        <p className="crear-usuario__hint" style={{ marginTop: 0 }}>
          Asigna el rango del sistema híbrido para{' '}
          <strong>{usuario?.nombre || 'este atleta'}</strong>. Se verá en su
          perfil, al registrar asistencia y en la agenda de clases.
        </p>

        <div className="crear-usuario__field crear-usuario__field--categoria">
          <span className="crear-usuario__label">Categoría</span>
          <div className="crear-usuario__categoria-row crear-usuario__categoria-row--modal">
            {categoriaAtleta ? (
              <EscudoCategoria categoria={categoriaAtleta} size="lg" showLabel />
            ) : (
              <span className="crear-usuario__categoria-vacio crear-usuario__categoria-vacio--lg">
                Sin escudo
              </span>
            )}
            <select
              className="crear-usuario__input crear-usuario__select crear-usuario__categoria-select"
              value={categoriaAtleta}
              onChange={(e) => {
                setCategoriaAtleta(e.target.value)
                setLocalError('')
              }}
              disabled={submitting}
            >
              {CATEGORIA_ATLETA_OPCIONES.map((op) => (
                <option key={op.value || 'sin'} value={op.value}>
                  {op.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </form>
    </Modal>
  )
}

export default CategoriaAtletaModal