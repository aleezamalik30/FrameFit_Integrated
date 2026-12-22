// Shared helpers: which 3D "kind" a product is, which glasses silhouette it uses,
// and how a mesh name inside a .glb is mapped back to a customizer part.

export const KIND_TARGET_SIZE = {
  // longest side (world units) every model is normalised to, so any .glb
  // dropped into public/models frames the same way as the built-in ones.
  glasses: 2.9,
  sneaker: 2.5,
  watch: 2.4,
  ring: 2.0,
  lamp: 1.9,
}

export function getProductKind(product) {
  const id = String(product?.id || '')
  const cat = product?.category
  if (id.startsWith('shoe') || cat === 'Shoes') return 'sneaker'
  if (id.startsWith('glasses') || cat === 'Glasses') return 'glasses'
  if (id.startsWith('watch') || cat === 'Watches') return 'watch'
  if (id.startsWith('ring') || cat === 'Jewellery') return 'ring'
  return 'lamp'
}

// Same rules the catalog filter uses (CatalogPage.getFrameShape), so the 3D
// silhouette always matches the "Shape" the shopper filtered by.
export function getGlassesStyle(product) {
  const raw = `${product?.shape || ''} ${product?.frameShape || ''} ${product?.style || ''} ${product?.name || ''}`.toLowerCase()
  if (raw.includes('round') || raw.includes('circle') || raw.includes('halo')) return 'round'
  if (raw.includes('aviator') || raw.includes('pilot') || raw.includes('crest')) return 'aviator'
  if (raw.includes('wayfarer') || raw.includes('classic') || raw.includes('oxford')) return 'wayfarer'
  if (raw.includes('brow') || raw.includes('club')) return 'browline'
  if (raw.includes('square') || raw.includes('box')) return 'square'
  return 'rectangle'
}

// Names a modeller might use in Blender/Blockbench -> customizer part.
export const PART_ALIASES = {
  frame: ['frame', 'rim', 'temple', 'bridge', 'hinge', 'arm'],
  lens: ['lens', 'glass'],
  body: ['body', 'upper', 'toe', 'collar', 'heel', 'quarter'],
  sole: ['sole', 'midsole', 'outsole'],
  laces: ['lace', 'tongue', 'eyelet'],
  case: ['case', 'bezel', 'crown', 'lug'],
  strap: ['strap', 'belt', 'buckle'],
  dial: ['dial', 'face', 'hand', 'marker', 'index'],
  band: ['band', 'shank', 'setting', 'prong'],
  gem: ['gem', 'stone', 'diamond', 'jewel'],
  shade: ['shade', 'lampshade', 'diffuser'],
  base: ['base', 'stand', 'pole', 'stem', 'neck'],
}

function matchName(name, partKeys) {
  const n = String(name || '').toLowerCase()
  if (!n) return null
  // 1. exact / "<part>_something" / "<part>.001"
  const direct = partKeys.find((k) => n === k || n.startsWith(`${k}_`) || n.startsWith(`${k}.`) || n.startsWith(`${k}-`) || n.startsWith(`${k} `))
  if (direct) return direct
  // 2. the part name appears anywhere in the mesh name
  const contains = partKeys.find((k) => n.includes(k))
  if (contains) return contains
  // 3. known aliases
  return partKeys.find((k) => (PART_ALIASES[k] || []).some((a) => n.includes(a))) || null
}

// Walks up the scene graph (mesh -> parent group -> ...) so a mesh named
// "Mesh_12" inside a node called "laces" still maps to the right part.
// Returns null when nothing matches: the mesh keeps its own material and is
// simply not clickable, instead of silently hijacking the first part.
export function resolvePartKey(object, design) {
  if (!design || !design.parts) return null
  const keys = Object.keys(design.parts)
  let node = object
  while (node) {
    const hit = matchName(node.name, keys)
    if (hit) return hit
    node = node.parent
  }
  return null
}
