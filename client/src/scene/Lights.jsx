import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer } from '@react-three/drei'

/**
 * Three-point studio rig.
 *  - key light orbits the model with the "Light Angle" slider
 *  - fill + rim keep the dark side readable
 *  - an HDR-style environment (Lightformers) gives metal/glass something to reflect
 * "Key Light" slider scales every light AND the environment, so the whole
 * image really gets darker/brighter instead of only the key.
 *
 * 3D pass 1: slightly larger shadows and a brighter wrap light. This is a
 * supporting change; the geometry/material pass is what makes the products read
 * as premium objects.
 */
export default function Lights({ intensity = 1.2, angle = 45, lampOn = false }) {
  const { scene } = useThree()
  const rad = (angle * Math.PI) / 180
  const pos = useMemo(() => [Math.cos(rad) * 5, 4.6, Math.sin(rad) * 5], [rad])

  useEffect(() => {
    scene.environmentIntensity = 0.5 + 0.28 * intensity
  }, [scene, intensity])

  return (
    <>
      <ambientLight intensity={0.26 * intensity} />
      <directionalLight
        position={pos}
        intensity={1.45 * intensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-3.5}
        shadow-camera-right={3.5}
        shadow-camera-top={3.5}
        shadow-camera-bottom={-3.5}
        shadow-camera-near={0.5}
        shadow-camera-far={16}
        shadow-bias={-0.00035}
        shadow-normalBias={0.025}
      />
      {/* fill + rim */}
      <directionalLight position={[-4, 2.2, 3]} intensity={0.46 * intensity} />
      <directionalLight position={[-3, 3.2, -4]} intensity={0.68 * intensity} />
      {lampOn && <pointLight position={[0, 0.35, 0]} intensity={2.4} distance={5.5} color="#fde68a" />}
      {/* soft-box room: gives metal and glass a bright, gradient surround to reflect */}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={1.8} position={[0, 5, 0]} scale={[8, 8, 1]} />
        <Lightformer form="rect" intensity={1.0} position={[0, 1.5, 6]} scale={[10, 4, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={0.78} position={[0, 2, -6]} scale={[10, 4, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={0.9} position={[-6, 1, 0]} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={0.7} position={[6, 1, 0]} scale={[8, 4, 1]} />
        <Lightformer form="circle" intensity={1.25} position={[4, 2, 3]} scale={3} />
        <Lightformer form="rect" intensity={0.55} position={[0, -4, 0]} scale={[10, 10, 1]} color="#dcdcdc" />
      </Environment>
    </>
  )
}

/** Soft contact shadow under the product so it sits on the "studio floor". */
export function StudioFloor({ bounds, scale = 1 }) {
  if (!bounds) return null
  const [minX, minY, minZ] = bounds.min
  const [maxX, maxY, maxZ] = bounds.max
  const height = maxY - minY
  const span = Math.max(maxX - minX, maxZ - minZ)
  return (
    <ContactShadows
      key={`${minY.toFixed(2)}-${span.toFixed(2)}-${scale}`}
      position={[(minX + maxX) / 2, minY - 0.02, (minZ + maxZ) / 2]}
      scale={Math.max(4, span * 2.2)}
      opacity={0.42}
      blur={2.8}
      far={height + 0.65}
      resolution={1024}
      frames={1}
      color="#000000"
    />
  )
}
