import { useCallback, useEffect, useState } from 'react'
import addIcon from '../assets/images/icons/add.svg'
import ActivarPlanModal from '../components/ActivarPlanModal.jsx'
import AnadirCronogramaModal from '../components/AnadirCronogramaModal.jsx'
import ConfirmModal from '../components/ConfirmModal.jsx'
import LoadingOverlay from '../components/LoadingOverlay.jsx'
import UserIcon from '../components/icons/UserIcon.jsx'
import CategoriaAtletaModal from '../components/CategoriaAtletaModal.jsx'
import EscudoCategoria from '../components/EscudoCategoria.jsx'
import { etiquetaCategoriaAtleta } from '../constants/categoriaAtleta.js'
import { useToast } from '../components/Toast.jsx'
import { DIAS_SEMANA } from '../constants/diasSemana.js'
import {
  etiquetaMetodoPago,
  etiquetaOrigenPago,
  formatearFechaCuenta,
  formatearFechaHoraCuenta,
  formatearPrecioCuenta,
} from './cuenta/cuentaUtils.js'
import {
  eliminarEntrenamientoUsuarioAdmin,
  guardarEntrenamientoUsuarioAdmin,
  obtenerEntrenamientosUsuario,
} from '../services/entrenamientosAdminService.js'
import { obtenerAsistenciasUsuarioAdmin } from '../services/asistenciasService.js'
import {
  activarPlanUsuario,
  cambiarPasswordUsuario,
  eliminarPlanUsuario,
  obtenerHistorialMembresiasUsuario,
  actualizarUsuario,
  obtenerUsuarios,
} from '../services/usuariosService.js'
import {
  claseFilaAsistencia,
  deduplicarRegistrosAsistencia,
  etiquetaTipoAcceso,
  formatearValorAsistencia,
  keyRegistroAsistencia,
} from '../utils/asistenciasUtils.js'
import trashIcon from '../assets/images/icons/trash.svg'

const tienePlanActivo = (u) =>
  u?.planEstado === 'activo' && !u?.puedeRenovarPlan
const puedeActivarPlan = (u) =>
  u?.planEstado !== 'activo' || Boolean(u?.puedeRenovarPlan)
const planEstaVencido = (u) => u?.planEstado === 'vencido'

const ABREV_DIA = {
  lunes: 'Lun',
  martes: 'Mar',
  miercoles: 'Mié',
  jueves: 'Jue',
  viernes: 'Vie',
  sabado: 'Sáb',
  domingo: 'Dom',
}

