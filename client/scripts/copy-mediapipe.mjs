// Copies the MediaPipe WebAssembly files from node_modules into public/mediapipe/wasm so the
// face tracker is served by this project (offline-friendly). Runs automatically before dev/build.
import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const from = resolve(root, 'node_modules/@mediapipe/tasks-vision/wasm')
const to = resolve(root, 'public/mediapipe/wasm')
if (!existsSync(from)) {
  console.warn('[mediapipe] node_modules not installed yet; run npm install first.')
  process.exit(0)
}
mkdirSync(to, { recursive: true })
cpSync(from, to, { recursive: true })
console.log('[mediapipe] wasm files ready in public/mediapipe/wasm')
