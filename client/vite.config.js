import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { copyFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const mediapipe = JSON.parse(readFileSync('./node_modules/@mediapipe/tasks-vision/package.json', 'utf8'))
const copyApiScript = {
  name: 'copy-storefront-api',
  apply: 'build',
  closeBundle() {
    copyFileSync(resolve('api.js'), resolve('dist/api.js'))
  },
}

export default defineConfig({
  plugins: [react(), copyApiScript],
  define: { __MP_VERSION__: JSON.stringify(mediapipe.version) },
})
