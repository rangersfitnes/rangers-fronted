import { useEffect, useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { colors } from '../variables/colors.jsx'
import ClasesSemana from '../components/ClasesSemana.jsx'
import AgendaClasesPanel from '../components/AgendaClasesPanel.jsx'
import EntrenamientoLibreModal from '../components/EntrenamientoLibreModal.jsx'
import BotonAgendarClases from '../components/BotonAgendarClases.jsx'
import { hoyIsoColombia } from '../utils/agendaFechas.js'
import clasesBg from '../assets/images/hero/bk_home_user.webp'
import './ClasesPage.css'

function ClasesPage() {
  const { pathname } = useLocation()
  const esAgenda = pathname.includes('/agenda')
  const [modalAbierto, setModalAbierto] = useState(!esAgenda)

  useEffect(() => {
    window.scrollTo(0, 0)
    setModalAbierto(!pathname.includes('/agenda'))
  }, [pathname])

  return (
    <main
      className="clases-page"
      style={{ backgroundColor: colors.page_background }}
    >
      <div
        className="clases-page__background"
        style={{ backgroundImage: `url(${clasesBg})` }}
      />
      <div
        className="clases-page__overlay"
        style={{ backgroundColor: colors.overlay_dark }}
      />

      <div className="clases-page__content">
        {!esAgenda ? (
          <div className="clases-page__agendar-float">
            <BotonAgendarClases
              variant="bar"
              fecha={hoyIsoColombia()}
              sublabel="Cupos por horario cada día"
            />
          </div>
        ) : null}

        <nav className="clases-page__tabs" aria-label="Secciones de clases">
          <NavLink
            to="/clases"
            end
            className={({ isActive }) =>
              `clases-page__tab ${isActive ? 'is-active' : ''}`
            }
          >
            Cronograma
          </NavLink>
          <NavLink
            to="/clases/agenda"
            className={({ isActive }) =>
              `clases-page__tab ${isActive ? 'is-active' : ''}`
            }
          >
            Agendar asistencia
          </NavLink>
        </nav>

        <Routes>
          <Route index element={<ClasesSemana />} />
          <Route path="agenda" element={<AgendaClasesPanel />} />
        </Routes>
      </div>

      <EntrenamientoLibreModal
        open={modalAbierto}
        onClose={() => setModalAbierto(false)}
      />
    </main>
  )
}

export default ClasesPage