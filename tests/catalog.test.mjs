import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { brotliDecompressSync, gunzipSync } from 'node:zlib'
import { test } from 'node:test'
import { build, createServer } from 'vite'
import { catalogWords, searchWords } from '../src/player/catalog.js'

test('sözlük pilot sırasını korur, kelimeleri Türkçe sıralar ve tekrarları ayıklar', () => {
  const files = [
    'siz.json', 'merhaba.json', 'sen.json', 'biz.json', 'ben.json',
    'ç.json', 'c.json', 'ı.json', 'i.json', 'c\u0327.json',
    'test_temas.json', 'harf_ı.json', '.gizli.json', 'boş luk.json', 'SEN.json',
    'notlar.md', 'alt/ben.json', 'alt\\ben.json'
  ]
  assert.deepEqual(catalogWords(files), ['merhaba', 'ben', 'sen', 'biz', 'siz', 'c', 'ç', 'ı', 'i'])
  assert.deepEqual(catalogWords([]), [])
})

test('arama tam eşleşmeyi, başlangıcı ve içeren adları bu sırada verir', () => {
  const names = ['ben', 'biz', 'sen', 'sen_ben', 'ben_sen', 'ışık', 'iş']
  assert.deepEqual(searchWords(names, '  SEN  '), ['sen', 'sen_ben', 'ben_sen'])
  assert.deepEqual(searchWords(names, 'SEN   BEN'), ['sen_ben'])
  assert.deepEqual(searchWords(names, 'I'), ['ışık'])
  assert.deepEqual(searchWords(names, 'İ'), ['iş', 'biz'])
  assert.deepEqual(searchWords(names, 'I\u0307S\u0327'), ['iş'])
  assert.deepEqual(searchWords(names, '   '), names)
  assert.deepEqual(searchWords(names, 'xyz'), [])
})

test('Vite yeniden yüklemede yalnızca dosya adlarını alır, yeni kelimeyi bulur', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tid-catalog-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const directory = join(root, 'public/signs')
  mkdirSync(join(directory, 'klasör.json'), { recursive: true })
  const add = name => copyFileSync(`public/signs/${name}.json`, join(directory, `${name}.json`))
  add('test_temas')
  add('ben')
  const server = await createServer({
    root, configFile: resolve('vite.config.mjs'),
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true }
  })
  t.after(() => server.close())
  const page = readFileSync('index.html', 'utf8')
  async function names() {
    const html = await server.transformIndexHtml('/index.html', page)
    assert.ok(!html.includes('keyframes'))
    return JSON.parse(html.match(/<script id="word-list" type="application\/json">(.*?)<\/script>/)[1])
  }
  assert.deepEqual(await names(), ['ben'])
  add('sen')
  assert.deepEqual(await names(), ['ben', 'sen'])
})

test('üretim derlemesi kaynak dosyaları koruyarak kayıpsız .gz ve .br çıktıları üretir', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tid-precompress-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'public/signs'), { recursive: true })
  mkdirSync(join(root, 'src'), { recursive: true })
  copyFileSync('public/signs/ben.json', join(root, 'public/signs/ben.json'))
  const vrm = Buffer.from('glTF\x02\x00\x00\x00'.repeat(256))
  const randomVrm = randomBytes(512)
  const png = Buffer.from('PNG'.repeat(256))
  writeFileSync(join(root, 'public/avatar.vrm'), vrm)
  writeFileSync(join(root, 'public/random.vrm'), randomVrm)
  writeFileSync(join(root, 'public/portre.png'), png)
  writeFileSync(join(root, 'src/app.js'), `console.log(${JSON.stringify('merhaba '.repeat(80))})\n`)
  writeFileSync(
    join(root, 'index.html'),
    '<!doctype html><html><head><script type="module" src="/src/app.js"></script></head><body><div id="words"></div></body></html>'
  )

  await build({ root, configFile: resolve('vite.config.mjs'), logLevel: 'silent' })
  const out = join(root, 'dist')
  for (const rel of ['index.html', 'signs/ben.json', 'avatar.vrm']) {
    const file = join(out, rel)
    const raw = readFileSync(file)
    const gz = readFileSync(`${file}.gz`)
    const br = readFileSync(`${file}.br`)
    assert.ok(gz.byteLength < raw.byteLength, `${rel}.gz daha küçük olmalı`)
    assert.ok(br.byteLength < raw.byteLength, `${rel}.br daha küçük olmalı`)
    assert.deepEqual(gunzipSync(gz), raw)
    assert.deepEqual(brotliDecompressSync(br), raw)
  }
  assert.deepEqual(readFileSync(join(out, 'avatar.vrm')), vrm)
  assert.equal(existsSync(join(out, 'random.vrm.gz')), false)
  assert.equal(existsSync(join(out, 'random.vrm.br')), false)
  assert.equal(existsSync(join(out, 'portre.png.gz')), false)
  assert.equal(existsSync(join(out, 'portre.png.br')), false)
})
