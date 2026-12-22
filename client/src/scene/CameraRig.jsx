import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'

/*
 * Camera presets are expressed as a *direction* from the model, not as fixed
 * coordinates. The distance is then solved from the model's real bounding box,
 * the camera FOV and the canvas aspect ratio, so every product, at any scale
 * slider value and on any screen shape, is framed fully without clipping.
 */
const DIRECTIONS = {
  default: {
    front: [0, 0.08, 1],
    side: [1, 0.08, 0],
    top: [0, 1, 0.12],
    reset: [0.62, 0.42, 0.78],
  },
  glasses: {
    front: [0, 0.04, 1],
    side: [1, 0.05, -0.12], // looks along the temple arm
    top: [0, 1, 0.1], // bridge / top-down
    reset: [0.55, 0.3, 0.8],
  },
  sneaker: {
    front: [0.1, 0.12, 1], // classic side profile
    side: [1, 0.15, 0.12], // toe-on
    top: [0, 1, 0.14], // long axis stays horizontal on screen
    reset: [0.7, 0.45, 0.75],
  },
}

const MARGIN = 1.05 // 5% breathing room around the product

// A slice of the canvas height is reserved for the floating UI (hint pill on
// top, camera dock at the bottom) so the product never hides behind them.
const UI_RESERVE = 0.94

function solveDistance(box, dir, camera, aspect) {
  // camera basis for this direction
  const eye = dir.clone().multiplyScalar(10)
  const m = new THREE.Matrix4().lookAt(eye, new THREE.Vector3(), new THREE.Vector3(0, 1, 0))
  const right = new THREE.Vector3().setFromMatrixColumn(m, 0)
  const up = new THREE.Vector3().setFromMatrixColumn(m, 1)
  const center = box.getCenter(new THREE.Vector3())
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * UI_RESERVE
  const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * aspect

  let dist = 0
  const p = new THREE.Vector3()
  for (let i = 0; i < 8; i++) {
    p.set(
      i & 1 ? box.max.x : box.min.x,
      i & 2 ? box.max.y : box.min.y,
      i & 4 ? box.max.z : box.min.z
    ).sub(center)
    const depth = p.dot(dir) // towards the camera
    const need = depth + Math.max(Math.abs(p.dot(right)) / tanH, Math.abs(p.dot(up)) / tanV)
    dist = Math.max(dist, need)
  }
  return Math.max(dist * MARGIN, 1.5)
}

// Presets frame the product with headroom for the Scale slider (up to 120%).
// Above that the camera only dollies out when the model would otherwise clip.
const HEADROOM = 1.15

const scaledBox = (box, k) => new THREE.Box3(box.min.clone().multiplyScalar(k), box.max.clone().multiplyScalar(k))

export default function CameraRig({ view, spin = false, bounds, kind = 'default', scale = 1 }) {
  const controls = useRef()
  const { camera, size } = useThree()
  const goal = useRef(null) // { pos: Vector3, target: Vector3 } while animating
  const preset = useRef('reset')
  const framed = useRef(false)
  const userMoved = useRef(false)
  const lastView = useRef(view)
  const [limits, setLimits] = useState({ min: 1.5, max: 14 })

  const box = useMemo(() => {
    if (!bounds) return null
    return new THREE.Box3(new THREE.Vector3(...bounds.min), new THREE.Vector3(...bounds.max))
  }, [bounds])

  // keep the latest values reachable from effects without re-triggering them
  const live = useRef({})
  live.current = { box, scale, kind, aspect: size.width / Math.max(size.height, 1) }

  const goTo = useCallback(
    (name, animate) => {
      const { box: b, scale: sc, kind: k, aspect } = live.current
      if (!b || !controls.current) return
      const set = DIRECTIONS[k] || DIRECTIONS.default
      const dir = new THREE.Vector3(...(set[name] || set.reset)).normalize()
      // box of the product at scale 1, then with headroom (or the real size if bigger)
      const fitBox = scaledBox(scaledBox(b, 1 / sc), Math.max(sc, HEADROOM))
      const center = fitBox.getCenter(new THREE.Vector3())
      const dist = solveDistance(fitBox, dir, camera, aspect)
      const pos = center.clone().add(dir.multiplyScalar(dist))
      if (animate) {
        goal.current = { pos, target: center }
      } else {
        goal.current = null
        camera.position.copy(pos)
        controls.current.target.copy(center)
        controls.current.update()
      }
    },
    [camera]
  )

  // Model size known / changed
  useEffect(() => {
    if (!box || !controls.current) return
    const c = controls.current
    const sphere = box.getBoundingSphere(new THREE.Sphere())
    setLimits({ min: Math.max(0.8, sphere.radius * 0.9), max: Math.max(8, sphere.radius * 6) })

    if (!framed.current) {
      framed.current = true
      goTo(preset.current, false)
      return
    }
    // Scale slider moved: the model really grows / shrinks on screen. Keep the
    // user's angle and distance; only pull back if it would now clip.
    const center = box.getCenter(new THREE.Vector3())
    const offset = camera.position.clone().sub(c.target)
    const dist = offset.length()
    const dir = offset.normalize()
    const need = solveDistance(box, dir, camera, live.current.aspect)
    c.target.copy(center)
    camera.position.copy(center).add(dir.multiplyScalar(Math.max(dist, need)))
    c.update()
    if (goal.current) goTo(preset.current, true)
  }, [box, goTo, camera])

  // Camera preset buttons
  useEffect(() => {
    if (view === lastView.current) return
    lastView.current = view
    if (!view?.name) return
    preset.current = view.name
    userMoved.current = false
    goTo(view.name, true)
  }, [view, goTo])

  // Canvas changed shape (hide/show inspector, rotate phone, resize window):
  // re-fit, unless the user has taken manual control of the camera.
  useEffect(() => {
    if (framed.current && !userMoved.current) goTo(preset.current, false)
  }, [size.width, size.height, goTo])

  // Smooth glide to the requested preset
  useFrame((_, delta) => {
    const g = goal.current
    const c = controls.current
    if (!g || !c) return
    const k = 1 - Math.exp(-9 * Math.min(delta, 0.1))
    camera.position.lerp(g.pos, k)
    c.target.lerp(g.target, k)
    c.update()
    if (camera.position.distanceTo(g.pos) < 0.004 && c.target.distanceTo(g.target) < 0.004) {
      camera.position.copy(g.pos)
      c.target.copy(g.target)
      c.update()
      goal.current = null
    }
  })

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      minDistance={limits.min}
      maxDistance={limits.max}
      minPolarAngle={0.02}
      maxPolarAngle={Math.PI * 0.92}
      autoRotate={spin}
      autoRotateSpeed={2.2}
      onStart={() => {
        goal.current = null
        userMoved.current = true
      }}
    />
  )
}
