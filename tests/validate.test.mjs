import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../scripts/validate.mjs', import.meta.url))

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'tid-validate-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'public/signs'), { recursive: true })
  const hands = JSON.parse(readFileSync('public/handshapes.json', 'utf8'))
  const sign = JSON.parse(readFileSync('public/signs/test_temas.json', 'utf8'))
  const write = (file, data) => writeFileSync(join(root, 'public', file), data)
  return {
    hands, sign, write,
    run() {
      write('handshapes.json', JSON.stringify(hands))
      write('signs/test_temas.json', JSON.stringify(sign))
      return spawnSync(process.execPath, [cli], { cwd: root, encoding: 'utf8' })
    }
  }
}

test('geçerli temas örneği ve farklı ölçeklerde yönler', t => {
  const data = fixture(t)
  data.sign.keyframes[0].right.palm = [0, -1e-30, 0]
  const result = data.run()
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /1 işaret/)
})

test('dosya adı, tanımsız şekil ve iki elde paralel veya zıt yönler', t => {
  const data = fixture(t)
  data.sign.name = 'test_farkli'
  const { right, left } = data.sign.keyframes[0]
  right.shape = 'test_eksik'
  right.fingers = right.palm.map(value => value * 2)
  left.fingers = left.palm.map(value => value * -3)
  const result = data.run()
  assert.equal(result.status, 1)
  for (const path of ['name', 'keyframes/0/right/shape', 'keyframes/0/right/fingers', 'keyframes/0/left/fingers']) {
    assert.ok(result.stderr.includes(`test_temas.json/${path}`), result.stderr)
  }
})

test('bozuk JSON diğer dosyalardaki şema hatalarını gizlemez', t => {
  const data = fixture(t)
  data.write('signs/test_bozuk.json', '{')
  data.hands.shapes.test_open.index.pop()
  data.sign.keyframes[0].duration = 0
  data.sign.keyframes[0].left.palm = [0, 0, 0]
  const result = data.run()
  assert.equal(result.status, 1)
  assert.match(result.stderr, /test_bozuk\.json/)
  assert.match(result.stderr, /handshapes\.json\/shapes\/test_open\/index/)
  assert.match(result.stderr, /keyframes\/0\/duration/)
  assert.match(result.stderr, /keyframes\/0\/left\/palm/)
})
