import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { getModelUrl } from './modelRegistry.js'
import { getProductKind, resolvePartKey } from './productKinds.js'
import { applyPartMaterial, toPhysicalMaterial } from './materials.js'
import { buildDesign, coerceDesign } from '../state/store.js'

/**
 * Renders small product pictures for catalogue cards from the SAME .glb models
 * the studio uses. One shared offscreen renderer, one render at a time, cached.
 * When the models are upgraded later, the cards improve automatically.
 */
const SIZE = 420
const loader = new GLTFLoader()
const gltfCache = new Map()
const images = new Map()
const inflight = new Map()
let ctx = null
let glFailed = false
let queue = Promise.resolve()

const DIRS = {
  sneaker: [1, 0.5, 1.05],
  glasses: [0.5, 0.28, 1],
  watch: [0.5, 0.3, 1],
  ring: [0.55, 0.65, 1],
  lamp: [0.6, 0.3, 1],
}

function init() {
  if (ctx || glFailed) return ctx
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setPixelRatio(1)
    renderer.setSize(SIZE, SIZE, false)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    const scene = new THREE.Scene()
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environmentIntensity = 0.95
    const key = new THREE.DirectionalLight(0xffffff, 1.5)
    key.position.set(3, 5, 4)
    scene.add(key, new THREE.AmbientLight(0xffffff, 0.45))
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100)
    ctx = { renderer, scene, camera }
  } catch {
    glFailed = true
    ctx = null
  }
  return ctx
}

async function renderOne(product, saved) {
  const c = init()
  const url = getModelUrl(product)
  if (!c || !url) return null

  let gltf = gltfCache.get(url)
  if (!gltf) {
    gltf = await loader.loadAsync(url)
    gltfCache.set(url, gltf)
  }

  const design = (saved && coerceDesign(product, saved)) || buildDesign(product)
  design.selected = null
  const root = gltf.scene.clone(true)
  const mats = []
  root.traverse((o) => {
    if (!o.isMesh) return
    o.material = Array.isArray(o.material) ? o.material.map(toPhysicalMaterial) : toPhysicalMaterial(o.material)
    const key = resolvePartKey(o, design)
    const state = key ? design.parts[key] : null
    ;(Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
      mats.push(m)
      if (state) applyPartMaterial(m, key, state, false, false)
    })
  })

  const box = new THREE.Box3().setFromObject(root)
  const center = box.getCenter(new THREE.Vector3())
  const longest = Math.max(...box.getSize(new THREE.Vector3()).toArray()) || 1
  root.position.sub(center)
  const wrap = new THREE.Group()
  wrap.add(root)
  wrap.scale.setScalar(2 / longest)
  c.scene.add(wrap)

  const sphere = new THREE.Box3().setFromObject(wrap).getBoundingSphere(new THREE.Sphere())
  const dist = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(c.camera.fov / 2))) * 1.0
  const dir = new THREE.Vector3(...(DIRS[getProductKind(product)] || DIRS.sneaker)).normalize()
  c.camera.position.copy(dir.multiplyScalar(dist))
  c.camera.lookAt(0, 0, 0)
  c.renderer.render(c.scene, c.camera)
  const out = c.renderer.domElement.toDataURL('image/webp', 0.9)

  c.scene.remove(wrap)
  mats.forEach((m) => m.dispose())
  return out
}

// One cached picture per product + design (a saved design is drawn with its own colours, so it never depends on the page theme).
export const thumbKey = (product, design) => {
  const d = design && coerceDesign(product, design)
  return d ? `${product.id}|${product.parts.map((k) => `${d.parts[k].color}/${d.parts[k].material}/${d.parts[k].texture}`).join(',')}` : product.id
}

export const peekThumb = (product, design) => images.get(thumbKey(product, design)) || null

export function getProductThumb(product, design) {
  const key = thumbKey(product, design)
  if (images.has(key)) return Promise.resolve(images.get(key))
  if (inflight.has(key)) return inflight.get(key)
  const job = (queue = queue.then(async () => {
    try {
      const img = await renderOne(product, design)
      if (img) images.set(key, img)
      return img
    } catch (e) {
      console.warn('[thumb] could not render', product.id, e?.message || e)
      return null
    } finally {
      inflight.delete(key)
    }
  }))
  inflight.set(key, job)
  return job
}
