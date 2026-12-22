import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/*
 * Procedural meshes for every product kind.
 *
 * Each builder returns { group, parts } where `parts` is a list of
 *   { part, name, geometry, position, rotation }
 * `part` is the customizer part key (frame, lens, body, sole, laces, strap,
 * case, dial, band, gem, shade, base). `name` always starts with the part key
 * so the mesh name alone is enough to map a click back to the customizer.
 *
 * Upgrade note (FORMA 3D pass 1): geometry is intentionally split into more
 * sub-meshes, but the customizer part keys are unchanged. That means the UI,
 * saved designs, aliases and GLB naming rules keep working while the objects
 * read as layered products instead of single extruded silhouettes.
 */

const P = (part, name, geometry, position = [0, 0, 0], rotation = [0, 0, 0]) => ({
  part,
  name: `${part}_${name}`,
  geometry,
  position,
  rotation,
})

const V2 = (x, y) => new THREE.Vector2(x, y)

function roundedRectShape(w, h, r) {
  const cr = Math.min(r, w * 0.45, h * 0.45)
  const x = -w / 2
  const y = -h / 2
  const s = new THREE.Shape()
  s.moveTo(x + cr, y)
  s.lineTo(x + w - cr, y)
  s.quadraticCurveTo(x + w, y, x + w, y + cr)
  s.lineTo(x + w, y + h - cr)
  s.quadraticCurveTo(x + w, y + h, x + w - cr, y + h)
  s.lineTo(x + cr, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - cr)
  s.lineTo(x, y + cr)
  s.quadraticCurveTo(x, y, x + cr, y)
  return s
}

function polygonShape(points) {
  const s = new THREE.Shape()
  s.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length; i++) s.lineTo(points[i][0], points[i][1])
  s.closePath()
  return s
}

function aviatorShapes(w, h, side) {
  const hw = w / 2
  const hh = h / 2
  const flare = side === 'left' ? -0.07 : 0.07
  const L = side === 'left'
  const R = side === 'right'
  const outer = new THREE.Shape()
  outer.moveTo(-hw + (L ? flare : 0), -hh + 0.04)
  outer.lineTo(hw + (R ? flare : 0), -hh + 0.04)
  outer.quadraticCurveTo(hw + (R ? flare * 1.3 : 0), -hh * 0.25, hw, hh)
  outer.lineTo(-hw, hh)
  outer.quadraticCurveTo(-hw + (L ? flare * 1.3 : 0), -hh * 0.25, -hw + (L ? flare : 0), -hh + 0.04)

  const t = 0.08
  const ihw = (w - t * 2) / 2
  const ihh = (h - t * 1.9) / 2
  const inner = (target) => {
    target.moveTo(-ihw + (L ? flare * 0.6 : 0), -ihh + 0.03)
    target.lineTo(ihw + (R ? flare * 0.6 : 0), -ihh + 0.03)
    target.quadraticCurveTo(ihw + (R ? flare * 0.8 : 0), -ihh * 0.2, ihw, ihh)
    target.lineTo(-ihw, ihh)
    target.quadraticCurveTo(-ihw + (L ? flare * 0.8 : 0), -ihh * 0.2, -ihw + (L ? flare * 0.6 : 0), -ihh + 0.03)
  }
  const hole = new THREE.Path()
  inner(hole)
  outer.holes.push(hole)
  const lens = new THREE.Shape()
  inner(lens)
  return { outer, lens }
}

function circleShape(r, segments = 48) {
  const s = new THREE.Shape()
  s.absarc(0, 0, r, 0, Math.PI * 2, false)
  return s
}

function extrude(shape, depth, bevel = 0.01, curveSegments = 12) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    curveSegments,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  })
  g.center()
  g.normalizeNormals()
  return g
}

function sidePanel(points, depth = 0.028, bevel = 0.006) {
  return extrude(polygonShape(points), depth, bevel, 8)
}

function capsule(radius, length, radial = 12) {
  const g = new THREE.CapsuleGeometry(radius, length, 6, radial)
  g.normalizeNormals()
  return g
}

