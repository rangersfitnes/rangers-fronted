import UserIcon from './icons/UserIcon.jsx'
import { useDiaColombia } from '../hooks/useDiaColombia.js'
import {
  DIAS_PROXIMO_A_VENCER,
  obtenerEstadoDiasVigencia,
} from '../utils/planVigenciaUtils.js'
import { formatearPrecioCuenta } from '../pages/cuenta/cuentaUtils.js'
import EscudoCategoria from './EscudoCategoria.jsx'
import './UsuariosTable.css'

const TIPO_LABEL = {
  CC: 'CC',
  TI: 'TI',
  CE: 'CE',
  PA: 'PA',
}

function formatearFecha(ms) {
  if (!ms) return '—'
  return new Date(ms).toLocaleDateString('es-CO', {
    timeZone: 'America/Bogota',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function formatearFechaHora(ms) {
  if (!ms) return ''
  return new Date(ms).toLocaleString('es-CO', {
    timeZone: 'America/Bogota',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatearPagoUsuario(usuario) {
  const monto = usuario.valorPagadoActivacion
  if (monto == null || !Number.isFinite(Number(monto))) return '—'
  return formatearPrecioCuenta(monto)
}

function tituloPagoUsuario(usuario) {
  const partes = []
  if (usuario.metodoPagoActivacion) {
    partes.push(`Método: ${usuario.metodoPagoActivacion}`)
  }
  if (usuario.origenPago) {
    partes.push(`Origen: ${usuario.origenPago}`)
  }
  if (usuario.rolEnPlan === 'beneficiario') {
    partes.push('Pago registrado en el titular del plan')
  }
  return partes.length ? partes.join(' · ') : undefined
}

function UsuarioAvatar({ profileImage, nombre, small = false }) {
  const clase = small
    ? 'usuarios-table__avatar usuarios-table__avatar--sm'
    : 'usuarios-table__avatar'

  return (
    <span
      className={clase}
      title={nombre || undefined}
      aria-hidden={profileImage ? undefined : true}
    >
      {profileImage ? (
        <img src={profileImage} alt="" className="usuarios-table__avatar-img" />
      ) : (
        <UserIcon className="usuarios-table__avatar-icon" />
      )}
    </span>
  )
}

function PlanGrupoCelda({ planGrupo, rolEnPlan }) {
  if (!planGrupo?.miembros?.length) {
    return <span className="usuarios-table__grupo-empty">—</span>
  }

  const etiquetaMiembro =
    planGrupo.tipo === 'titular' ? 'Titular' : 'Beneficiario'

  return (
    <div className="usuarios-table__grupo">
      {rolEnPlan && (
        <span className={`usuarios-table__grupo-rol usuarios-table__grupo-rol--${rolEnPlan}`}>
          {rolEnPlan === 'titular' ? 'Titular' : 'Beneficiario'}
        </span>
      )}
      <ul className="usuarios-table__grupo-list">
        {planGrupo.miembros.map((m) => (
          <li key={m.uid || m.documento} className="usuarios-table__grupo-item">
            <UsuarioAvatar
              profileImage={m.profileImage}
              nombre={m.nombre}
              small
            />
            <span className="usuarios-table__grupo-item-label">
              {etiquetaMiembro}:
            </span>
            <span className="usuarios-table__grupo-item-nombre">
              {m.nombre || 'Sin nombre'}
            </span>
            {m.documento && (
              <span className="usuarios-table__grupo-item-doc">{m.documento}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function TiqueteraSaldoCelda({ usuario, planEstado }) {
  const esTiqueteraActiva =
    planEstado === 'activo' &&
    (usuario.planTipo === 'tiquetera' ||
      Number.isFinite(usuario.entradasIncluidas))

  if (!esTiqueteraActiva || !Number.isFinite(usuario.entradasIncluidas)) {
    return <span className="usuarios-table__tiquetera-empty">—</span>
  }

  const incluidas = Number(usuario.entradasIncluidas) || 0
  const usadas = Number.isFinite(usuario.entradasUsadas)
    ? Number(usuario.entradasUsadas)
    : Math.max(0, incluidas - (Number(usuario.entradasRestantes) || 0))
  const disponibles = Number.isFinite(usuario.entradasRestantes)
    ? Number(usuario.entradasRestantes)
    : Math.max(0, incluidas - usadas)

  return (
    <div
      className="usuarios-table__tiquetera"
      title={`Tiquetera: ${usadas} consumida${usadas === 1 ? '' : 's'} · ${disponibles} disponible${disponibles === 1 ? '' : 's'} de ${incluidas}`}
    >
      <span className="usuarios-table__tiquetera-badge">Tiquetera</span>
      <span className="usuarios-table__tiquetera-line">
        <strong>{usadas}</strong> consumida{usadas === 1 ? '' : 's'}
      </span>
      <span
        className={`usuarios-table__tiquetera-line${
          disponibles === 0 ? ' usuarios-table__tiquetera-line--agotada' : ''
        }`}
      >
        <strong>{disponibles}</strong> disponible{disponibles === 1 ? '' : 's'}
      </span>
      <span className="usuarios-table__tiquetera-meta">de {incluidas}</span>
    </div>
  )
}

function DiasVigenciaCelda({ planEstado, vigencia }) {
  const info = obtenerEstadoDiasVigencia(planEstado, vigencia)

  if (info.estado === 'sin_plan') {
    return <span className="usuarios-table__dias-empty">—</span>
  }

  const claseEstado =
    info.estado === 'vencido'
      ? 'usuarios-table__dias--vencido'
      : info.estado === 'proximo'
        ? 'usuarios-table__dias--proximo'
        : 'usuarios-table__dias--ok'

  return (
    <div
      className={`usuarios-table__dias ${claseEstado}`}
      title={
        info.estado === 'proximo'
          ? `Quedan ${info.etiquetaDias} · próximo a vencer (≤ ${DIAS_PROXIMO_A_VENCER} días)`
          : info.estado === 'vencido'
            ? 'El plan ya no está vigente'
            : `Quedan ${info.etiquetaDias} de vigencia`
      }
    >
      <strong>{info.etiquetaDias}</strong>
      <span className="usuarios-table__dias-estado">{info.etiquetaEstado}</span>
    </div>
  )
}

function UsuariosTable({ usuarios, onRowClick }) {
  // Fuerza recálculo visual cuando cambia el día en Colombia.
  const diaColombia = useDiaColombia()

  const handleClick = (event, usuario) => {
    onRowClick?.(usuario, { x: event.clientX, y: event.clientY })
  }

  return (
    <div className="usuarios-table-wrapper" data-dia-colombia={diaColombia}>
      <table className="usuarios-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Nombre</th>
            <th>Categoría</th>
            <th>Tipo</th>
            <th>Documento</th>
            <th>Celular</th>
            <th>Plan</th>
            <th>Tiquetera</th>
            <th>Método pago</th>
            <th>Valor pagado</th>
            <th>Fecha pago</th>
            <th>Grupo del plan</th>
            <th>Inicio</th>
            <th>Vigencia</th>
            <th>Días restantes</th>
            <th>Vigencia admin.</th>
            <th>Creado</th>
          </tr>
        </thead>
        <tbody>
          {usuarios.map((u) => {
            const planEstado = u.planEstado ?? (u.plan ? 'activo' : 'sin_plan')
            const planLabel =
              planEstado === 'vencido'
                ? 'Plan vencido'
                : planEstado === 'activo'
                  ? u.planNombre || u.plan
                  : 'Inactivo'

            return (
              <tr
                key={`${u.uid}-${diaColombia}`}
                className="usuarios-table__row"
                onClick={(e) => handleClick(e, u)}
              >
                <td className="usuarios-table__id">{u.id ?? '—'}</td>
                <td className="usuarios-table__nombre">
                  <span className="usuarios-table__nombre-wrap">
                    <UsuarioAvatar
                      profileImage={u.profileImage}
                      nombre={u.nombre}
                    />
                    <span>{u.nombre || '—'}</span>
                  </span>
                </td>
                <td className="usuarios-table__categoria">
                  {u.categoriaAtleta ? (
                    <EscudoCategoria categoria={u.categoriaAtleta} size="sm" />
                  ) : (
                    <span className="usuarios-table__dias-empty">—</span>
                  )}
                </td>
                <td>{TIPO_LABEL[u.tipoDocumento] || u.tipoDocumento || '—'}</td>
                <td className="usuarios-table__doc">{u.documento || '—'}</td>
                <td className="usuarios-table__cel">{u.celular || '—'}</td>
                <td>
                  <span
                    className={`usuarios-table__badge usuarios-table__badge--${
                      planEstado === 'activo'
                        ? 'activo'
                        : planEstado === 'vencido'
                          ? 'vencido'
                          : 'inactivo'
                    }`}
                    title={
                      planEstado === 'activo'
                        ? `Plan: ${planLabel}`
                        : planEstado === 'vencido'
                          ? `Plan vencido${u.vigencia ? ` · ${formatearFecha(u.vigencia)}` : ''}`
                          : 'Sin plan activo'
                    }
                  >
                    {planLabel}
                  </span>
                </td>
                <td className="usuarios-table__tiquetera-cell">
                  <TiqueteraSaldoCelda usuario={u} planEstado={planEstado} />
                </td>
                <td className="usuarios-table__pago-metodo">
                  {u.metodoPagoActivacion || '—'}
                </td>
                <td className="usuarios-table__pago-monto" title={tituloPagoUsuario(u)}>
                  {formatearPagoUsuario(u)}
                </td>
                <td>
                  <span
                    className="usuarios-table__fecha-cell"
                    title={
                      u.fechaPagoActivacion
                        ? formatearFechaHora(u.fechaPagoActivacion)
                        : u.ultimaActivacionEn
                          ? formatearFechaHora(u.ultimaActivacionEn)
                          : undefined
                    }
                  >
                    {formatearFecha(
                      u.fechaPagoActivacion || u.ultimaActivacionEn,
                    )}
                  </span>
                </td>
                <td className="usuarios-table__grupo-cell">
                  <PlanGrupoCelda
                    planGrupo={u.planGrupo}
                    rolEnPlan={u.rolEnPlan}
                  />
                </td>
                <td>
                  <span className="usuarios-table__fecha-cell">
                    {planEstado === 'sin_plan' ? '—' : formatearFecha(u.fechaInicio)}
                  </span>
                </td>
                <td>
                  <span className="usuarios-table__fecha-cell">
                    {planEstado === 'sin_plan' ? '—' : formatearFecha(u.vigencia)}
                  </span>
                </td>
                <td className="usuarios-table__dias-cell">
                  <DiasVigenciaCelda
                    planEstado={planEstado}
                    vigencia={u.vigencia}
                  />
                </td>
                <td>
                  {planEstado === 'activo' && u.vigenciaModificada ? (
                    <span
                      className="usuarios-table__vigencia-modificada"
                      title={
                        u.ultimaModificacionVigencia?.causal
                          ? `Causal: ${u.ultimaModificacionVigencia.causal}`
                          : 'Vigencia modificada administrativamente'
                      }
                    >
                      Modificada
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td>{formatearFecha(u.fechaCreacion)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default UsuariosTable
