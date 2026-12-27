import {
  escudoCategoriaSrc,
  etiquetaCategoriaAtleta,
  normalizarCategoriaAtleta,
} from '../constants/categoriaAtleta.js'
import './EscudoCategoria.css'

const SIZE_CLASS = {
  sm: 'escudo-categoria--sm',
  md: 'escudo-categoria--md',
  lg: 'escudo-categoria--lg',
  xl: 'escudo-categoria--xl',
}

export default function EscudoCategoria({
  categoria,
  size = 'md',
  showLabel = false,
  className = '',
}) {
  const key = normalizarCategoriaAtleta(categoria)
  if (!key) return null

  const src = escudoCategoriaSrc(key)
  const label = etiquetaCategoriaAtleta(key)
  const sizeClass = SIZE_CLASS[size] || SIZE_CLASS.md

  return (
    <span
      className={`escudo-categoria ${sizeClass} escudo-categoria--${key} ${className}`.trim()}
      title={label || undefined}
    >
      <img
        src={src}
        alt={label ? `Categoría ${label}` : ''}
        className="escudo-categoria__img"
        draggable={false}
        loading="lazy"
      />
      {showLabel && label ? (
        <span className="escudo-categoria__label">{label}</span>
      ) : null}
    </span>
  )
}