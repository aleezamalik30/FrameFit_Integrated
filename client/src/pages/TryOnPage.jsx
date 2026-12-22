import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { assetUrl } from '../lib/frames.js'
import { money } from '../config/brand.js'
import { useCart } from '../state/CartContext.jsx'
import { TryOnEngine } from '../tryon/TryOnEngine.js'
import { createTracker } from '../tryon/tracker.js'

const FALLBACK_MODEL = '/models/glasses-aviator.glb'
const FINISH_LABEL = { matte: 'Matte', glossy: 'Glossy', metallic: 'Metal', glass: 'Glass' }

const cameraError = (e) => {
  if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError')
    return 'Camera access was blocked. Click the camera icon in the address bar, choose Allow, then try again.'
  if (e.name === 'NotFoundError') return 'No camera was found on this device. You can try a photo instead.'
  if (e.name === 'NotReadableError') return 'The camera is being used by another app or tab. Close it and try again.'
  return e.message || 'The camera could not be started.'
}

export default function TryOnPage() {
  const { id } = useParams()
  const { add } = useCart()
  const video = useRef(null)
  const photo = useRef(null)
  const canvas = useRef(null)
  const engine = useRef(null)
  const tracker = useRef(null)
  const photoTracker = useRef(null)
  const photoLandmarks = useRef(null)
  const stream = useRef(null)
  const raf = useRef(0)
  const lastLandmarks = useRef(null)
  const lastMatrix = useRef(null)
  const stillMatrix = useRef(null)
  const lastTime = useRef(-1)
  const trackingRef = useRef(false)
  const lostSince = useRef(0)

  const [frame, setFrame] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [mode, setMode] = useState('idle') // idle | starting | camera | photo
  const [message, setMessage] = useState('')
  const [tracking, setTracking] = useState(false)
  const [searching, setSearching] = useState(false)
  const [mediaSize, setMediaSize] = useState({ w: 16, h: 9 })
  const [snapshot, setSnapshot] = useState('')
  const [added, setAdded] = useState(false)
  const [sel, setSel] = useState({ colour: 0, lens: 0, finish: 0 })
  const [fit, setFit] = useState({ size: 1, lift: 0 })

  /* ---------- load the product ---------- */
  useEffect(() => {
    let live = true
    api.frame(id).then((f) => live && setFrame(f)).catch((e) => live && setLoadError(e.message))
    return () => {
      live = false
    }
  }, [id])

  /* ---------- create the 3D engine once ---------- */
  useEffect(() => {
    try {
      engine.current = new TryOnEngine(canvas.current)
      // developer hook: open /try-on/<id>?debug to poke the engine from the browser console
      if (new URLSearchParams(window.location.search).has('debug')) window.__tryOn = engine.current
    } catch {
      setMessage('3D graphics are not available in this browser, so the try-on cannot run.')
    }
    return () => {
      stopCamera()
      photoTracker.current?.landmarker?.close?.()
      engine.current?.dispose()
      engine.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------- load this frame's 3D model ---------- */
  useEffect(() => {
    if (!frame || !engine.current) return undefined
    let live = true
    const url = frame.modelUrl ? assetUrl(frame.modelUrl) : FALLBACK_MODEL
    engine.current
      .setModel(url, frame.modelConfig)
      .catch(() => {
        if (url === FALLBACK_MODEL) throw new Error('model')
        setMessage('This product’s 3D model could not be loaded, so a standard model is shown.')
        return engine.current.setModel(FALLBACK_MODEL)
      })
      .then(() => live && refreshStill())
      .catch(() => live && setMessage('The 3D model could not be loaded.'))
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame])

  /* ---------- colours, lens and fit -> engine ---------- */
  useEffect(() => {
    if (!frame || !engine.current) return
    const colour = frame.colours?.[sel.colour]
    const lens = frame.lensTints?.[sel.lens]
    const finish = frame.materials?.[sel.finish]
    engine.current.setStyle({ frameHex: colour?.hex, lensHex: lens?.hex || '#dce6f1', finish })
    engine.current.setFit({ size: fit.size, lift: fit.lift })
    refreshStill()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame, sel, fit])

  // In photo mode nothing animates, so redraw once whenever something changes.
  const refreshStill = useCallback(() => {
    if (mode === 'photo' && engine.current && photoLandmarks.current) engine.current.renderStill(photoLandmarks.current, photo.current, stillMatrix.current)
  }, [mode])
  useEffect(() => {
    refreshStill()
  }, [refreshStill])

  function stopCamera() {
    cancelAnimationFrame(raf.current)
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    tracker.current?.landmarker?.close?.()
    tracker.current = null
    if (video.current) video.current.srcObject = null
    trackingRef.current = false
    lastLandmarks.current = null
  }

  /* ---------- live camera ---------- */
  const startCamera = async () => {
    if (!engine.current) return
    setSnapshot('')
    try {
      if (!window.isSecureContext) throw new Error('Camera access needs a secure page. Open FrameFit at http://localhost:5173 or over HTTPS.')
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot access the camera. Try a recent Chrome or Edge.')
      setMode('starting')
      setMessage('Waiting for camera permission…')
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      })
      video.current.srcObject = stream.current
      await video.current.play()
      setMediaSize({ w: video.current.videoWidth || 16, h: video.current.videoHeight || 9 })
      setMode('camera')
      setMessage('Loading face tracking…')
      const t = await createTracker('VIDEO')
      tracker.current = t
      engine.current.setFaceTopology(t.triangles)
      setMessage('')
      loop()
    } catch (e) {
      stopCamera()
      setMode('idle')
      setMessage(cameraError(e))
    }
  }

  const loop = () => {
    const v = video.current
    const eng = engine.current
    if (!v || !eng || !stream.current) return
    if (v.readyState >= 2 && v.videoWidth) {
      eng.resize(v.videoWidth, v.videoHeight)
      let landmarks = lastLandmarks.current
      if (tracker.current && v.currentTime !== lastTime.current) {
        lastTime.current = v.currentTime
        try {
          const result = tracker.current.landmarker.detectForVideo(v, performance.now())
          landmarks = result.faceLandmarks?.[0] || null
          lastLandmarks.current = landmarks
          lastMatrix.current = result.facialTransformationMatrixes?.[0]?.data || null
        } catch {
          landmarks = null
        }
      }
      eng.update(landmarks, v, performance.now() / 1000, lastMatrix.current)

      const found = Boolean(landmarks)
      if (found !== trackingRef.current) {
        trackingRef.current = found
        setTracking(found)
      }
      // only nag about a missing face after it has been gone for a moment
      if (found) lostSince.current = 0
      else if (!lostSince.current) lostSince.current = performance.now()
      setSearching((s) => {
        const next = !found && performance.now() - lostSince.current > 1200
        return s === next ? s : next
      })
    }
    raf.current = requestAnimationFrame(loop)
  }

  /* ---------- try with a photo instead ---------- */
  const usePhoto = async (file) => {
    if (!file || !engine.current) return
    stopCamera()
    setSnapshot('')
    setMode('starting')
    setMessage('Finding your face in the photo…')
    try {
      const url = URL.createObjectURL(file)
      const img = photo.current
      await new Promise((resolve, reject) => {
        img.onload = resolve
        img.onerror = () => reject(new Error('That file could not be read as an image.'))
        img.src = url
      })
      if (!photoTracker.current) photoTracker.current = await createTracker('IMAGE')
      engine.current.setFaceTopology(photoTracker.current.triangles)
      const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight))
      const w = Math.round(img.naturalWidth * scale)
      const h = Math.round(img.naturalHeight * scale)
      setMediaSize({ w, h })
      engine.current.resize(w, h)
      const result = photoTracker.current.landmarker.detect(img)
      photoLandmarks.current = result.faceLandmarks?.[0] || null
      stillMatrix.current = result.facialTransformationMatrixes?.[0]?.data || null
      setMode('photo')
      setTracking(Boolean(photoLandmarks.current))
      setMessage(photoLandmarks.current ? '' : 'No face was found in that photo. Try a clear, front-facing picture.')
      engine.current.renderStill(photoLandmarks.current, img, stillMatrix.current)
    } catch (e) {
      setMode('idle')
      setMessage(e.message || 'The photo could not be used.')
    }
  }

  /* ---------- snapshot ---------- */
  const takeSnapshot = () => {
    const c = canvas.current
    const media = mode === 'camera' ? video.current : photo.current
    if (!c || !media) return
    const out = document.createElement('canvas')
    out.width = c.width
    out.height = c.height
    const x = out.getContext('2d')
    if (mode === 'camera') {
      x.translate(out.width, 0)
      x.scale(-1, 1)
    }
    x.drawImage(media, 0, 0, out.width, out.height)
    x.drawImage(c, 0, 0)
    setSnapshot(out.toDataURL('image/png'))
  }

  if (loadError)
    return (
      <main className="page narrow">
        <h1>Product unavailable</h1>
        <p role="alert">{loadError}</p>
        <Link className="btn btn-outline" to="/explore">Back to glasses</Link>
      </main>
    )

  const live = mode === 'camera' || mode === 'photo'
  const mirrored = mode === 'camera'
  const colours = frame?.colours || []
  const lenses = frame?.lensTints || []
  const finishes = frame?.materials || []

  return (
    <main className="page tryon">
      <nav className="crumbs muted small">
        <Link to="/">Home</Link> / <Link to="/explore">Glasses</Link> / {frame ? <Link to={`/product/${frame._id}`}>{frame.name}</Link> : '…'} / Try on
      </nav>

      <div className="tryon-layout">
        <section aria-label="Virtual try-on">
          <div className={`tryon-stage ${mirrored ? 'is-mirrored' : ''}`} style={{ aspectRatio: `${mediaSize.w} / ${mediaSize.h}` }}>
            <video ref={video} className="tryon-media" muted playsInline style={{ display: mode === 'camera' || mode === 'starting' ? 'block' : 'none' }} />
            <img ref={photo} className="tryon-media" alt="Your uploaded photo" style={{ display: mode === 'photo' ? 'block' : 'none' }} />
            <canvas ref={canvas} className="tryon-canvas" aria-label="Glasses shown on your face" />

            {!live && (
              <div className="tryon-start">
                <h2>See them on you</h2>
                <p className="muted">Your camera is used only in this browser. Nothing is uploaded.</p>
                <div className="tryon-start-actions">
                  <button type="button" className="btn btn-primary" onClick={startCamera} disabled={mode === 'starting' || !frame}>
                    {mode === 'starting' ? 'Starting…' : 'Turn on camera'}
                  </button>
                  <label className="btn btn-outline file-btn">
                    Use a photo
                    <input type="file" accept="image/*" hidden onChange={(e) => usePhoto(e.target.files?.[0])} />
                  </label>
                </div>
              </div>
            )}

            {live && (
              <>
                <p className={`tryon-chip ${tracking ? 'is-ok' : ''}`} role="status">
                  {tracking ? 'Face found' : mode === 'photo' ? 'No face found' : searching ? 'Face not found. Look at the camera and add some light.' : 'Looking for your face…'}
                </p>
                <div className="tryon-bar">
                  <button type="button" className="btn btn-primary btn-sm" onClick={takeSnapshot} disabled={!tracking}>Take photo</button>
                  {mode === 'camera' ? (
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => { stopCamera(); setMode('idle'); setTracking(false) }}>Turn off camera</button>
                  ) : (
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => { setMode('idle'); setTracking(false); photoLandmarks.current = null }}>Choose another</button>
                  )}
                </div>
              </>
            )}
          </div>
          <p className={`tryon-message ${message ? 'is-shown' : ''}`} role="status" aria-live="polite">{message}</p>
        </section>

        <aside className="tryon-panel" aria-label="Product options">
          <p className="eyebrow">Virtual try-on</p>
          <h1>{frame?.name || 'Loading…'}</h1>
          {frame && <p className="tryon-price">{money(frame.price)}</p>}

          {colours.length > 0 && (
            <fieldset className="opt">
              <legend>Frame colour <span className="muted">{colours[sel.colour]?.name}</span></legend>
              <div className="tf-row">
                {colours.map((c, i) => (
                  <button key={c.hex + i} type="button" className={`tf-swatch ${sel.colour === i ? 'is-selected' : ''}`} style={{ '--sw': c.hex }} aria-label={c.name} aria-pressed={sel.colour === i} data-tip={c.name} onClick={() => setSel((s) => ({ ...s, colour: i }))} />
                ))}
              </div>
            </fieldset>
          )}

          {lenses.length > 0 && (
            <fieldset className="opt">
              <legend>Lens <span className="muted">{lenses[sel.lens]?.name}</span></legend>
              <div className="tf-row">
                {lenses.map((c, i) => (
                  <button key={c.hex + i} type="button" className={`tf-swatch ${sel.lens === i ? 'is-selected' : ''}`} style={{ '--sw': c.hex }} aria-label={`${c.name} lens`} aria-pressed={sel.lens === i} data-tip={c.name} onClick={() => setSel((s) => ({ ...s, lens: i }))} />
                ))}
              </div>
            </fieldset>
          )}

          {finishes.length > 1 && (
            <fieldset className="opt">
              <legend>Finish</legend>
              <div className="tf-row">
                {finishes.map((f, i) => (
                  <button key={f} type="button" className={`tf-pill ${sel.finish === i ? 'is-selected' : ''}`} aria-pressed={sel.finish === i} onClick={() => setSel((s) => ({ ...s, finish: i }))}>
                    {FINISH_LABEL[f] || f}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset className="opt">
            <legend>Fit <button type="button" className="link-btn" onClick={() => setFit({ size: 1, lift: 0 })}>Reset</button></legend>
            <label className="slider">
              <span>Size</span>
              <input type="range" min="0.85" max="1.15" step="0.01" value={fit.size} onChange={(e) => setFit((f) => ({ ...f, size: Number(e.target.value) }))} />
              <output>{Math.round(fit.size * 100)}%</output>
            </label>
            <label className="slider">
              <span>Height</span>
              <input type="range" min="-0.8" max="0.8" step="0.05" value={fit.lift} onChange={(e) => setFit((f) => ({ ...f, lift: Number(e.target.value) }))} />
              <output>{fit.lift > 0 ? '+' : ''}{fit.lift.toFixed(2)} cm</output>
            </label>
            <p className="muted small">Adjust if the frame sits too high or low on your nose.</p>
          </fieldset>

          <div className="tryon-cta">
            <button type="button" className="btn btn-primary btn-block" disabled={!frame} onClick={() => { add(frame); setAdded(true) }}>Add to cart</button>
            {added && <p className="success-note small" role="status">Added. <Link to="/cart">View cart</Link></p>}
          </div>
        </aside>
      </div>

      {snapshot && (
        <div className="snap-wrap" role="dialog" aria-label="Your photo">
          <div className="snap">
            <img src={snapshot} alt="Your try-on photo" />
            <div className="snap-actions">
              <a className="btn btn-primary btn-sm" href={snapshot} download={`framefit-${frame?.name?.toLowerCase().replace(/\s+/g, '-') || 'try-on'}.png`}>Download</a>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSnapshot('')}>Close</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
