import { useEffect, useMemo, useRef } from 'react'
import Viewer from '../scene/Viewer.jsx'
import { buildDesign } from '../state/store.js'
import WebGLGuard from './WebGLGuard.jsx'
import { useAccessibility } from '../state/AccessibilityContext.jsx'

/** Read-only, slowly turning 3D product for the homepage hero. `color` recolours the main part live. */
export default function HeroScene({ product, color }) {
  const { reducedMotion } = useAccessibility()
  const wrap = useRef(null)

  // Let the mouse wheel scroll the PAGE instead of zooming the 3D model (drag still rotates).
  useEffect(() => {
    const el = wrap.current
    if (!el) return undefined
    const stop = (e) => e.stopPropagation()
    el.addEventListener('wheel', stop, { capture: true, passive: true })
    return () => el.removeEventListener('wheel', stop, { capture: true })
  }, [])
  const design = useMemo(() => {
    const d = buildDesign(product)
    d.selected = null
    const main = product.parts[0]
    if (color && d.parts[main]) d.parts[main] = { ...d.parts[main], color }
    return d
  }, [product, color])

  return (
    <div ref={wrap} className="hero-viewer">
    <WebGLGuard>
    <Viewer
      product={product}
      design={design}
      onPick={() => {}}
      view="reset"
      light={1.25}
      lightAngle={40}
      spin={!reducedMotion}
      scale={1}
    />
    </WebGLGuard>
    </div>
  )
}
