import { useEffect, useRef, useState } from 'react'

const supportsWebGL = () => {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

/**
 * Wraps a 3D view with two safety nets:
 *  1. no WebGL at all  -> a clear message instead of a blank or crashed page
 *  2. the graphics context is lost (tab sleeping, GPU reset) -> a message and a one-click reload
 */
export default function WebGLGuard({ children }) {
  const [supported] = useState(supportsWebGL)
  const [lost, setLost] = useState(false)
  const [run, setRun] = useState(0)
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const onLost = (e) => {
      e.preventDefault() // lets the browser restore the context if it can
      setLost(true)
    }
    const onRestored = () => {
      setLost(false)
      setRun((n) => n + 1)
    }
    // these events do not bubble, so listen during the capture phase on the wrapper
    el.addEventListener('webglcontextlost', onLost, true)
    el.addEventListener('webglcontextrestored', onRestored, true)
    return () => {
      el.removeEventListener('webglcontextlost', onLost, true)
      el.removeEventListener('webglcontextrestored', onRestored, true)
    }
  }, [supported])

  if (!supported) {
    return (
      <div className="gl-guard gl-fallback" role="alert">
        <p><strong>3D preview isn’t available here.</strong></p>
        <p className="muted small">This browser or device doesn’t support WebGL. Try Chrome, Edge or Firefox, or turn on hardware acceleration.</p>
      </div>
    )
  }

  return (
    <div className="gl-guard" ref={ref}>
      {lost && (
        <div className="gl-fallback is-overlay" role="alert">
          <p><strong>The 3D view paused.</strong></p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => { setLost(false); setRun((n) => n + 1) }}>
            Reload 3D view
          </button>
        </div>
      )}
      <div className="gl-guard" key={run}>{children}</div>
    </div>
  )
}
