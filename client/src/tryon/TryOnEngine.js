import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { computeHeadPose } from './pose.js'
import { PoseSmoother } from './smoothing.js'
import { createFaceGeometry, updateFaceGeometry } from './faceMesh.js'

/**
 * Everything is measured in CENTIMETRES, and the camera sits at the origin looking down -Z,
 * exactly like a webcam. That is what lets a real-size frame sit correctly on a real-size face.
 *
 * What makes it look real (and not like a sticker):
 *   1. full 3D head pose  -> the glasses turn, tilt and nod with the head
 *   2. real-world size    -> a 14 cm frame on a 14 cm face
 *   3. face + skull occluders (depth only) -> the far temple arm hides behind the head
 *   4. soft shadows cast by the frame onto the face
 *   5. physically based frame and lens materials with reflections
 *   6. light matched to the room (brightness and colour are sampled from the video)
 *   7. smoothing -> no jitter
 */
const FRAME_WIDTH_CM = 14.0 // front width of an average adult frame
const FRONT_OFFSET_CM = 1.5 // how far the lenses sit in front of the pupils
const TILT_DEG = 7 // frames tilt a little (pantoscopic tilt): the bottom edge rests nearer the cheeks

export const FINISHES = {
  matte: { roughness: 0.55, metalness: 0.0, clearcoat: 0.0 },
  glossy: { roughness: 0.22, metalness: 0.0, clearcoat: 1.0 },
  metallic: { roughness: 0.24, metalness: 0.95, clearcoat: 0.0 },
  glass: { roughness: 0.08, metalness: 0.0, clearcoat: 1.0 },
}

const luminance = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b

export class TryOnEngine {
  constructor(canvas, { fov = 45 } = {}) {
    this.canvas = canvas
    this.fov = fov
    this.fit = { size: 1, lift: 0, depth: 0 }
    this.frameWidthModel = 1
    this.modelScaleExtra = 1
    this.presence = 0
    this.lastPose = null
    this.frameCount = 0
    this.lightLevel = 1
    this.lightTint = new THREE.Color(1, 1, 1)
    this.smoother = new PoseSmoother()
    this.faceReady = false
    this.lensOpacity = 0.2

    const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
    r.setPixelRatio(1)
    r.setClearColor(0x000000, 0)
    r.outputColorSpace = THREE.SRGBColorSpace
    r.toneMapping = THREE.ACESFilmicToneMapping
    r.toneMappingExposure = 1
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.VSMShadowMap
    this.renderer = r

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(fov, 16 / 9, 1, 400)

    const pmrem = new THREE.PMREMGenerator(r)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.6
    pmrem.dispose()

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8b8f99, 0.55)
    this.key = new THREE.DirectionalLight(0xffffff, 2.0)
    this.key.castShadow = true
    this.key.shadow.mapSize.set(768, 768)
    const sc = this.key.shadow.camera
    sc.left = -16
    sc.right = 16
    sc.top = 16
    sc.bottom = -16
    sc.near = 1
    sc.far = 220
    this.key.shadow.bias = -0.0004
    this.key.shadow.radius = 7
    this.key.shadow.blurSamples = 16
    this.scene.add(this.hemi, this.key, this.key.target)

    // Materials shared by every frame model.
    this.frameMat = new THREE.MeshPhysicalMaterial({ color: 0x1f2937, ...FINISHES.glossy })
    this.lensMat = new THREE.MeshPhysicalMaterial({
      color: 0xdce6f1,
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
      clearcoat: 1,
      envMapIntensity: 1.6,
    })

    // Glasses: anchor (pose) -> fitGroup (size / tilt / offsets) -> model
    this.anchor = new THREE.Group()
    this.fitGroup = new THREE.Group()
    this.anchor.add(this.fitGroup)
    this.anchor.visible = false
    this.scene.add(this.anchor)

