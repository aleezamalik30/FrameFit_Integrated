import { trianglesFromEdges } from './faceMesh.js'

/**
 * Loads the MediaPipe face tracker. The tracker files are served from this project
 * (public/mediapipe), so the try-on also works offline and loads faster. If they are
 * missing it falls back to the public CDN.
 */
const BASE = import.meta.env.BASE_URL || '/'
const SOURCES = [
  { wasm: `${BASE}mediapipe/wasm`, model: `${BASE}mediapipe/face_landmarker.task` },
  {
    wasm: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${__MP_VERSION__}/wasm`,
    model: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
  },
]

export async function createTracker(runningMode = 'VIDEO') {
  const vision = await import('@mediapipe/tasks-vision')
  let lastError = null
  for (const source of SOURCES) {
    try {
      const fileset = await vision.FilesetResolver.forVisionTasks(source.wasm)
      let landmarker = null
      for (const delegate of ['GPU', 'CPU']) {
        try {
          landmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: source.model, delegate },
            runningMode,
            numFaces: 1,
            outputFacialTransformationMatrixes: true,
            minFaceDetectionConfidence: 0.5,
            minFacePresenceConfidence: 0.5,
            minTrackingConfidence: 0.5,
          })
          break
        } catch (e) {
          lastError = e
        }
      }
      if (landmarker) {
        const triangles = trianglesFromEdges(vision.FaceLandmarker.FACE_LANDMARKS_TESSELATION)
        return { landmarker, triangles, vision }
      }
    } catch (e) {
      lastError = e
    }
  }
  throw lastError || new Error('Face tracking could not be loaded.')
}
