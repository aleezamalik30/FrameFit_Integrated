import * as THREE from 'three'

/*
 * Single source of truth for how a customizer part looks.
 * Both the procedural fallback (Viewer.jsx <ProceduralMaterial>) and the .glb
 * path (applyPartMaterial) read from getMaterialProps(), so a "glossy" lens or
 * a "leather" strap looks identical whichever way the model was loaded.
 */

export const MATERIAL_PRESETS = {
  matte: { roughness: 0.82, metalness: 0.04, clearcoat: 0, clearcoatRoughness: 0.6, transparent: false, opacity: 1 },
  glossy: { roughness: 0.16, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.06, transparent: false, opacity: 1 },
  metallic: { roughness: 0.32, metalness: 1, clearcoat: 0.15, clearcoatRoughness: 0.2, transparent: false, opacity: 1 },
  glass: { roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.38 },
}

const WHITE = new THREE.Color('#ffffff')
const KEEP_MODEL_MAP = new Set(['dial'])

// Parts that are thin / open shells: they must render from both sides.
const DOUBLE_SIDED_PARTS = new Set(['lens', 'shade'])

// Highlight colours: a soft neutral blue so it never changes how the product colour reads. Selected is stronger than hover.
const SELECT_EMISSIVE = { color: '#4F7CFF', intensity: 0.16 }
const HOVER_EMISSIVE = { color: '#7C9BFF', intensity: 0.09 }

/* ------------------------------------------------------------- textures --- */
const textureCache = {}
const bumpCache = {}