function roundedBox(w, h, d, r = 0.04, seg = 3) {
  // A bevelled box reads much softer than a raw BoxGeometry under studio light.
  const s = roundedRectShape(w, h, r)
  const g = extrude(s, d, Math.min(r * 0.45, d * 0.22), seg)
  return g
}

/* ------------------------------------------------------------------ glasses */
export function buildGlasses(style = 'rectangle') {
  const parts = []
  let rimL
  let rimR
  let lensL
  let lensR
  let browBar = null
  let xOffset = style === 'rectangle' ? 0.68 : style === 'square' ? 0.57 : 0.63
  let halfW = 0.5

  if (style === 'round') {
    rimL = new THREE.TorusGeometry(0.47, 0.066, 24, 56)
    rimR = rimL
    lensL = extrude(circleShape(0.418), 0.026, 0.004, 16)
    lensR = lensL
    halfW = 0.535
  } else if (style === 'aviator') {
    const l = aviatorShapes(0.94, 0.62, 'left')
    const r = aviatorShapes(0.94, 0.62, 'right')
    rimL = extrude(l.outer, 0.07, 0.012, 14)
    rimR = extrude(r.outer, 0.07, 0.012, 14)
    lensL = extrude(l.lens, 0.026, 0.004, 14)
    lensR = extrude(r.lens, 0.026, 0.004, 14)
    halfW = 0.54
  } else {
    const spec =
      style === 'wayfarer'
        ? { w: 0.94, h: 0.72, r: 0.13, t: 0.085, depth: 0.08 }
        : style === 'square'
        ? { w: 0.82, h: 0.76, r: 0.045, t: 0.08, depth: 0.075 }
        : style === 'browline'
        ? { w: 0.98, h: 0.66, r: 0.09, t: 0.055, depth: 0.07 }
        : { w: 1.04, h: 0.64, r: 0.14, t: 0.08, depth: 0.075 }
    const cr = Math.min(spec.r, spec.w * 0.45, spec.h * 0.45)
    const outer = roundedRectShape(spec.w, spec.h, spec.r)
    const iw = Math.max(0.1, spec.w - spec.t * 2)
    const ih = Math.max(0.1, spec.h - spec.t * 2)
    const ir = Math.max(0.02, cr - spec.t * 0.5)
    outer.holes.push(new THREE.Path(roundedRectShape(iw, ih, ir).getPoints(10)))
    rimL = extrude(outer, spec.depth, 0.014, 12)
    rimR = rimL
    lensL = extrude(roundedRectShape(iw, ih, ir), 0.026, 0.004, 10)
    lensR = lensL
    if (style === 'browline') browBar = roundedBox(spec.w + 0.04, 0.11, 0.105, 0.025, 4)
    halfW = spec.w / 2
  }

  parts.push(P('frame', 'rim_left', rimL, [-xOffset, 0, 0]))
  parts.push(P('frame', 'rim_right', rimR, [xOffset, 0, 0]))
  if (browBar) {
    parts.push(P('frame', 'brow_left', browBar.clone(), [-xOffset, 0.31, 0.012]))
    parts.push(P('frame', 'brow_right', browBar, [xOffset, 0.31, 0.012]))
  }

  const bridgeY = style === 'aviator' ? 0.24 : 0.14
  parts.push(P('frame', 'bridge', roundedBox(0.36, 0.07, 0.07, 0.025, 4), [0, bridgeY, 0.01]))
  // Soft nose pads make the front read as an object, not a flat logo.
  const pad = new THREE.SphereGeometry(0.055, 16, 12)
  pad.scale(0.75, 1.05, 0.55)
  pad.normalizeNormals()
  parts.push(P('frame', 'nose_pad_left', pad.clone(), [-0.12, bridgeY - 0.12, 0.055], [0.15, 0, -0.18]))
  parts.push(P('frame', 'nose_pad_right', pad, [0.12, bridgeY - 0.12, 0.055], [0.15, 0, 0.18]))

  // Temple arms: rounded hinge + long capsule + angled ear tip.
  const outerX = xOffset + halfW + 0.02
  const armY = style === 'round' ? 0.1 : 0.17
  const hinge = new THREE.CylinderGeometry(0.055, 0.055, 0.16, 18)
  hinge.rotateX(Math.PI / 2)
  const arm = capsule(0.034, 1.72, 12)
  arm.rotateX(Math.PI / 2)
  const tip = capsule(0.031, 0.24, 10)
  tip.rotateX(Math.PI / 2)
  ;[-1, 1].forEach((s) => {
    const n = s < 0 ? 'left' : 'right'
    parts.push(P('frame', `hinge_${n}`, hinge.clone(), [s * outerX, armY, -0.02]))
    parts.push(P('frame', `temple_${n}`, arm.clone(), [s * outerX, armY, -0.96]))
    parts.push(P('frame', `temple_tip_${n}`, tip.clone(), [s * outerX, armY - 0.1, -1.86], [0.35 * s, 0, 0]))
  })

  parts.push(P('lens', 'left', lensL, [-xOffset, 0, 0.006]))
  parts.push(P('lens', 'right', lensR, [xOffset, 0, 0.006]))
  return { group: { position: [0, 0, 0.1], rotation: [0, 0, 0] }, parts }
}

