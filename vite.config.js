import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
  plugins: [react(), {
    name: 'fitflow-worker-version',
    writeBundle({dir}, bundle) {
      const file = join(dir,'sw.js')
      const worker = readFileSync(new URL('./public/sw.js',import.meta.url),'utf8')
      const build = createHash('sha256').update(worker).update(Object.keys(bundle).sort().join('|')).digest('hex').slice(0,16)
      writeFileSync(file,worker.replace('__BUILD__',build))
    },
  }],
  define: { __APP_VERSION__: JSON.stringify(`V${pkg.version}`) },
  test: { environment: 'node' },
})
