import * as THREE from 'three'

/**
 * HEAD POSE FROM FACE LANDMARKS
 * -----------------------------
 * MediaPipe gives 478 points per face. Each point has x and y (0..1 across the picture) and a
 * z (relative depth, same scale as x, negative = nearer the camera).
 *
 * To put glasses on the face in real 3D we need to know, for every video frame:
 *   1. where the head is (position, in centimetres, in front of the camera),
 *   2. how it is turned (yaw = left/right, pitch = up/down, roll = tilt),
 *   3. how big it is (so the glasses are a real-world size, not an arbitrary one).
 *
 * We get all three from the landmarks alone:
 *   - SIZE: two real-world measurements are almost the same for every adult face
 *     (distance between the outer eye corners ~9.0 cm, cheekbone-to-cheekbone ~14.2 cm).
 *     Comparing them with the same distances measured in the picture gives centimetres-per-pixel.
 *   - DEPTH: a pinhole camera sees things smaller when they are further away, so
 *     distance = centimetres-per-pixel x focal length (in pixels).
 *   - ROTATION: three axes built from the points (eye line = X, forehead-chin = Y, and the
 *     cross product = Z, pointing out of the face). That rotation is what lets the glasses turn with the head.
 */

// Landmark numbers (from the MediaPipe face mesh).
export const LM = {
  eyeOuterR: 33, // the person's right eye, outer corner (appears on the LEFT of an un-mirrored picture)
  eyeOuterL: 263,
  eyeInnerR: 133,
  eyeInnerL: 362,
  irisR: 468,
  irisL: 473,
  forehead: 10,
  chin: 152,
  cheekR: 234,
  cheekL: 454,
}

const EYE_OUTER_CM = 9.0
const CHEEK_WIDTH_CM = 14.2

const v3 = () => new THREE.Vector3()

/**
 * @param lm       array of {x,y,z} landmarks (normalised 0..1)
 * @param w,h      picture size in pixels
 * @param fovDeg   vertical field of view of the camera we assume (a typical webcam is 40-55)
 * @returns pose in CAMERA SPACE (cm; camera at the origin looking down -Z), or null
 */
export function computeHeadPose(lm, w, h, fovDeg = 45, matrixData = null) {
  if (!lm || lm.length < 468 || !w || !h) return null
  const focalPx = h / 2 / Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2)

  // Landmarks in "picture pixel" units: u right, v up, r towards the camera.
  const U = (i) => (lm[i].x - 0.5) * w
  const V = (i) => -(lm[i].y - 0.5) * h
  const R = (i) => -lm[i].z * w
  const dist = (a, b) => Math.hypot(U(a) - U(b), V(a) - V(b), R(a) - R(b))

  const eyeD = dist(LM.eyeOuterR, LM.eyeOuterL)
  const cheekD = dist(LM.cheekR, LM.cheekL)
  if (eyeD < 4 || cheekD < 4) return null

  const cmPerPx = 0.5 * (EYE_OUTER_CM / eyeD + CHEEK_WIDTH_CM / cheekD)
  const headDistanceCm = cmPerPx * focalPx
  if (!Number.isFinite(headDistanceCm) || headDistanceCm < 8 || headDistanceCm > 600) return null

  // Every landmark in camera space (centimetres), with perspective handled properly.
  const pts = new Array(lm.length)
  for (let i = 0; i < lm.length; i += 1) {
    const depth = Math.max(5, headDistanceCm - R(i) * cmPerPx)
    const k = depth / focalPx
    pts[i] = new THREE.Vector3(U(i) * k, V(i) * k, -depth)
  }

  // Head axes.
  const eyeLine = pts[LM.eyeOuterL].clone().sub(pts[LM.eyeOuterR]).normalize()
  const cheekLine = pts[LM.cheekL].clone().sub(pts[LM.cheekR]).normalize()
  const right = eyeLine.add(cheekLine).normalize()
  const upRaw = pts[LM.forehead].clone().sub(pts[LM.chin]).normalize()
  const up = upRaw.sub(right.clone().multiplyScalar(upRaw.dot(right))).normalize()
  const forward = v3().crossVectors(right, up).normalize() // points OUT of the face

  let quaternion = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, forward))

  // MediaPipe can also report the head rotation directly (it fits a reference face to the
  // landmarks). That is steadier than our two-vector estimate, so prefer it when we have it.
  if (matrixData && matrixData.length >= 16) {
    const m = new THREE.Matrix4().fromArray(Array.from(matrixData))
    const pos = new THREE.Vector3()
    const rot = new THREE.Quaternion()
    m.decompose(pos, rot, new THREE.Vector3())
    if (Number.isFinite(rot.x + rot.y + rot.z + rot.w)) {
      quaternion = rot.normalize()
      right.set(1, 0, 0).applyQuaternion(quaternion)
      up.set(0, 1, 0).applyQuaternion(quaternion)
      forward.set(0, 0, 1).applyQuaternion(quaternion)
    }
  }

  // The glasses' lenses sit in front of the pupils.
  const pupilMid =
    lm.length >= 478
      ? pts[LM.irisR].clone().add(pts[LM.irisL]).multiplyScalar(0.5)
      : pts[LM.eyeOuterR].clone().add(pts[LM.eyeOuterL]).add(pts[LM.eyeInnerR]).add(pts[LM.eyeInnerL]).multiplyScalar(0.25)

  return {
    pts,
    quaternion,
    right,
    up,
    forward,
    pupilMid,
    headDistanceCm,
    cmPerPx,
    faceWidthCm: pts[LM.cheekL].distanceTo(pts[LM.cheekR]),
  }
}

/** Head yaw/pitch/roll in degrees (handy for the on-screen hints and for tests). */
export function eulerDegrees(quaternion) {
  const e = new THREE.Euler().setFromQuaternion(quaternion, 'YXZ')
  const deg = THREE.MathUtils.radToDeg
  return { yaw: deg(e.y), pitch: deg(e.x), roll: deg(e.z) }
}