/* -------------------------------------------------------------------- shoe */
function shoeFootprint({ length = 2.28, height = 0.16, width = 0.84, lift = 0.02 }) {
  const x0 = -length / 2
  const x1 = length / 2
  const s = new THREE.Shape()
  s.moveTo(x0 + 0.04, lift)
  s.quadraticCurveTo(x0 - 0.02, lift - 0.04, x0 + 0.13, lift - 0.075)
  s.lineTo(x1 - 0.34, lift - 0.055)
  s.quadraticCurveTo(x1 + 0.02, lift - 0.035, x1 + 0.06, lift + height * 0.52)
  s.quadraticCurveTo(x1 - 0.03, lift + height * 0.92, x1 - 0.25, lift + height)
  s.lineTo(x0 + 0.18, lift + height * 0.94)
  s.quadraticCurveTo(x0 - 0.015, lift + height * 0.82, x0 + 0.04, lift)
  return extrude(s, width, 0.035, 14)
}

function shoeUpper() {
  const s = new THREE.Shape()
  s.moveTo(-0.94, 0.0)
  s.quadraticCurveTo(-1.0, 0.38, -0.82, 0.66)
  s.quadraticCurveTo(-0.58, 0.8, -0.42, 0.56)
  s.quadraticCurveTo(-0.18, 0.36, 0.24, 0.28)
  s.quadraticCurveTo(0.72, 0.21, 1.03, 0.06)
  s.quadraticCurveTo(0.96, -0.035, 0.7, -0.035)
  s.lineTo(-0.9, -0.035)
  s.quadraticCurveTo(-0.98, -0.02, -0.94, 0.0)
  return extrude(s, 0.66, 0.055, 18)
}

function swooshShape() {
  const s = new THREE.Shape()
  s.moveTo(-0.64, 0.46)
  s.quadraticCurveTo(-0.12, 0.3, 0.86, 0.035)
  s.quadraticCurveTo(0.24, 0.28, -0.42, 0.57)
  s.quadraticCurveTo(-0.56, 0.56, -0.64, 0.46)
  return s
}

function quarterPanelShape() {
  const s = new THREE.Shape()
  s.moveTo(-0.95, 0.045)
  s.lineTo(-0.86, 0.58)
  s.quadraticCurveTo(-0.68, 0.75, -0.47, 0.61)
  s.lineTo(-0.31, 0.39)
  s.quadraticCurveTo(-0.55, 0.3, -0.78, 0.16)
  s.quadraticCurveTo(-0.9, 0.1, -0.95, 0.045)
  return s
}

