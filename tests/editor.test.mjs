import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const vite = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})
after(() => vite.close())
const { checkDraft } = await vite.ssrLoadModule('/src/editor/editor.ts')
const hands = readFileSync('public/handshapes.json', 'utf8')
const { shapes } = JSON.parse(hands)
const source = readFileSync('public/signs/test_temas.json', 'utf8')
const check = (text, previous) => checkDraft(text, 'test_temas', shapes, previous)

test('ilk açılışta son kare, sonra değişen kare önizlenir', () => {
  const initial = check(source)
  assert.deepEqual(initial.errors, [])
  assert.equal(initial.preview.index, 1)
  const edited = check(source.replace('500', '800'), initial.preview)
  assert.equal(edited.preview.index, 0)
  assert.equal(edited.preview.sign.keyframes[0].duration, 800)
  const formatted = check(JSON.stringify(edited.preview.sign), edited.preview)
  assert.equal(formatted.preview.index, 0)
  const shorter = structuredClone(initial.preview.sign)
  shorter.keyframes.pop()
  assert.equal(check(JSON.stringify(shorter), initial.preview).preview.index, 0)
})

test('bozuk JSON satır ve sütunu gösterir, yorum ve son virgül kabul edilmez', () => {
  const previous = check(source).preview
  for (const text of ['{\n  "keyframes": }', '{\n  "keyframes": ]']) {
    const result = check(text, previous)
    assert.equal(result.preview, previous)
    assert.match(result.errors[0], /Geçersiz JSON/)
    assert.deepEqual(result.position, { line: 2, column: 16, offset: 17, length: 1 })
  }
  for (const text of ['', source.slice(0, -3), '// yorum\n' + source, source.replace(']\n}', '],\n}')]) {
    const result = check(text)
    assert.equal(result.preview, undefined)
    assert.match(result.errors[0], /JSON/)
    assert.ok(result.position.line >= 1)
  }
})

test('hatalı el şekli ve yön son geçerli düzenlemeyi korur, düzeltme yeni pozu seçer', () => {
  const edited = source.replace('0.25', '0.15')
  const previous = check(edited, check(source).preview).preview
  const sign = JSON.parse(edited)
  const hand = sign.keyframes[1].left
  for (const [field, value] of [
    ['shape', 'test_yok'], ['fingers', [0, 1, 0]], ['palm', [0, 0, 0]]
  ]) {
    const saved = hand[field]
    hand[field] = value
    const text = JSON.stringify(sign, null, 2)
    const result = check(text, previous)
    assert.equal(result.preview, previous)
    assert.ok(result.errors[0].startsWith('/keyframes/1/left/' + field))
    const { offset, length } = result.position
    assert.deepEqual(JSON.parse(text.slice(offset, offset + length)), value)
    hand[field] = saved
  }
  hand.position.offset[0] = -0.2
  const fixed = check(JSON.stringify(sign), previous)
  assert.equal(fixed.position, undefined)
  assert.deepEqual(fixed.errors, [])
  assert.equal(fixed.preview.index, 1)
  assert.deepEqual(fixed.preview.sign, sign)
})

test('editör ve CLI aynı dosya adı, şema, el şekli ve yön kontrollerini uygular', t => {
  const cli = fileURLToPath(new URL('../scripts/validate.mjs', import.meta.url))
  const cwd = mkdtempSync(join(tmpdir(), 'tid-editor-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  mkdirSync(join(cwd, 'public/signs'), { recursive: true })
  writeFileSync(join(cwd, 'public/handshapes.json'), hands)
  const file = 'public/signs/test_temas.json'
  for (const text of [
    source, '{', source.replace('test_temas', 'test_farkli'), source.replace('500', '0'),
    source.replace('test_flex_right', 'test_yok'), source.replace('[-1, 0, 0]', '[0, -1, 0]')
  ]) {
    writeFileSync(join(cwd, file), text)
    const result = spawnSync(process.execPath, [cli], { cwd, encoding: 'utf8' })
    const { preview, errors } = check(text)
    assert.equal(result.status, preview ? 0 : 1, result.stderr)
    if (text !== '{') {
      assert.equal(result.stderr.trim(), errors.map(message => file + message).join('\n'))
    }
  }
})
