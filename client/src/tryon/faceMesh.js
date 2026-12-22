import * as THREE from 'three'

/**
 * Turns MediaPipe's list of face "edges" into triangles, so we can build an invisible
 * copy of the user's face. That invisible face is drawn into the depth buffer only, which
 * is what makes the far temple arm and the parts of the frame behind the nose disappear
 * correctly when the head turns.
 */
export function trianglesFromEdges(connections) {
  const neighbours = new Map()
  const link = (a, b) => {
    if (!neighbours.has(a)) neighbours.set(a, new Set())
    neighbours.get(a).add(b)
  }
  connections.forEach(({ start, end }) => {
    link(start, end)
    link(end, start)
  })
  const triangles = []
  neighbours.forEach((set, a) => {
    set.forEach((b) => {
      if (b <= a) return
      neighbours.get(b).forEach((c) => {
        if (c > b && set.has(c)) triangles.push(a, b, c)
      })
    })
  })
  return triangles
}

export function createFaceGeometry(triangleIndices, vertexCount = 478) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3))
  geometry.setIndex(triangleIndices)
  return geometry
}

export function updateFaceGeometry(geometry, pts) {
  const attr = geometry.getAttribute('position')
  const count = Math.min(attr.count, pts.length)
  for (let i = 0; i < count; i += 1) attr.setXYZ(i, pts[i].x, pts[i].y, pts[i].z)
  attr.needsUpdate = true
  // Normals are required for shadows to land on the face (without them the shadow
  // coordinates become NaN and nothing is drawn).
  geometry.computeVertexNormals()
}