function UsuarioDetalleGestion({
  usuario: usuarioProp,
  onVolver,
  onEditar,
  onEliminar,
  onUsuarioActualizado,
}) {
  const toast = useToast()
  const [usuario, setUsuario] = useState(usuarioProp)
  const [entrenamientos, setEntrenamientos] = useState([])
  const [cargandoEntrenamientos, setCargandoEntrenamientos] = useState(false)
  const [error, setError] = useState('')
  const [modalAbierto, setModalAbierto] = useState(false)
  const [entrenamientoEditar, setEntrenamientoEditar] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [errorModal, setErrorModal] = useState('')
  const [eliminarDia, setEliminarDia] = useState(null)
  const [eliminando, setEliminando] = useState(false)
  const [activarPlanOpen, setActivarPlanOpen] = useState(false)
  const [eliminarPlanOpen, setEliminarPlanOpen] = useState(false)
  const [planSubmitting, setPlanSubmitting] = useState(false)
  const [planActionLoading, setPlanActionLoading] = useState(false)
  const [errorPlan, setErrorPlan] = useState('')
  const [membresias, setMembresias] = useState([])
  const [asistencias, setAsistencias] = useState([])
  const [cargandoHistorial, setCargandoHistorial] = useState(false)
  const [errorHistorial, setErrorHistorial] = useState('')
  const [activacionesCount, setActivacionesCount] = useState(null)
  const [nuevaPassword, setNuevaPassword] = useState('')
  const [confirmarPassword, setConfirmarPassword] = useState('')
  const [mostrarPassword, setMostrarPassword] = useState(true)
  const [guardandoPassword, setGuardandoPassword] = useState(false)
  const [errorPassword, setErrorPassword] = useState('')
  const [categoriaModalOpen, setCategoriaModalOpen] = useState(false)
  const [guardandoCategoria, setGuardandoCategoria] = useState(false)
  const [errorCategoria, setErrorCategoria] = useState('')

  useEffect(() => {
    setUsuario(usuarioProp)
    setNuevaPassword('')
    setConfirmarPassword('')
    setErrorPassword('')
    setMostrarPassword(true)
  }, [usuarioProp])

  const diasReservados = entrenamientos.map((e) => e.dia)
  const diasReservadosSet = new Set(diasReservados)
  const puedeAnadir = diasReservados.length < 7

  const cargarEntrenamientos = useCallback(async (uid, signal) => {
    setCargandoEntrenamientos(true)
    try {
      const lista = await obtenerEntrenamientosUsuario(uid, { signal })
      setEntrenamientos(lista)
    } catch (err) {
      if (err?.name === 'AbortError') return
      setEntrenamientos([])
      setError(err.message || 'No se pudieron cargar los entrenamientos')
    } finally {
      if (!signal?.aborted) setCargandoEntrenamientos(false)
    }
  }, [])

  const cargarHistoriales = useCallback(async (uid, signal) => {
    setCargandoHistorial(true)
    setErrorHistorial('')
    try {
      const [historial, listaAsistencias] = await Promise.all([
        obtenerHistorialMembresiasUsuario(uid, { signal }),
        obtenerAsistenciasUsuarioAdmin(uid, { signal }),
      ])
      if (signal?.aborted) return
      setMembresias(historial.membresias ?? [])
      setActivacionesCount(
        historial.activacionesPlanCount != null
          ? Number(historial.activacionesPlanCount)
          : (historial.membresias ?? []).length,
      )
      setAsistencias(deduplicarRegistrosAsistencia(listaAsistencias))
    } catch (err) {
      if (err?.name === 'AbortError') return
      setMembresias([])
      setAsistencias([])
      setActivacionesCount(null)
      setErrorHistorial(
        err.message || 'No se pudo cargar el historial del usuario',
      )
    } finally {
      if (!signal?.aborted) setCargandoHistorial(false)
    }
  }, [])

  useEffect(() => {
    if (!usuario?.uid) return
    const controller = new AbortController()
    setError('')
    cargarEntrenamientos(usuario.uid, controller.signal)
    cargarHistoriales(usuario.uid, controller.signal)
    return () => controller.abort()
  }, [usuario?.uid, cargarEntrenamientos, cargarHistoriales])

  const recargarUsuario = useCallback(async () => {
    if (!usuario?.documento) return
    try {
      const res = await obtenerUsuarios({ documento: usuario.documento })
      if (res.usuarios?.[0]) setUsuario(res.usuarios[0])
    } catch (err) {
      setError(err.message || 'No se pudo actualizar los datos del usuario')
    }
  }, [usuario?.documento])

  const handleCloseActivarPlan = () => {
    if (planSubmitting) return
    setErrorPlan('')
    setActivarPlanOpen(false)
  }

  const handleActivarPlan = async ({
    planId,
    acompanantes = [],
    metodoPago,
    documentoReferidor,
  }) => {
    if (!usuario) return
    setErrorPlan('')
    setPlanSubmitting(true)

    try {
      const res = await activarPlanUsuario(
        usuario.uid,
        planId,
        acompanantes,
        metodoPago,
        undefined,
        { documentoReferidor },
      )
      const totalAtletas = 1 + (res?.acompanantes?.length ?? 0)
      let mensaje =
        totalAtletas > 1
          ? `Plan activado para ${totalAtletas} atletas (titular: ${usuario.nombre})`
          : `Plan activado para "${usuario.nombre}"`

      if (res?.descuentoReferidos?.descuentoAplicado > 0) {
        mensaje += ` · Descuento referidos aplicado`
      }
      if (res?.referidoCredito?.monto > 0) {
        mensaje += ` · Crédito otorgado a ${res.referidoCredito.referidorNombre || res.referidoCredito.referidorDocumento}`
      }

      toast.success(mensaje)
      setActivarPlanOpen(false)
      await recargarUsuario()
      if (usuario.uid) await cargarHistoriales(usuario.uid)
    } catch (err) {
      setErrorPlan(err.message || 'No se pudo activar el plan')
    } finally {
      setPlanSubmitting(false)
    }
  }

  const handleConfirmEliminarPlan = async () => {
    if (!usuario) return
    setPlanActionLoading(true)

    try {
      const res = await eliminarPlanUsuario(usuario.uid)
      const total = res?.eliminados ?? 1
      const esGrupo =
        total > 1 ||
        Boolean(usuario.planGrupo?.miembros?.length) ||
        usuario.rolEnPlan === 'beneficiario' ||
        usuario.rolEnPlan === 'titular'

      toast.success(
        esGrupo
          ? `Plan eliminado del grupo completo (${total} usuario(s)).`
          : `Plan eliminado para "${usuario.nombre}"`,
      )
      setEliminarPlanOpen(false)
      await recargarUsuario()
    } catch (err) {
      setError(err.message || 'No se pudo eliminar el plan del usuario')
    } finally {
      setPlanActionLoading(false)
    }
  }

  const handleCambiarPassword = async (event) => {
    event.preventDefault()
    if (!usuario?.uid || guardandoPassword) return

    const password = String(nuevaPassword || '')
    const confirmacion = String(confirmarPassword || '')

    if (password.length < 6) {
      setErrorPassword('La contraseña debe tener al menos 6 caracteres')
      return
    }
    if (password !== confirmacion) {
      setErrorPassword('Las contraseñas no coinciden')
      return
    }

    setGuardandoPassword(true)
    setErrorPassword('')
    try {
      await cambiarPasswordUsuario(usuario.uid, password)
      setNuevaPassword('')
      setConfirmarPassword('')
      toast.success(
        `Contraseña actualizada. Usuario de acceso: ${usuario.documento || '—'}`,
      )
    } catch (err) {
      setErrorPassword(err.message || 'No se pudo actualizar la contraseña')
    } finally {
      setGuardandoPassword(false)
    }
  }

  const cerrarModal = () => {
    setModalAbierto(false)
    setEntrenamientoEditar(null)
    setErrorModal('')
  }

  const abrirModalNuevo = () => {
    setEntrenamientoEditar(null)
    setErrorModal('')
    setModalAbierto(true)
  }

  const abrirEdicion = (item) => {
    setEntrenamientoEditar({
      dia: item.dia,
      titulo: item.titulo,
      actividad: item.actividad,
    })
    setErrorModal('')
    setModalAbierto(true)
  }

  const handleGuardar = async (datos) => {
    if (!usuario?.uid) return
    setGuardando(true)
    setErrorModal('')
    try {
      const guardado = await guardarEntrenamientoUsuarioAdmin(usuario.uid, datos)
      const diaAnterior = datos.diaAnterior
      setEntrenamientos((prev) => {
        const sinReemplazados = prev.filter(
          (e) => e.dia !== guardado.dia && e.dia !== diaAnterior,
        )
        const orden = {
          lunes: 0,
          martes: 1,
          miercoles: 2,
          jueves: 3,
          viernes: 4,
          sabado: 5,
          domingo: 6,
        }
        return [...sinReemplazados, guardado].sort(
          (a, b) => (orden[a.dia] ?? 99) - (orden[b.dia] ?? 99),
        )
      })
      cerrarModal()
    } catch (err) {
      setErrorModal(err.message || 'No se pudo guardar')
    } finally {
      setGuardando(false)
    }
  }

  const handleConfirmEliminar = async () => {
    if (!usuario?.uid || !eliminarDia) return
    setEliminando(true)
    try {
      await eliminarEntrenamientoUsuarioAdmin(usuario.uid, eliminarDia)
      setEntrenamientos((prev) => prev.filter((e) => e.dia !== eliminarDia))
      setEliminarDia(null)
    } catch (err) {
      setError(err.message || 'No se pudo eliminar')
    } finally {
      setEliminando(false)
    }
  }

  const planActivo = tienePlanActivo(usuario)
    ? usuario.planNombre || usuario.plan
    : planEstaVencido(usuario)
      ? 'Plan vencido'
      : null
  const handleGuardarCategoria = async ({ categoriaAtleta }) => {
    if (!usuario?.uid) return
    setErrorCategoria('')
    setGuardandoCategoria(true)
    try {
      await actualizarUsuario(usuario.uid, { categoriaAtleta })
      const parcial = { categoriaAtleta }
      setUsuario((prev) => (prev ? { ...prev, ...parcial } : prev))
      onUsuarioActualizado?.(parcial)
      setCategoriaModalOpen(false)
      toast.success(
        categoriaAtleta
          ? `Categoría actualizada: ${etiquetaCategoriaAtleta(categoriaAtleta)}`
          : 'Categoría Rangers quitada',
      )
    } catch (err) {
      setErrorCategoria(err.message || 'No se pudo guardar la categoría')
    } finally {
      setGuardandoCategoria(false)
    }
  }

  const loadingVisible =
    cargandoEntrenamientos ||
    cargandoHistorial ||
    guardando ||
    eliminando ||
    planSubmitting ||
    planActionLoading ||
    guardandoCategoria

  if (!usuario) return null

  return (
    <section className="pf-page__view">
      <header className="pf-page__view-header pf-usuario-detalle__header">
        <button
          type="button"
          className="pf-action-btn pf-action-btn--ghost pf-usuario-detalle__volver"
          onClick={onVolver}
          disabled={loadingVisible}
        >
          ← Volver a la lista
        </button>
        <div>
          <h1 className="pf-page__title">{usuario.nombre || 'Usuario'}</h1>
          <p className="pf-page__subtitle">
            Plan, historial de membresías, asistencias y cronograma
          </p>
        </div>
      </header>

      {error && (
        <p className="pf-entrenamientos__error" role="alert">
          {error}
        </p>
      )}

      <section className="pf-entrenamientos__perfil" aria-label="Datos del usuario">
        <div className="pf-entrenamientos__perfil-head">
          <div className="pf-entrenamientos__perfil-identidad">
            <div className="pf-entrenamientos__avatar-wrap">
              <div className="pf-entrenamientos__avatar">
                {usuario.profileImage ? (
                  <img src={usuario.profileImage} alt="" />
                ) : (
                  <UserIcon className="pf-entrenamientos__avatar-icon" />
                )}
              </div>
              {usuario.categoriaAtleta ? (
                <EscudoCategoria
                  categoria={usuario.categoriaAtleta}
                  size="md"
                  className="pf-entrenamientos__categoria-escudo"
                />
              ) : null}
            </div>
            <div>
              <h2 className="pf-entrenamientos__nombre">{usuario.nombre || '—'}</h2>
              <p className="pf-entrenamientos__doc">
                {usuario.tipoDocumento} {usuario.documento}
              </p>
              {usuario.categoriaAtleta ? (
                <p className="pf-entrenamientos__categoria">
                  Categoría{' '}
                  <strong>
                    {etiquetaCategoriaAtleta(usuario.categoriaAtleta)}
                  </strong>
                </p>
              ) : (
                <p className="pf-entrenamientos__categoria pf-entrenamientos__categoria--vacio">
                  Sin categoría asignada
                </p>
              )}
            </div>
          </div>
          <div className="pf-entrenamientos__perfil-actions">
            <button
              type="button"
              className="pf-action-btn"
              onClick={() => {
                setErrorCategoria('')
                setCategoriaModalOpen(true)
              }}
              disabled={loadingVisible}
            >
              {usuario.categoriaAtleta
                ? 'Actualizar categoría'
                : 'Definir categoría'}
            </button>
            <button
              type="button"
              className="pf-action-btn pf-action-btn--ghost"
              onClick={() => onEditar?.(usuario)}
              disabled={loadingVisible}
            >
              Editar usuario
            </button>
            <button
              type="button"
              className="pf-action-btn pf-action-btn--ghost pf-action-btn--danger"
              onClick={() => onEliminar?.(usuario)}
              disabled={loadingVisible}
            >
              Eliminar usuario
            </button>
            {puedeActivarPlan(usuario) ? (
              <button
                type="button"
                className="pf-action-btn"
                onClick={() => {
                  setErrorPlan('')
                  setActivarPlanOpen(true)
                }}
                disabled={loadingVisible}
              >
                {usuario.puedeRenovarPlan ? 'Renovar tiquetera' : 'Activar plan'}
              </button>
            ) : null}
            {usuario.planEstado === 'activo' ? (
              <button
                type="button"
                className="pf-action-btn pf-action-btn--ghost"
                onClick={() => setEliminarPlanOpen(true)}
                disabled={loadingVisible}
              >
                Eliminar plan
              </button>
            ) : null}
          </div>
        </div>

        <dl className="pf-entrenamientos__datos">
          <div>
            <dt>ID interno</dt>
            <dd>{usuario.id ?? '—'}</dd>
          </div>
          <div>
            <dt>Celular</dt>
            <dd>{usuario.celular || '—'}</dd>
          </div>
          <div>
            <dt>Correo</dt>
            <dd>{usuario.correo || '—'}</dd>
          </div>
          <div>
            <dt>Plan activo</dt>
            <dd>{planActivo || 'Sin plan'}</dd>
          </div>
          <div>
            <dt>Inicio plan</dt>
            <dd>{formatearFechaCuenta(usuario.fechaInicio)}</dd>
          </div>
          <div>
            <dt>Vigencia</dt>
            <dd>{formatearFechaCuenta(usuario.vigencia)}</dd>
          </div>
          <div>
            <dt>Miembro desde</dt>
            <dd>{formatearFechaCuenta(usuario.fechaCreacion)}</dd>
          </div>
          <div>
            <dt>Rol en plan</dt>
            <dd>
              {usuario.rolEnPlan
                ? usuario.rolEnPlan === 'titular'
                  ? planEstaVencido(usuario)
                    ? 'Titular (plan vencido)'
                    : 'Titular'
                  : planEstaVencido(usuario)
                    ? 'Beneficiario (plan vencido)'
                    : 'Beneficiario'
                : '—'}
            </dd>
          </div>
        </dl>

        <div className="pf-usuario-acceso">
          <h3 className="pf-entrenamientos__grupo-title">
            Acceso página pública
          </h3>
          <p className="pf-usuario-acceso__hint">
            Así inicia sesión el cliente en la web. La contraseña actual no se
            puede consultar (seguridad de Firebase); aquí puedes definir una
            nueva y verla mientras la escribes.
          </p>

          <dl className="pf-entrenamientos__datos pf-usuario-acceso__datos">
            <div>
              <dt>Tipo</dt>
              <dd>{usuario.tipoDocumento || '—'}</dd>
            </div>
            <div>
              <dt>Usuario (documento)</dt>
              <dd className="pf-usuario-acceso__valor">
                {usuario.documento || '—'}
              </dd>
            </div>
          </dl>

          <form
            className="pf-usuario-acceso__form"
            onSubmit={handleCambiarPassword}
          >
            <label className="pf-usuario-acceso__campo">
              <span>Nueva contraseña</span>
              <div className="pf-usuario-acceso__password-wrap">
                <input
                  type={mostrarPassword ? 'text' : 'password'}
                  value={nuevaPassword}
                  onChange={(e) => setNuevaPassword(e.target.value)}
                  minLength={6}
                  autoComplete="new-password"
                  disabled={guardandoPassword || loadingVisible}
                  placeholder="Mínimo 6 caracteres"
                />
                <button
                  type="button"
                  className="pf-usuario-acceso__toggle"
                  onClick={() => setMostrarPassword((v) => !v)}
                  disabled={guardandoPassword}
                >
                  {mostrarPassword ? 'Ocultar' : 'Ver'}
                </button>
              </div>
            </label>

            <label className="pf-usuario-acceso__campo">
              <span>Confirmar contraseña</span>
              <input
                type={mostrarPassword ? 'text' : 'password'}
                value={confirmarPassword}
                onChange={(e) => setConfirmarPassword(e.target.value)}
                minLength={6}
                autoComplete="new-password"
                disabled={guardandoPassword || loadingVisible}
                placeholder="Repite la contraseña"
              />
            </label>

            {errorPassword && (
              <p className="pf-entrenamientos__error" role="alert">
                {errorPassword}
              </p>
            )}

            <button
              type="submit"
              className="pf-action-btn"
              disabled={
                guardandoPassword ||
                loadingVisible ||
                !nuevaPassword ||
                !confirmarPassword
              }
            >
              {guardandoPassword ? 'Guardando…' : 'Cambiar contraseña'}
            </button>
          </form>
        </div>

        {usuario.planGrupo?.miembros?.length > 0 && (
          <div className="pf-entrenamientos__grupo">
            <h3 className="pf-entrenamientos__grupo-title">
              {planEstaVencido(usuario)
                ? usuario.planGrupo.tipo === 'titular'
                  ? 'Plan pareja vencido · titular'
                  : 'Plan pareja vencido · compañero(s)'
                : 'Grupo del plan'}
            </h3>
            <ul>
              {usuario.planGrupo.miembros.map((m) => (
                <li key={m.uid || m.documento}>
                  {m.nombre || '—'} · {m.documento || '—'}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="pf-entrenamientos__planes">
        <header className="pf-entrenamientos__planes-header">
          <div>
            <h2 className="pf-entrenamientos__planes-title">Planes de entrenamiento</h2>
            <p className="pf-entrenamientos__planes-meta">
              {entrenamientos.length} / 7 días programados
            </p>
          </div>
          {puedeAnadir && (
            <button
              type="button"
              className="pf-action-btn pf-entrenamientos__add-btn"
              onClick={abrirModalNuevo}
              disabled={loadingVisible}
            >
              <img src={addIcon} alt="" className="pf-entrenamientos__add-icon" />
              Añadir día
            </button>
          )}
        </header>

        <div className="pf-entrenamientos__week" aria-hidden="true">
          {DIAS_SEMANA.map((d) => (
            <span
              key={d.value}
              className={`pf-entrenamientos__pill${
                diasReservadosSet.has(d.value)
                  ? ' pf-entrenamientos__pill--active'
                  : ''
              }`}
            >
              {ABREV_DIA[d.value]}
            </span>
          ))}
        </div>

        {!cargandoEntrenamientos && entrenamientos.length === 0 && (
          <p className="pf-panel__empty">
            Este atleta aún no tiene días de entrenamiento. Usa «Añadir día» para
            crear su cronograma.
          </p>
        )}

        {entrenamientos.length > 0 && (
          <ul className="pf-entrenamientos__lista">
            {entrenamientos.map((item) => (
              <li key={item.dia} className="pf-entrenamientos__card-wrap">
                <button
                  type="button"
                  className="pf-entrenamientos__card"
                  onClick={() => abrirEdicion(item)}
                >
                  <span className="pf-entrenamientos__card-dia">
                    {item.diaLabel || item.dia}
                  </span>
                  <span className="pf-entrenamientos__card-titulo">
                    {item.titulo}
                  </span>
                  <p className="pf-entrenamientos__card-actividad">
                    {item.actividad}
                  </p>
                </button>
                <button
                  type="button"
                  className="pf-entrenamientos__card-delete"
                  aria-label={`Eliminar entrenamiento del ${item.diaLabel}`}
                  onClick={() => setEliminarDia(item.dia)}
                  disabled={loadingVisible}
                >
                  <img src={trashIcon} alt="" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {!puedeAnadir && entrenamientos.length === 7 && (
          <p className="pf-entrenamientos__completo">
            Semana completa — todos los días tienen entrenamiento
          </p>
        )}
      </section>

      <section
        className="pf-entrenamientos__planes pf-usuario-historial"
        aria-label="Historial de membresías"
      >
        <header className="pf-entrenamientos__planes-header">
          <div>
            <h2 className="pf-entrenamientos__planes-title">
              Historial de membresías
            </h2>
            <p className="pf-entrenamientos__planes-meta">
              {activacionesCount != null
                ? `${activacionesCount} activación${activacionesCount === 1 ? '' : 'es'} registrada${activacionesCount === 1 ? '' : 's'}`
                : 'Pagos y activaciones de plan'}
            </p>
          </div>
        </header>

        {errorHistorial && (
          <p className="pf-entrenamientos__error" role="alert">
            {errorHistorial}
          </p>
        )}

        {!cargandoHistorial && !errorHistorial && membresias.length === 0 && (
          <p className="pf-panel__empty">
            Este usuario aún no tiene activaciones de membresía registradas.
          </p>
        )}

        {!cargandoHistorial && membresias.length > 0 && (
          <div className="pf-usuario-historial__wrap">
            <table className="pf-usuario-historial__table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Plan</th>
                  <th>Monto</th>
                  <th>Método</th>
                  <th>Origen</th>
                  <th>Vigencia</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {membresias.map((pago) => (
                  <tr key={pago.id}>
                    <td data-label="Fecha">
                      {formatearFechaHoraCuenta(pago.creadoEn)}
                    </td>
                    <td data-label="Plan">
                      <span className="pf-usuario-historial__plan-nombre">
                        {pago.plan?.nombre || '—'}
                      </span>
                      {pago.plan?.duracion ? (
                        <span className="pf-usuario-historial__plan-meta">
                          {pago.plan.duracion}
                        </span>
                      ) : null}
                    </td>
                    <td data-label="Monto">
                      {formatearPrecioCuenta(
                        pago.montoPagado ?? pago.montoEsperado,
                      )}
                    </td>
                    <td data-label="Método">
                      {etiquetaMetodoPago(pago.metodoPago)}
                    </td>
                    <td data-label="Origen">
                      {etiquetaOrigenPago(pago.origen)}
                    </td>
                    <td data-label="Vigencia">
                      {formatearFechaCuenta(pago.plan?.fechaInicio)}
                      {' — '}
                      {formatearFechaCuenta(pago.plan?.vigencia)}
                    </td>
                    <td data-label="Estado">
                      <span
                        className={`pf-usuario-historial__estado pf-usuario-historial__estado--${
                          pago.estado || 'desconocido'
                        }`}
                      >
                        {pago.estado || '—'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section
        className="pf-entrenamientos__planes pf-usuario-historial"
        aria-label="Historial de asistencias"
      >
        <header className="pf-entrenamientos__planes-header">
          <div>
            <h2 className="pf-entrenamientos__planes-title">
              Historial de asistencias
            </h2>
            <p className="pf-entrenamientos__planes-meta">
              {asistencias.length} registro
              {asistencias.length === 1 ? '' : 's'}
            </p>
          </div>
        </header>

        {!cargandoHistorial && !errorHistorial && asistencias.length === 0 && (
          <p className="pf-panel__empty">
            Este usuario aún no tiene asistencias ni clases del día registradas.
          </p>
        )}

        {!cargandoHistorial && asistencias.length > 0 && (
          <div className="pf-usuario-historial__wrap">
            <table className="pf-usuario-historial__table">
              <thead>
                <tr>
                  <th>Fecha ingreso</th>
                  <th>Hora registro</th>
                  <th>Sede</th>
                  <th>Plan</th>
                  <th>Tipo</th>
                  <th>Valor</th>
                </tr>
              </thead>
              <tbody>
                {asistencias.map((item) => (
                  <tr
                    key={keyRegistroAsistencia(item)}
                    className={claseFilaAsistencia(item)}
                  >
                    <td data-label="Fecha ingreso">
                      {formatearFechaCuenta(
                        item.fecha
                          ? new Date(`${item.fecha}T12:00:00`).getTime()
                          : null,
                      )}
                    </td>
                    <td data-label="Hora registro">
                      {formatearFechaHoraCuenta(item.creadoEn)}
                    </td>
                    <td data-label="Sede">{item.sedeNombre || '—'}</td>
                    <td data-label="Plan">{item.planNombre || '—'}</td>
                    <td data-label="Tipo">
                      <span
                        className={`pf-usuario-historial__tipo pf-usuario-historial__tipo--${
                          item.tipoAcceso || 'membresia'
                        }`}
                      >
                        {etiquetaTipoAcceso(item.tipoAcceso)}
                      </span>
                    </td>
                    <td data-label="Valor">{formatearValorAsistencia(item)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AnadirCronogramaModal
        open={modalAbierto}
        onClose={cerrarModal}
        onSubmit={handleGuardar}
        submitting={guardando}
        error={errorModal}
        diasReservados={diasReservados}
        entrenamientoEditar={entrenamientoEditar}
      />

      <ActivarPlanModal
        open={activarPlanOpen}
        onClose={handleCloseActivarPlan}
        onSubmit={handleActivarPlan}
        submitting={planSubmitting}
        error={errorPlan}
        usuario={usuario}
      />

      <CategoriaAtletaModal
        open={categoriaModalOpen}
        onClose={() => {
          if (guardandoCategoria) return
          setCategoriaModalOpen(false)
          setErrorCategoria('')
        }}
        onSubmit={handleGuardarCategoria}
        submitting={guardandoCategoria}
        error={errorCategoria}
        usuario={usuario}
      />

      <ConfirmModal
        open={Boolean(eliminarDia)}
        onClose={() => setEliminarDia(null)}
        onConfirm={handleConfirmEliminar}
        title="Eliminar día de entrenamiento"
        message="¿Quitar este día del cronograma del atleta?"
        confirmLabel="Eliminar"
        variant="danger"
        loading={eliminando}
      />

      <ConfirmModal
        open={eliminarPlanOpen}
        onClose={() => setEliminarPlanOpen(false)}
        onConfirm={handleConfirmEliminarPlan}
        title="Eliminar plan"
        message={
          usuario
            ? usuario.planGrupo?.miembros?.length > 0 ||
              usuario.rolEnPlan === 'beneficiario' ||
              usuario.rolEnPlan === 'titular'
              ? `¿Eliminar el plan de "${usuario.nombre}"? Se quitará el plan a todo el grupo (titular y todos los beneficiarios) vinculado a este plan.`
              : `¿Seguro que quieres eliminar el plan asignado a "${usuario.nombre}"? Se borrarán plan, fecha de inicio y vigencia.`
            : ''
        }
        confirmLabel="Eliminar plan"
        variant="danger"
        loading={planActionLoading}
      />

      <LoadingOverlay
        visible={loadingVisible}
        label={
          guardandoCategoria
            ? 'Guardando categoría'
            : planSubmitting
              ? 'Activando plan'
              : planActionLoading
                ? 'Eliminando plan'
                : guardando
                  ? 'Guardando entrenamiento'
                  : eliminando
                    ? 'Eliminando'
                    : cargandoHistorial
                      ? 'Cargando historial'
                      : 'Cargando entrenamientos'
        }
      />
    </section>
  )
}

export default UsuarioDetalleGestion