    // Invisible head: writes depth, never colour.
    const hideColor = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })
    hideColor.polygonOffset = true
    hideColor.polygonOffsetFactor = 1
    hideColor.polygonOffsetUnits = 1
    this.occluderMat = hideColor
    this.skull = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), hideColor)
    this.skull.renderOrder = -20
    this.skull.frustumCulled = false
    this.skull.visible = false
    this.scene.add(this.skull)
    this.faceOccluder = null
    this.faceShadow = null
  }

  /** Give the engine the face triangles (from MediaPipe's tessellation). */
  setFaceTopology(triangleIndices) {
    if (this.faceOccluder || !triangleIndices?.length) return
    const geometry = createFaceGeometry(triangleIndices)
    this.faceOccluder = new THREE.Mesh(geometry, this.occluderMat)
    this.faceOccluder.renderOrder = -10
    this.faceOccluder.frustumCulled = false
    this.faceOccluder.visible = false
    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.26, side: THREE.DoubleSide })
    shadowMat.polygonOffset = true
    shadowMat.polygonOffsetFactor = 1
    shadowMat.polygonOffsetUnits = 1
    this.faceShadow = new THREE.Mesh(geometry, shadowMat)
    this.faceShadow.receiveShadow = true
    this.faceShadow.renderOrder = 1
    this.faceShadow.frustumCulled = false
    this.faceShadow.visible = false
    this.scene.add(this.faceOccluder, this.faceShadow)
    this.faceReady = true
  }

  async setModel(url, config = {}) {
    const gltf = await new GLTFLoader().loadAsync(url)
    this.fitGroup.clear()
    const root = gltf.scene
    const rims = []
    root.traverse((o) => {
      if (!o.isMesh) return
      const isLens = /lens/i.test(o.name) || /lens/i.test(o.material?.name || '')
      o.material = isLens ? this.lensMat : this.frameMat
      o.castShadow = !isLens
      o.renderOrder = isLens ? 4 : 3
      if (/rim/i.test(o.name)) rims.push(o)
    })
    root.updateMatrixWorld(true)
    const box = new THREE.Box3()
    ;(rims.length ? rims : [root]).forEach((o) => box.expandByObject(o))
    this.frameWidthModel = Math.max(0.01, box.max.x - box.min.x)
    this.modelScaleExtra = Number(config.scale) > 0 ? Number(config.scale) : 1
    this.modelOffset = { y: Number(config.offsetY) || 0, z: Number(config.offsetZ) || 0 }
    this.fitGroup.add(root)
    this.hasModel = true
  }

  setStyle({ frameHex, lensHex, finish } = {}) {
    if (frameHex) this.frameMat.color.set(frameHex)
    if (finish && FINISHES[finish]) Object.assign(this.frameMat, FINISHES[finish])
    if (lensHex) {
      this.lensMat.color.set(lensHex)
      const lum = luminance(new THREE.Color(lensHex).convertLinearToSRGB())
      this.lensOpacity = THREE.MathUtils.clamp(0.12 + (1 - lum) * 0.8, 0.12, 0.9)
      this.lensMat.opacity = this.lensOpacity
    }
    this.frameMat.needsUpdate = true
  }

  setFit(fit) {
    this.fit = { ...this.fit, ...fit }
  }

  resize(w, h) {
    if (this.size?.w === w && this.size?.h === h) return
    this.size = { w, h }
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  /** Match the glasses' lighting to the room by sampling the video around the face. */
  sampleRoomLight(video, pose, w, h) {
    if (!video || !pose) return
    if (!this._probe) {
      this._probe = document.createElement('canvas')
      this._probe.width = 24
      this._probe.height = 24
      this._ctx = this._probe.getContext('2d', { willReadFrequently: true })
    }
    // sample the cheek/forehead area, in picture pixels
    const lm = this.lastLandmarks
    if (!lm) return
    const xs = [234, 454, 10, 152].map((i) => lm[i].x * w)
    const ys = [234, 454, 10, 152].map((i) => lm[i].y * h)
    const x0 = Math.max(0, Math.min(...xs))
    const y0 = Math.max(0, Math.min(...ys))
    const sw = Math.max(8, Math.min(w, Math.max(...xs)) - x0)
    const sh = Math.max(8, Math.min(h, Math.max(...ys)) - y0)
    try {
      this._ctx.drawImage(video, x0, y0, sw, sh, 0, 0, 24, 24)
      const d = this._ctx.getImageData(0, 0, 24, 24).data
      let r = 0
      let g = 0
      let b = 0
      for (let i = 0; i < d.length; i += 4) {
        r += d[i]
        g += d[i + 1]
        b += d[i + 2]
      }
      const n = d.length / 4
      r /= n * 255
      g /= n * 255
      b /= n * 255
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
      const target = THREE.MathUtils.clamp(0.45 + lum * 1.25, 0.55, 1.45)
      this.lightLevel += (target - this.lightLevel) * 0.25
      const mx = Math.max(r, g, b, 0.001)
      this.lightTint.lerp(new THREE.Color(0.65 + 0.35 * (r / mx), 0.65 + 0.35 * (g / mx), 0.65 + 0.35 * (b / mx)), 0.25)
    } catch {
      /* the picture may not be readable yet; keep the previous values */
    }
  }

  /**
   * @param landmarks  MediaPipe landmarks or null when no face is found
   * @param video      the <video> (for light sampling) or null
   * @param tSeconds   a steadily increasing clock
   */
  update(landmarks, video, tSeconds, matrixData = null) {
    const w = this.size?.w || 1280
    const h = this.size?.h || 720
    this.frameCount += 1
    const pose = landmarks ? computeHeadPose(landmarks, w, h, this.fov, matrixData) : null
    this.lastLandmarks = landmarks || this.lastLandmarks

    if (pose) {
      this.lastPose = pose
      if (video && this.frameCount % 6 === 0) this.sampleRoomLight(video, pose, w, h)

      const widthCm = FRAME_WIDTH_CM * Math.pow(pose.faceWidthCm / 14.2, 0.6) * this.fit.size * this.modelScaleExtra
      this.smoother.update(pose.pupilMid, pose.quaternion, widthCm, tSeconds)
      this.presence = Math.min(1, this.presence + 0.2)
    } else {
      this.presence = Math.max(0, this.presence - 0.12)
    }

    const p = this.lastPose
    const show = this.hasModel && p && this.presence > 0.01
    this.anchor.visible = Boolean(show)
    this.skull.visible = Boolean(show)
    if (this.faceOccluder) {
      this.faceOccluder.visible = Boolean(show)
      this.faceShadow.visible = Boolean(show)
    }

    if (show) {
      const s = this.smoother
      const scale = s.size / this.frameWidthModel
      this.anchor.position.copy(s.pos)
      this.anchor.quaternion.copy(s.quat)
      this.fitGroup.scale.setScalar(scale)
      this.fitGroup.rotation.set(THREE.MathUtils.degToRad(-TILT_DEG), 0, 0)
      this.fitGroup.position.set(0, this.fit.lift + (this.modelOffset?.y || 0), FRONT_OFFSET_CM + this.fit.depth + (this.modelOffset?.z || 0))

      // invisible head parts
      if (this.faceOccluder) updateFaceGeometry(this.faceOccluder.geometry, p.pts)
      // The skull is only the BACK of the head: its front surface stays 1.5 cm behind the pupils,
      // so it never hides the glasses or the shadow that falls on the face mesh.
      const f = p.faceWidthCm / 14.2
      const rz = 9.2 * f
      this.skull.position.copy(p.pupilMid).addScaledVector(p.forward, -(1.5 + rz)).addScaledVector(p.up, -0.5)
      this.skull.quaternion.copy(p.quaternion)
      this.skull.scale.set(6.7 * f, 9.6 * f, rz)

      // key light: mostly from the camera's side of the face, a little above, so shadows stay close to the frame
      const lightDir = p.forward.clone().multiplyScalar(1.0).addScaledVector(p.up, 0.42).addScaledVector(p.right, -0.12).normalize()
      this.key.position.copy(p.pupilMid).addScaledVector(lightDir, 70)
      this.key.target.position.copy(p.pupilMid)
      this.key.target.updateMatrixWorld()
      this.key.color.copy(this.lightTint)
      this.key.intensity = 2.0 * this.lightLevel
      this.hemi.intensity = 0.55 * this.lightLevel
      this.scene.environmentIntensity = 0.6 * this.lightLevel
      if (this.faceShadow) this.faceShadow.material.opacity = 0.26 * Math.min(1, this.lightLevel)

      // fade in / out when tracking starts or is lost
      const solid = this.presence >= 0.999
      this.frameMat.transparent = !solid
      this.frameMat.opacity = this.presence
      this.lensMat.opacity = (this.lensOpacity ?? 0.2) * this.presence
    }
    this.renderer.render(this.scene, this.camera)
  }

  /** Draw one still picture (photo mode): no smoothing, no fade, always fully visible. */
  renderStill(landmarks, media = null, matrixData = null) {
    this.smoother.reset()
    this.presence = 1
    if (!landmarks) this.lastPose = null
    this.frameCount = 5 // so the room-light sample runs on this frame
    this.update(landmarks, media, 0, matrixData)
  }

  /** The pose used for the last frame (for the on-screen yaw/pitch readout and tests). */
  get pose() {
    return this.lastPose
  }

  dispose() {
    this.renderer.dispose()
    this.frameMat.dispose()
    this.lensMat.dispose()
  }
}