export function buildShoe() {
  const parts = []

  // Sole stack: outsole, midsole and a small visible air/window detail.
  parts.push(P('sole', 'outsole', shoeFootprint({ length: 2.34, height: 0.105, width: 0.88, lift: -0.045 }), [0, -0.345, 0]))
  parts.push(P('sole', 'midsole', shoeFootprint({ length: 2.25, height: 0.18, width: 0.84, lift: -0.015 }), [0, -0.245, 0]))
  const airWindow = capsule(0.052, 0.22, 12)
  airWindow.rotateZ(Math.PI / 2)
  ;[-1, 1].forEach((s) => {
    parts.push(P('sole', `air_window_${s < 0 ? 'left' : 'right'}`, airWindow.clone(), [0.58, -0.235, s * 0.432], [0, 0, 0.06]))
  })

  // Main upper and heel/toe volumes.
  parts.push(P('body', 'upper', shoeUpper(), [-0.02, 0.075, 0]))
  const toeGeo = new THREE.SphereGeometry(0.37, 32, 22)
  toeGeo.scale(1.08, 0.56, 0.86)
  toeGeo.normalizeNormals()
  parts.push(P('body', 'toe_cap', toeGeo, [0.76, -0.035, 0]))

  const heelGeo = new THREE.SphereGeometry(0.36, 28, 20)
  heelGeo.scale(0.82, 1.06, 0.9)
  heelGeo.normalizeNormals()
  parts.push(P('body', 'heel_counter', heelGeo, [-0.72, 0.12, 0]))

  // Side overlays are thin shells on both sides; they catch highlights like real panels.
  const zSide = 0.346
  const swoosh = extrude(swooshShape(), 0.024, 0.005, 14)
  const quarter = extrude(quarterPanelShape(), 0.026, 0.006, 12)
  const toeOverlay = sidePanel([
    [0.36, 0.24],
    [0.72, 0.18],
    [1.0, 0.055],
    [0.86, -0.015],
    [0.5, 0.02],
    [0.28, 0.11],
  ], 0.024, 0.005)
  ;[-1, 1].forEach((s) => {
    const n = s < 0 ? 'left' : 'right'
    parts.push(P('body', `quarter_${n}`, quarter.clone(), [-0.02, 0.085, s * zSide], [0, s < 0 ? Math.PI : 0, 0]))
    parts.push(P('body', `swoosh_${n}`, swoosh.clone(), [-0.02, 0.075, s * (zSide + 0.012)], [0, s < 0 ? Math.PI : 0, 0]))
    parts.push(P('body', `toe_overlay_${n}`, toeOverlay.clone(), [0, 0.025, s * (zSide + 0.01)], [0, s < 0 ? Math.PI : 0, 0]))
  })

  const collarGeo = new THREE.TorusGeometry(0.32, 0.09, 20, 44)
  collarGeo.rotateX(Math.PI / 2.25)
  collarGeo.scale(1.12, 0.92, 1.16)
  collarGeo.normalizeNormals()
  parts.push(P('body', 'collar', collarGeo, [-0.58, 0.39, 0]))

  const tongueGeo = roundedBox(0.46, 0.075, 0.38, 0.035, 4)
  parts.push(P('laces', 'tongue', tongueGeo, [-0.16, 0.365, 0], [0, 0, -0.5]))

  // Eyelets + laces. Eyelet meshes stay under `laces`, so the existing part still controls them.
  const eyelet = new THREE.TorusGeometry(0.035, 0.012, 8, 18)
  eyelet.rotateX(Math.PI / 2)
  const laceGeo = capsule(0.026, 0.34, 12)
  laceGeo.rotateX(Math.PI / 2)
  const laceXs = [0.04, 0.19, 0.34, 0.49]
  laceXs.forEach((x, i) => {
    const y = 0.255 - i * 0.047
    ;[-1, 1].forEach((s) => {
      parts.push(P('laces', `eyelet_${i + 1}_${s < 0 ? 'left' : 'right'}`, eyelet.clone(), [x, y + 0.02, s * 0.19], [0.18, 0, 0]))
    })
    parts.push(P('laces', `lace_${i + 1}`, laceGeo.clone(), [x, y, 0], [0, 0, -0.34]))
  })

  return { group: { position: [0, -0.18, 0], rotation: [0, 0, 0] }, parts }
}

/* ------------------------------------------------------------------- watch */
function strapGeometry(length, wNearCase, wTip) {
  const s = new THREE.Shape()
  s.moveTo(-wNearCase / 2, 0)
  s.lineTo(wNearCase / 2, 0)
  s.lineTo(wTip / 2, length)
  s.quadraticCurveTo(0, length + 0.08, -wTip / 2, length)
  s.closePath()
  return extrude(s, 0.12, 0.018, 8)
}

