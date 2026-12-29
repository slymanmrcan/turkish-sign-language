import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import { defineConfig } from 'vite'
import { catalogWords } from './src/player/catalog.js'

const compressible = /\.(?:html|js|mjs|css|json|svg|vrm)$/u
const largeBinaryBytes = 1024 * 1024

export function precompressDirectory(outDir) {
  for (const entry of readdirSync(outDir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !compressible.test(entry.name)) continue
    const file = join(entry.parentPath, entry.name)
    const raw = readFileSync(file)
    if (!raw.byteLength) continue
    const large = raw.byteLength >= largeBinaryBytes
    const gz = gzipSync(raw, { level: large ? 6 : 9 })
    if (gz.byteLength < raw.byteLength) writeFileSync(`${file}.gz`, gz)
    const br = brotliCompressSync(raw, {
      params: { [constants.BROTLI_PARAM_QUALITY]: large ? 5 : constants.BROTLI_MAX_QUALITY }
    })
    if (br.byteLength < raw.byteLength) writeFileSync(`${file}.br`, br)
  }
}

export default defineConfig(() => {
  let outDir = ''
  return {
    plugins: [
      {
        name: 'tid-word-list',
        transformIndexHtml(html, context) {
          if (!html.includes('id="words"')) return
          // Geliştirmede her sayfa yüklemesinde, üretimde derleme sırasında yalnızca adları oku.
          const files = readdirSync(join(dirname(context.filename), 'public/signs'), { withFileTypes: true })
          const words = catalogWords(files.filter(file => file.isFile()).map(file => file.name))
          return [{
            tag: 'script',
            attrs: { id: 'word-list', type: 'application/json' },
            children: JSON.stringify(words).replaceAll('<', '\\u003c'),
            injectTo: 'head'
          }]
        }
      },
      {
        name: 'tid-precompress',
        apply: 'build',
        configResolved(config) {
          outDir = resolve(config.root, config.build.outDir)
        },
        closeBundle() {
          precompressDirectory(outDir)
        }
      }
    ]
  }
})
