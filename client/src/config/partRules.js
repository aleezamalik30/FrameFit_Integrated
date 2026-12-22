import { getProductKind } from '../scene/productKinds.js'

/**
 * What each part of each product can REALLY be made of.
 * Every entry is a valid (finish, surface) pair, so impossible combinations
 * (a glossy fabric lamp shade, a "none" shoe upper, a canvas ring) cannot be chosen or saved.
 * The FIRST pair of a part is its starting look. A part with a single pair offers no finish/surface choice, only colour.
 */
const P = (material, texture = 'none') => ({ material, texture })

export const PART_RULES = {
  sneaker: {
    upper: [P('matte', 'leather'), P('glossy', 'leather'), P('matte', 'fabric')],
    overlay: [P('matte', 'leather'), P('glossy', 'leather'), P('matte', 'fabric')],
    laces: [P('matte', 'fabric')],
    sole: [P('matte')], // rubber
  },
  watch: {
    case: [P('matte'), P('glossy'), P('metallic')],
    strap: [P('matte'), P('glossy'), P('matte', 'leather')],
    dial: [P('matte'), P('glossy')],
  },
  glasses: {
    frame: [P('metallic'), P('glossy'), P('matte')],
    lens: [P('glass')],
  },
  ring: {
    band: [P('metallic'), P('glossy'), P('matte')],
    gem: [P('glass')],
  },
  lamp: {
    shade: [P('matte', 'fabric'), P('matte'), P('glossy'), P('metallic')],
    base: [P('glossy'), P('glass'), P('metallic'), P('matte'), P('matte', 'wood'), P('glossy', 'wood')],
  },
}

const TEXTURE_LABEL = { none: 'Plain', leather: 'Leather', fabric: 'Fabric', wood: 'Wood' }
const FINISH_LABEL = { matte: 'Matte', glossy: 'Glossy', metallic: 'Metallic', glass: 'Glass' }

export const textureLabel = (kind, texture) => (kind === 'sneaker' && texture === 'fabric' ? 'Canvas' : TEXTURE_LABEL[texture] || texture)
export const finishLabel = (kind, material, texture) =>
  kind === 'sneaker' && material === 'glossy' && texture === 'leather' ? 'Patent' : FINISH_LABEL[material] || material

export const getPartOptions = (kind, part) => PART_RULES[kind]?.[part] || null
const uniq = (a) => [...new Set(a)]

/** Finishes allowed for the part's CURRENT surface, and surfaces allowed overall (each list is empty when there is no real choice). */
export function getChoices(kind, part, state) {
  const opts = getPartOptions(kind, part)
  if (!opts) return { finishes: null, textures: null }
  const tex = state.texture || 'none'
  const finishes = uniq(opts.filter((o) => o.texture === tex).map((o) => o.material))
  const textures = uniq(opts.map((o) => o.texture))
  return { finishes: finishes.length > 1 ? finishes : [], textures: textures.length > 1 ? textures : [] }
}

/** Force a part's state to a valid (finish, surface) pair. `prefer` says which of the two the person just changed. */
export function coerceState(kind, part, state, prefer = 'material') {
  const opts = getPartOptions(kind, part)
  if (!opts) return state
  const m = state.material
  const t = state.texture || 'none'
  if (opts.some((o) => o.material === m && o.texture === t)) return { ...state, texture: t }
  const byMat = opts.find((o) => o.material === m)
  const byTex = opts.find((o) => o.texture === t)
  const pick = (prefer === 'texture' ? byTex || byMat : byMat || byTex) || opts[0]
  return { ...state, material: pick.material, texture: pick.texture }
}

export const defaultPair = (kind, part) => getPartOptions(kind, part)?.[0] || null
export { getProductKind }
