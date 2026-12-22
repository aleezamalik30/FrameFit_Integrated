import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame } from '@react-three/fiber'
import { useGLTF, Center, Html } from '@react-three/drei'
import CameraRig from './CameraRig'
import Lights, { StudioFloor } from './Lights'
import { applyPartMaterial, getMaterialProps, toPhysicalMaterial } from './materials'
import { buildProduct } from './geometry'
import { getModelUrl } from './modelRegistry'
import { KIND_TARGET_SIZE, getGlassesStyle, getProductKind, resolvePartKey } from './productKinds'

/* ------------------------------------------------------------ boundaries -- */
class ViewerErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unable to render 3D scene' }
  }

  componentDidCatch(error) {
    if (this.props.onError) this.props.onError(error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            textAlign: 'center',
            background: 'var(--surface, #F3F6FB)',
            color: 'var(--text, #0F172A)',
          }}
        >
          <h3>3D Viewer Fallback</h3>
          <p style={{ maxWidth: 420 }}>{this.state.message}</p>
          <button type="button" className="btn" onClick={() => this.setState({ hasError: false, message: '' })}>
            Retry Viewer
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

// If a .glb is missing / corrupt we fall back to the built-in procedural mesh
// instead of showing an error screen in the middle of a demo.
class ModelBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.warn(`[3D] could not load 3D model "${this.props.url}", using procedural fallback.`, error?.message || error)
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/* -------------------------------------------------------------- helpers --- */
const setCursor = (value) => {
  if (typeof document !== 'undefined') document.body.style.cursor = value
}

function ProceduralMaterial({ partName, product, design, hovered }) {
  const partState = design.parts[partName] || {
    color: product.colors[0],
    material: product.materials[0],
    texture: 'none',
  }
  const props = getMaterialProps(partName, partState, design.selected === partName, hovered === partName)
  return <meshPhysicalMaterial {...props} />
}

