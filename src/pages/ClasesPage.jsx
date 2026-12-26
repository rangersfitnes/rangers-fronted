import { useEffect, useState } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { colors } from '../variables/colors.jsx'
import ClasesSemana from '../components/ClasesSemana.jsx'
import AgendaClasesPanel from '../components/AgendaClasesPanel.jsx'
import EntrenamientoLibreModal from '../components/EntrenamientoLibreModal.jsx'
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