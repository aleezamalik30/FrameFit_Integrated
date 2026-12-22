import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { getProductThumb, peekThumb, thumbKey } from '../scene/thumbRenderer.js'
import { slugForCategoryName } from '../config/brand.js'

/**
 * Tile with a picture rendered from the product's real 3D model (loaded only when scrolled into view).
 * Pass `design` to draw a saved design with its own colours (used by the Bag and Saved pages).
 */
export default function ProductThumb({ product, design }) {
  const key = thumbKey(product, design)
  const [src, setSrc] = useState(() => peekThumb(product, design))
  const [seen, setSeen] = useState(Boolean(src))
  const ref = useRef(null)

  useEffect(() => {
    setSrc(peekThumb(product, design))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    if (seen || !ref.current) return undefined
    const io = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && (setSeen(true), io.disconnect()),
      { rootMargin: '300px' }
    )
    io.observe(ref.current)
    return () => io.disconnect()
  }, [seen])

  useEffect(() => {
    if (!seen || src) return undefined
    let alive = true
    getProductThumb(product, design).then((u) => alive && setSrc(u || 'failed'))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen, src, key])

  return (
    <div className="thumb" ref={ref}>
      {src && src !== 'failed' ? (
        <img src={src} alt="" />
      ) : (
        <span className={`thumb-ph ${src === 'failed' ? '' : 'is-loading'}`}>
          <Icon name={slugForCategoryName(product.category)} size={44} strokeWidth={1.2} />
        </span>
      )}
    </div>
  )
}