// Small deterministic PRNG so every reload draws the same grain.
function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function drawTexture(type) {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const rand = rng(type.length * 977 + type.charCodeAt(0))

  // Base is near-white so the part colour (material.color) stays true; the
  // pattern only darkens it a little to read as a surface.
  ctx.fillStyle = '#f4f4f4'
  ctx.fillRect(0, 0, size, size)

  if (type === 'leather') {
    // pebbled grain: many soft dark dots + a few fine creases
    for (let i = 0; i < 2600; i++) {
      const x = rand() * size
      const y = rand() * size
      const r = 1.2 + rand() * 2.2
      ctx.fillStyle = `rgba(0,0,0,${0.06 + rand() * 0.12})`
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.10)'
    ctx.lineWidth = 1
    for (let i = 0; i < 22; i++) {
      ctx.beginPath()
      const y = rand() * size
      ctx.moveTo(0, y)
      ctx.bezierCurveTo(size * 0.3, y + (rand() - 0.5) * 24, size * 0.7, y + (rand() - 0.5) * 24, size, y + (rand() - 0.5) * 10)
      ctx.stroke()
    }
  } else if (type === 'fabric') {
    // woven: alternating over/under squares + fine thread lines
    const cell = 8
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        const over = ((x / cell) + (y / cell)) % 2 === 0
        ctx.fillStyle = over ? 'rgba(0,0,0,0.04)' : 'rgba(0,0,0,0.20)'
        ctx.fillRect(x, y, cell, cell)
        ctx.fillStyle = 'rgba(255,255,255,0.35)'
        if (over) ctx.fillRect(x + 1, y + 1, cell - 2, 1)
        else ctx.fillRect(x + 1, y + 1, 1, cell - 2)
      }
    }
  } else if (type === 'wood') {
    // long flowing grain with a few knots
    for (let y = 0; y < size; y += 2) {
      const tone = 0.04 + rand() * 0.2
      ctx.strokeStyle = `rgba(0,0,0,${tone})`
      ctx.lineWidth = 1 + rand() * 1.6
      ctx.beginPath()
      ctx.moveTo(0, y)
      const a = (rand() - 0.5) * 10
      ctx.bezierCurveTo(size * 0.3, y + a, size * 0.65, y - a, size, y + (rand() - 0.5) * 4)
      ctx.stroke()
    }
    for (let k = 0; k < 3; k++) {
      const kx = rand() * size
      const ky = rand() * size
      for (let r = 3; r < 14; r += 3) {
        ctx.strokeStyle = 'rgba(0,0,0,0.12)'
        ctx.beginPath()
        ctx.ellipse(kx, ky, r * 1.8, r, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  }
  return canvas
}

function makeTexture(type, asBump) {
  const tex = new THREE.CanvasTexture(drawTexture(type))
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(type === 'wood' ? 2 : 3, 3)
  tex.anisotropy = 4
  tex.colorSpace = asBump ? THREE.NoColorSpace : THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * Fine-grain copies of a surface texture for the real .glb models (their UV maps cover the whole product,
 * so the default tiling would look like huge blotches). Same picture, many more repeats.
 */
const GRAIN_REPEAT = { leather: 16, fabric: 11, wood: 3 }
const grainCache = {}
function getGrain(type, asBump) {
  if (!type || type === 'none' || typeof document === 'undefined') return null
  const key = `${type}|${asBump ? 'b' : 'c'}`
  if (!grainCache[key]) {
    const base = asBump ? getBumpTexture(type) : getTexture(type)
    if (!base) return null
    const t = base.clone()
    t.repeat.set(GRAIN_REPEAT[type] || 8, GRAIN_REPEAT[type] || 8)
    t.needsUpdate = true
    grainCache[key] = t
  }
  return grainCache[key]
}

export function getTexture(type = 'none') {
  if (!type || type === 'none') return null
  if (typeof document === 'undefined') return null
  return (textureCache[type] ??= makeTexture(type, false))
}

export function getBumpTexture(type = 'none') {
  if (!type || type === 'none') return null
  if (typeof document === 'undefined') return null
  return (bumpCache[type] ??= makeTexture(type, true))
}

/* ------------------------------------------------------------- material --- */
export function getMaterialProps(partName, partState, isSelected = false, isHovered = false) {
  const state = partState || {}
  const preset = MATERIAL_PRESETS[state.material] || MATERIAL_PRESETS.matte
  const textured = state.texture && state.texture !== 'none'

  let emissive = '#000000'
  let emissiveIntensity = 0
  if (state.emissiveOn) {
    emissive = '#fde68a'
    emissiveIntensity = 0.85
  } else if (isSelected) {
    emissive = SELECT_EMISSIVE.color
    emissiveIntensity = SELECT_EMISSIVE.intensity
  } else if (isHovered) {
    emissive = HOVER_EMISSIVE.color
    emissiveIntensity = HOVER_EMISSIVE.intensity
  }

  return {
    color: state.color || '#5C1A28',
    roughness: textured ? Math.max(preset.roughness, 0.55) : preset.roughness,
    metalness: preset.metalness,
    clearcoat: textured ? Math.min(preset.clearcoat, 0.3) : preset.clearcoat,
    clearcoatRoughness: preset.clearcoatRoughness,
    transparent: preset.transparent,
    opacity: preset.opacity,
    depthWrite: !preset.transparent,
    side: preset.transparent || DOUBLE_SIDED_PARTS.has(partName) ? THREE.DoubleSide : THREE.FrontSide,
    map: getTexture(state.texture),
    bumpMap: getBumpTexture(state.texture),
    bumpScale: textured ? 0.9 : 0,
    emissive,
    emissiveIntensity,
  }
}

/** Always returns a NEW material (never mutates the cached .glb), able to show clearcoat / bump. */
export function toPhysicalMaterial(source) {
  if (source && source.isMeshPhysicalMaterial) return source.clone()
  const mat = new THREE.MeshPhysicalMaterial()
  if (source) {
    mat.name = source.name
    if (source.color) mat.color.copy(source.color)
    mat.map = source.map || null
    mat.side = source.side
  }
  return mat
}

/**
 * Imperative version used for meshes that came from a .glb file.
 *  - the model's own fine detail (e.g. dial markings, bump/normal maps) is kept unless the person picks a surface texture
 *  - "glass" becomes real see-through glass (transmission) when the material supports it
 */
export function applyPartMaterial(mat, partName, partState, isSelected, isHovered) {
  if (!mat || !partState) return
  const p = getMaterialProps(partName, partState, isSelected, isHovered)
  const orig = (mat.userData.orig ??= { map: mat.map || null })
  const isGlass = partState.material === 'glass'
  const canTransmit = 'transmission' in mat
  const see = isGlass && canTransmit // true glass

  mat.color.set(p.color)
  // tinted glass should stay see-through: pull the tint towards white
  if (see) mat.color.lerp(WHITE, partName === 'gem' ? 0.7 : partName === 'lens' ? 0.35 : 0.55)
  mat.roughness = p.roughness
  mat.metalness = p.metalness
  if ('clearcoat' in mat) {
    mat.clearcoat = p.clearcoat
    mat.clearcoatRoughness = p.clearcoatRoughness
  }
  mat.opacity = see ? 1 : p.opacity
  if (canTransmit) {
    mat.transmission = see ? 1 : 0
    mat.ior = see && partName === 'gem' ? 2.4 : 1.5
    mat.thickness = see ? (partName === 'gem' ? 1.2 : 0.3) : 0
  }
  mat.emissive.set(p.emissive)
  mat.emissiveIntensity = p.emissiveIntensity
  mat.bumpScale = p.bumpScale

  // Only these change the compiled shader -> only then flag needsUpdate,
  // so hovering a part doesn't recompile materials every pointer move.
  // keep the model's own detail only where it matters (watch dial markings); other parts take the chosen colour cleanly
  const map = p.map ? getGrain(partState.texture, false) : KEEP_MODEL_MAP.has(partName) ? orig.map : null
  const bump = p.bumpMap ? getGrain(partState.texture, true) : null
  const transparent = see ? false : p.transparent
  const depthWrite = see ? true : p.depthWrite
  const sig = `${map?.uuid || '-'}|${bump?.uuid || '-'}|${transparent}|${p.side}|${depthWrite}|${see}`
  if (mat.userData.optixSig !== sig) {
    mat.map = map
    mat.bumpMap = bump
    mat.transparent = transparent
    mat.side = p.side
    mat.depthWrite = depthWrite
    mat.userData.optixSig = sig
    mat.needsUpdate = true
  }
}