export function buildWatch() {
  const strapTop = strapGeometry(1.06, 0.52, 0.34)
  const strapBottom = strapGeometry(1.06, 0.52, 0.38)

  const caseGeo = new THREE.CylinderGeometry(0.63, 0.58, 0.28, 64)
  caseGeo.rotateX(Math.PI / 2)
  caseGeo.normalizeNormals()
  const bezel = new THREE.TorusGeometry(0.56, 0.075, 18, 64)
  const dialGeo = new THREE.CylinderGeometry(0.49, 0.49, 0.038, 64)
  dialGeo.rotateX(Math.PI / 2)
  const crown = new THREE.CylinderGeometry(0.065, 0.065, 0.16, 20)
  crown.rotateZ(Math.PI / 2)

  const lugGeo = roundedBox(0.16, 0.34, 0.18, 0.035, 4)
  const buckle = new THREE.TorusGeometry(0.18, 0.025, 10, 28)
  buckle.scale(1.15, 0.78, 1)
  buckle.normalizeNormals()

  const bits = []
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const big = i % 3 === 0
    const m = new THREE.BoxGeometry(big ? 0.052 : 0.028, big ? 0.13 : 0.07, 0.014)
    const mat = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.sin(a) * 0.4, Math.cos(a) * 0.4, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -a)),
      new THREE.Vector3(1, 1, 1)
    )
    m.applyMatrix4(mat)
    bits.push(m)
  }
  const hourHand = new THREE.BoxGeometry(0.045, 0.25, 0.016)
  hourHand.translate(0, 0.1, 0)
  hourHand.rotateZ(-0.9)
  const minHand = new THREE.BoxGeometry(0.032, 0.38, 0.016)
  minHand.translate(0, 0.15, 0)
  minHand.rotateZ(0.5)
  const secHand = new THREE.BoxGeometry(0.012, 0.42, 0.01)
  secHand.translate(0, 0.12, 0)
  secHand.rotateZ(2.25)
  bits.push(hourHand, minHand, secHand)
  const marks = mergeGeometries(bits.map((b) => b.toNonIndexed()))
  marks.translate(0, 0, 0.0)

  return {
    group: { position: [0, 0, 0], rotation: [0.3, 0, 0] },
    parts: [
      P('strap', 'band_top', strapTop, [0, 0.62, -0.085], [0, 0, -0.035]),
      P('strap', 'band_bottom', strapBottom, [0, -0.62, -0.085], [0, 0, Math.PI + 0.035]),
      P('strap', 'buckle', buckle, [0, -1.36, -0.085]),
      P('strap', 'keeper', roundedBox(0.42, 0.11, 0.15, 0.025, 3), [0, -0.98, -0.085]),
      P('case', 'body', caseGeo, [0, 0, 0]),
      P('case', 'bezel', bezel, [0, 0, 0.15]),
      P('case', 'lug_top_left', lugGeo.clone(), [-0.33, 0.61, -0.03], [0, 0, -0.12]),
      P('case', 'lug_top_right', lugGeo.clone(), [0.33, 0.61, -0.03], [0, 0, 0.12]),
      P('case', 'lug_bottom_left', lugGeo.clone(), [-0.33, -0.61, -0.03], [0, 0, 0.12]),
      P('case', 'lug_bottom_right', lugGeo.clone(), [0.33, -0.61, -0.03], [0, 0, -0.12]),
      P('case', 'crown', crown, [0.7, 0.08, 0]),
      P('dial', 'face', dialGeo, [0, 0, 0.132]),
      P('dial', 'markers', marks, [0, 0, 0.158]),
    ],
  }
}