/* ------------------------------------------------- procedural (fallback) -- */
function ProceduralProduct({ product, design, onPick, hovered, setHovered }) {
  const kind = getProductKind(product)
  const style = kind === 'glasses' ? getGlassesStyle(product) : undefined
  const built = useMemo(() => buildProduct(kind, style), [kind, style])

  useEffect(
    () => () => {
      new Set(built.parts.map((p) => p.geometry)).forEach((g) => g.dispose())
    },
    [built]
  )

  const bindMesh = (partName) => ({
    castShadow: true,
    receiveShadow: true,
    onClick: (e) => {
      e.stopPropagation()
      onPick(partName)
    },
    onPointerOver: (e) => {
      e.stopPropagation()
      setHovered(partName)
      setCursor('pointer')
    },
    onPointerOut: () => {
      setHovered(null)
      setCursor('auto')
    },
  })

  return (
    <group position={built.group.position} rotation={built.group.rotation}>
      {built.parts.map((p) => (
        <mesh key={p.name} geometry={p.geometry} position={p.position} rotation={p.rotation} {...bindMesh(p.part)}>
          <ProceduralMaterial partName={p.part} product={product} design={design} hovered={hovered} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------ .glb model -- */
function GLBModel({ url, product, design, onPick, hovered, setHovered }) {
  const { scene } = useGLTF(url)
  const kind = getProductKind(product)

  // Private clone of the cached scene with private physical materials,
  // so editing one product never leaks into another.
  const root = useMemo(() => {
    const r = scene.clone(true)
    r.traverse((o) => {
      if (!o.isMesh) return
      o.material = Array.isArray(o.material)
        ? o.material.map((m) => toPhysicalMaterial(m))
        : toPhysicalMaterial(o.material)
      o.castShadow = true
      o.receiveShadow = true
    })
    return r
  }, [scene])

  useEffect(
    () => () => {
      root.traverse((o) => {
        if (!o.isMesh) return
        ;(Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m?.dispose())
      })
    },
    [root]
  )

  // Normalise size so any .glb (ours or a modeller's) is framed the same way.
  const fit = useMemo(() => {
    const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3())
    const longest = Math.max(size.x, size.y, size.z)
    return longest > 0 ? (KIND_TARGET_SIZE[kind] || 2.4) / longest : 1
  }, [root, kind])

  useEffect(() => {
    root.traverse((o) => {
      if (!o.isMesh) return
      const partKey = resolvePartKey(o, design)
      const partState = partKey ? design.parts[partKey] : null
      if (!partState) return
      ;(Array.isArray(o.material) ? o.material : [o.material]).forEach((mat) =>
        applyPartMaterial(mat, partKey, partState, partKey === design.selected, partKey === hovered)
      )
    })
  }, [root, design, hovered])

  return (
    <group scale={fit}>
      <Center>
        <primitive
          object={root}
          onClick={(e) => {
            e.stopPropagation()
            const partKey = resolvePartKey(e.object, design)
            if (partKey) onPick(partKey)
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            const partKey = resolvePartKey(e.object, design)
            if (partKey) {
              setHovered(partKey)
              setCursor('pointer')
            }
          }}
          onPointerOut={() => {
            setHovered(null)
            setCursor('auto')
          }}
        />
      </Center>
    </group>
  )
}

/* --------------------------------------------------------- measuring box -- */
// Reports the world-space bounding box of the product (after any .glb has
// loaded and after the scale slider) so camera + floor can fit it exactly.
function BoundsProbe({ targetRef, productId, scale, onBounds }) {
  const done = useRef(false)
  const box = useMemo(() => new THREE.Box3(), [])

  const measure = useCallback(() => {
    const obj = targetRef.current
    if (!obj) return false
    obj.updateWorldMatrix(true, true)
    box.setFromObject(obj)
    if (box.isEmpty()) return false
    onBounds({ id: productId, min: box.min.toArray(), max: box.max.toArray() })
    return true
  }, [targetRef, productId, box, onBounds])

  useFrame(() => {
    if (!done.current && measure()) done.current = true
  })

  useEffect(() => {
    if (done.current) measure()
  }, [scale, measure])

  return null
}

const sameBounds = (a, b) =>
  a && b && a.id === b.id && a.min.every((v, i) => Math.abs(v - b.min[i]) < 1e-3) && a.max.every((v, i) => Math.abs(v - b.max[i]) < 1e-3)

/* ----------------------------------------------------------------- Viewer -- */
export default function Viewer({
  product,
  design,
  onPick,
  view,
  light = 1.2,
  lightAngle = 45,
  spin = false,
  scale = 1,
  onSceneError,
}) {
  const [hovered, setHovered] = useState(null)
  const [rawBounds, setRawBounds] = useState(null)
  const contentRef = useRef()
  const lampOn = Boolean(design?.parts?.shade?.emissiveOn)
  const kind = getProductKind(product)
  const modelUrl = getModelUrl(product)

  const onBounds = useCallback((b) => setRawBounds((prev) => (sameBounds(prev, b) ? prev : b)), [])
  // ignore a box that still belongs to the previously opened product
  const bounds = rawBounds && rawBounds.id === product.id ? rawBounds : null

  useEffect(() => () => setCursor('auto'), [])
  useEffect(() => setHovered(null), [product.id])

  const procedural = (
    <ProceduralProduct product={product} design={design} onPick={onPick} hovered={hovered} setHovered={setHovered} />
  )

  return (
    <ViewerErrorBoundary onError={onSceneError}>
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ preserveDrawingBuffer: true, antialias: true, powerPreference: 'high-performance' }}
        camera={{ position: [3, 2, 4], fov: 45, near: 0.1, far: 80 }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.04
          gl.shadowMap.type = THREE.PCFSoftShadowMap
        }}
      >
        <Lights intensity={light} angle={lightAngle} lampOn={lampOn} />
        <group ref={contentRef} scale={scale}>
          <Suspense fallback={<Html center>Loading 3D model...</Html>}>
            {modelUrl ? (
              <ModelBoundary key={modelUrl} url={modelUrl} fallback={procedural}>
                <GLBModel
                  url={modelUrl}
                  product={product}
                  design={design}
                  onPick={onPick}
                  hovered={hovered}
                  setHovered={setHovered}
                />
              </ModelBoundary>
            ) : (
              procedural
            )}
          </Suspense>
        </group>
        <StudioFloor bounds={bounds} scale={scale} />
        <BoundsProbe key={product.id} targetRef={contentRef} productId={product.id} scale={scale} onBounds={onBounds} />
        <CameraRig
          key={product.id}
          view={view}
          spin={spin}
          bounds={bounds}
          scale={scale}
          kind={kind === 'glasses' || kind === 'sneaker' ? kind : 'default'}
        />
      </Canvas>
    </ViewerErrorBoundary>
  )
}
