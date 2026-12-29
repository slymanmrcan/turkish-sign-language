import { readFileSync, readdirSync } from 'node:fs'
import Ajv2020 from 'ajv/dist/2020.js'
import schema from '../schemas/handshapes.schema.json' with { type: 'json' }
import { validateSign } from '../src/sign-validation.js'

const ajv = new Ajv2020({ strict: true, allErrors: true, ownProperties: true })
const checkShapes = ajv.compile(schema)
const errors = []

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    errors.push(`${file} — ${error.message}`)
  }
}

function readShapes() {
  const file = 'public/handshapes.json'
  const data = readJson(file)
  if (data === undefined) return
  if (checkShapes(data)) return data.shapes
  for (const error of checkShapes.errors) {
    errors.push(`${file}${error.instancePath} — ${error.message}`)
  }
}

const shapes = readShapes()
const files = readdirSync('public/signs').filter(name => name.endsWith('.json')).sort()

for (const filename of files) {
  const file = `public/signs/${filename}`
  const data = readJson(file)
  if (data === undefined) continue
  const result = validateSign(data, filename.slice(0, -5), shapes)
  for (const error of result.errors) errors.push(`${file}${error}`)
}

if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else {
  console.log(`${files.length} işaret, ${Object.keys(shapes).length} el şekli doğrulandı.`)
}