/* -------------------------------------------------------------------- ring */
export function buildRing() {
  const band = new THREE.TorusGeometry(0.74, 0.135, 28, 72)
  band.scale(1, 1.12, 0.92)
  band.normalizeNormals()

  const setting = new THREE.CylinderGeometry(0.12, 0.17, 0.18, 28)
  const prong = new THREE.CylinderGeometry(0.026, 0.034, 0.34, 10)
  const gem = new THREE.OctahedronGeometry(0.29, 1)
  gem.scale(1, 1.24, 1)
  gem.normalizeNormals()
  const table = new THREE.CylinderGeometry(0.16, 0.22, 0.08, 6)

  const parts = [P('band', 'ring', band), P('band', 'setting', setting, [0, 0.86, 0])]
  const prongRot = [
    [0.38, 0, 0.22],
    [-0.38, 0, -0.22],
    [0.38, 0, -0.22],
    [-0.38, 0, 0.22],
  ]
  prongRot.forEach((r, i) => {
    parts.push(P('band', `prong_${i + 1}`, prong.clone(), [0, 0.98, 0], r))
  })
  parts.push(P('gem', 'stone', gem, [0, 1.1, 0]))
  parts.push(P('gem', 'table', table, [0, 1.27, 0], [0, Math.PI / 6, 0]))
  return { group: { position: [0, 0, 0], rotation: [0.4, 0.2, 0] }, parts }
}

/* -------------------------------------------------------------------- lamp */
function lampBaseGeometry() {
  const pts = [
    V2(0.0, 0.0),
    V2(0.42, 0.0),
    V2(0.52, 0.07),
    V2(0.5, 0.22),
    V2(0.34, 0.34),
    V2(0.18, 0.4),
    V2(0.0, 0.42),
  ]
  const g = new THREE.LatheGeometry(pts, 56)
  g.computeVertexNormals()
  return g
}

export function buildLamp() {
  const baseGeo = lampBaseGeometry()
  const stem = new THREE.CylinderGeometry(0.065, 0.085, 0.48, 24)
  const neck = new THREE.CylinderGeometry(0.045, 0.06, 0.18, 20)
  const shade = new THREE.CylinderGeometry(0.44, 0.84, 0.78, 64, 1, true)
  const rimTop = new THREE.TorusGeometry(0.44, 0.018, 10, 64)
  const rimBottom = new THREE.TorusGeometry(0.84, 0.022, 10, 72)
  const diffuser = new THREE.CylinderGeometry(0.39, 0.74, 0.68, 48, 1, true)
  const switchGeo = new THREE.SphereGeometry(0.055, 16, 12)
  switchGeo.scale(1, 0.55, 1)
  switchGeo.normalizeNormals()

  return {
    group: { position: [0, -0.2, 0], rotation: [0, 0, 0] },
    parts: [
      P('base', 'foot', baseGeo, [0, -0.62, 0]),
      P('base', 'stem', stem, [0, -0.22, 0]),
      P('base', 'neck', neck, [0, 0.08, 0]),
      P('base', 'switch', switchGeo, [0.18, -0.46, 0.28]),
      P('shade', 'drum', shade, [0, 0.52, 0]),
      P('shade', 'rim_top', rimTop, [0, 0.91, 0], [Math.PI / 2, 0, 0]),
      P('shade', 'rim_bottom', rimBottom, [0, 0.13, 0], [Math.PI / 2, 0, 0]),
      P('shade', 'diffuser', diffuser, [0, 0.5, 0]),
    ],
  }
}

export function buildProduct(kind, style) {
  if (kind === 'sneaker') return buildShoe()
  if (kind === 'glasses') return buildGlasses(style)
  if (kind === 'watch') return buildWatch()
  if (kind === 'ring') return buildRing()
  return buildLamp()
}

/** Plain THREE.Group (used by the .glb exporter). */
export function buildThreeGroup(kind, style, defaultColors = {}) {
  const { group: g, parts } = buildProduct(kind, style)
  const root = new THREE.Group()
  root.name = `${kind}${style ? `_${style}` : ''}`
  root.position.set(...g.position)
  root.rotation.set(...g.rotation)
  const mats = {}
  parts.forEach((p) => {
    mats[p.part] ??= new THREE.MeshStandardMaterial({
      name: p.part,
      color: defaultColors[p.part] || '#b8b8b8',
      roughness: 0.6,
      metalness: 0.1,
    })
    const mesh = new THREE.Mesh(p.geometry, mats[p.part])
    mesh.name = p.name
    mesh.position.set(...p.position)
    mesh.rotation.set(...p.rotation)
    root.add(mesh)
  })
  return root
}
