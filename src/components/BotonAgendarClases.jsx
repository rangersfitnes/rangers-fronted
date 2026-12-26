import { Link } from 'react-router-dom'
import { linkAgendaClase } from '../utils/agendaFechas.js'
import { sonidoEntradaAgenda } from '../utils/agendaSounds.js'
import './BotonAgendarClases.css'

/**
 * CTA destacado hacia /clases/agenda (opcional fecha + clase).
 * variant: hero | bar | inline
 */
export default function BotonAgendarClases({
  variant = 'hero',
  className = '',
  fecha = null,
  claseId = null,
  label = 'Agendar sesión de entrenamiento',
  sublabel = 'Elige clase, día y hora',
}) {
  const to = linkAgendaClase({ fecha, claseId })

  return (
    <Link
      to={to}
      onClick={sonidoEntradaAgenda}
      className={`boton-agendar-clases boton-agendar-clases--${variant} ${className}`.trim()}
    >
      <span className="boton-agendar-clases__glow" aria-hidden="true" />
      <span className="boton-agendar-clases__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
          <path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
        </svg>
      </span>
      <span className="boton-agendar-clases__copy">
        <strong>{label}</strong>
        {sublabel ? <small>{sublabel}</small> : null}
      </span>
      <span className="boton-agendar-clases__arrow" aria-hidden="true">
        →
      </span>
    </Link>
  )
}