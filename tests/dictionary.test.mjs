import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, beforeEach, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})
after(() => vite.close())
const { resolveText, prepareSequence } = await vite.ssrLoadModule('/src/player/dictionary.ts')
const handshapes = JSON.parse(readFileSync('public/handshapes.json', 'utf8'))
const sample = JSON.parse(readFileSync('public/signs/test_temas.json', 'utf8'))
let shapes
beforeEach(() => { shapes = { ...handshapes.shapes } })

// Heceleme için örnek hareketin kopyalarını yalnızca bellekte tut.
function sign(name) {
  return { ...structuredClone(sample), name }
}

function mockFiles(t, files) {
  const paths = []
  t.mock.method(globalThis, 'fetch', async path => {
    paths.push(path)
    const name = decodeURIComponent(path.slice('/signs/'.length, -5))
    if (!Object.hasOwn(files, name)) return new Response(null, { status: 404 })
    const file = files[name]
    if (file instanceof Response) return file.clone()
    return Response.json(file)
  })
  return paths
}

test('kelime önceliklidir, alt çizgiler ve kelime sırası korunur', async t => {
  const movement = sign('test_hareket')
  const paths = mockFiles(t, { test_hareket: movement, test_temas: sample, harf_t: sign('harf_t') })
  const entries = await resolveText('  TEST_HAREKET\t \n test_temas  ', shapes)
  assert.deepEqual(entries, [{ kind: 'sign', sign: movement }, { kind: 'sign', sign: sample }])
  assert.deepEqual(paths, ['/signs/test_hareket.json', '/signs/test_temas.json'])
})

test('boş metin ve yalnızca boşluk içeren metin istek göndermez', async t => {
  const paths = mockFiles(t, {})
  for (const input of ['', '\t \n\u00a0']) assert.deepEqual(await resolveText(input, shapes), [])
  assert.deepEqual(paths, [])
})

test('kelime yoksa Türkçe I/ı ve İ/i ayrımı ve tekrarlı harflerin sırası korunur', async t => {
  const dotless = sign('harf_ı')
  const dotted = sign('harf_i')
  const paths = mockFiles(t, { harf_ı: dotless, harf_i: dotted })
  const entries = await resolveText('Iıİi', shapes)
  assert.deepEqual(paths, ['/signs/%C4%B1%C4%B1ii.json', '/signs/harf_%C4%B1.json', '/signs/harf_i.json'])
  assert.deepEqual(entries, [dotless, dotless, dotted, dotted].map(sign => ({ kind: 'sign', sign })))
})

test('tekrarlanan kelime bir kez okunur, her oynatma bağımsız kareler alır', async t => {
  const paths = mockFiles(t, { test_temas: sample })
  const { frames, steps } = prepareSequence(await resolveText('TEST_TEMAS test_temas', shapes))
  assert.deepEqual(steps.map(step => step.end), [1200, 2400])
  frames[0].duration = 1
  assert.equal(frames[2].duration, 500)
  frames[2].right.shape = 'test_eksik'
  assert.deepEqual(await resolveText('test_temas', shapes), [{ kind: 'sign', sign: sample }])
  assert.deepEqual(paths, ['/signs/test_temas.json'])
  const [other] = await resolveText('test_temas', {})
  assert.equal(other.kind, 'invalid')
})

test('önbellek 128 kaydı aşınca en uzun süredir kullanılmayan işareti çıkarır', async t => {
  const names = Array.from({ length: 129 }, (_, i) => `test_${i}`)
  const paths = mockFiles(t, Object.fromEntries(names.map(name => [name, sign(name)])))
  await resolveText(names.slice(0, 128).join(' '), shapes)
  await resolveText('test_0 test_128 test_0 test_1', shapes)
  assert.deepEqual(paths.slice(128), ['/signs/test_128.json', '/signs/test_1.json'])
})

test('eksik, geçersiz ve okunamayan kayıtlar düzeltildiğinde yeniden okunur', async t => {
  const files = { test_bozuk: sample, test_ag: new Response(null, { status: 503 }) }
  mockFiles(t, files)
  const names = ['test_bozuk', 'test_ag', 'test_yok']
  await resolveText(names.join(' '), shapes)
  for (const name of names) files[name] = sign(name)
  const entries = await resolveText(names.join(' '), shapes)
  assert.deepEqual(entries.map(entry => entry.sign.name), names)
})

test('okuma sırasında iptal edilen kayıt saklanmaz, önbellek de iptale uyar', async t => {
  const controller = new AbortController()
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json(sample))
  request.mock.mockImplementationOnce(async () => ({
    ok: true, headers: new Headers(),
    async json() {
      controller.abort()
      return sample
    }
  }))
  await assert.rejects(resolveText('test_temas', shapes, controller.signal), { name: 'AbortError' })
  await resolveText('test_temas', shapes)
  await assert.rejects(resolveText('test_temas', shapes, controller.signal), { name: 'AbortError' })
  assert.equal(request.mock.callCount(), 2)
})

test('ayrışık Unicode kelime ve harf aramasında NFC ile eşleşir', async t => {
  const word = sign('test_s\u0327i')
  const letter = sign('harf_ş')
  const paths = mockFiles(t, { 'test_şi': word, harf_ş: letter })
  const entries = await resolveText('TEST_S\u0327I\u0307 S\u0327', shapes)
  assert.deepEqual(entries, [{ kind: 'sign', sign: word }, { kind: 'sign', sign: letter }])
  assert.deepEqual(paths, ['/signs/test_%C5%9Fi.json', '/signs/%C5%9F.json', '/signs/harf_%C5%9F.json'])
})

test('eksik harf yerinde bildirilir, sonraki harf ve kelime bulunur', async t => {
  const letter = sign('harf_a')
  const html = new Response('<html></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
  mockFiles(t, { aba: html, harf_a: letter, test_temas: sample })
  const entries = await resolveText('aba test_temas', shapes)
  assert.deepEqual(entries, [
    { kind: 'sign', sign: letter }, { kind: 'missing', letter: 'b' },
    { kind: 'sign', sign: letter }, { kind: 'sign', sign: sample }
  ])
})

test('bozuk kelime hecelenmez, işaret doğrulama hatasının yolu korunur', async t => {
  const badFrame = sign('test_kare')
  badFrame.keyframes[0].duration = 0
  const badPose = sign('test_poz')
  const { right, left } = badPose.keyframes[1]
  right.shape = 'test_eksik'
  left.fingers = left.palm
  const paths = mockFiles(t, {
    test_json: new Response('{'), test_ad: sample, test_kare: badFrame, test_poz: badPose
  })
  const names = ['test_json', 'test_ad', 'test_kare', 'test_poz']
  const entries = await resolveText(names.join(' '), shapes)
  assert.deepEqual(paths, names.map(name => `/signs/${name}.json`))
  assert.deepEqual(entries.map(entry => [entry.kind, entry.name]), names.map(name => ['invalid', name]))
  assert.match(entries[0].message, /JSON/)
  assert.match(entries[1].message, /\/name/)
  assert.match(entries[2].message, /keyframes\/0\/duration/)
  assert.match(entries[3].message, /keyframes\/1\/right\/shape/)
  assert.match(entries[3].message, /keyframes\/1\/left\/fingers/)
})

test('bozuk harf eksik sayılmaz ve kalan harflerin aranmasını durdurmaz', async t => {
  const letter = sign('harf_c')
  mockFiles(t, { harf_b: { ...sign('harf_b'), keyframes: [] }, harf_c: letter })
  const entries = await resolveText('abc', shapes)
  assert.deepEqual(entries[0], { kind: 'missing', letter: 'a' })
  assert.equal(entries[1].kind, 'invalid')
  assert.equal(entries[1].name, 'harf_b')
  assert.deepEqual(entries[2], { kind: 'sign', sign: letter })
})

test('sunucu ve ağ hataları eksik kelime gibi hecelemeye yol açmaz', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('offline') })
  request.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }))
  const entries = await resolveText('test_http test_ag', shapes)
  assert.equal(request.mock.callCount(), 2)
  assert.deepEqual(entries.map(entry => entry.kind), ['unavailable', 'unavailable'])
  assert.match(entries[0].message, /503/)
})

test('metin dosya dizinini değiştiremez, URL işaretleri dosya adına kodlanır', async t => {
  const paths = mockFiles(t, {})
  await resolveText('../a a\\b ?#%', shapes)
  assert.ok(paths.every(path => /^\/signs\/[^/\\?#]+\.json$/.test(decodeURI(path))))
  assert.ok(paths.includes('/signs/%3F%23%25.json'))
})

test('kuyruk eksik, bozuk ve okunamayan kayıtları ayırır, geçerli tekrarları korur', async t => {
  mockFiles(t, {
    test_temas: sample, test_bozuk: new Response('{'), test_ag: new Response(null, { status: 503 })
  })
  const entries = await resolveText('test_temas I test_bozuk test_ag test_temas', shapes)
  const { frames, steps, warnings } = prepareSequence(entries)
  assert.deepEqual(frames, [...sample.keyframes, ...sample.keyframes])
  assert.deepEqual(steps, [{ name: 'test_temas', end: 1200 }, { name: 'test_temas', end: 2400 }])
  assert.match(warnings, /“ı” harfi bulunamadı/)
  assert.match(warnings, /Geçersiz kayıt \(test_bozuk\)/)
  assert.match(warnings, /Kayıt okunamadı \(test_ag\)/)
  assert.deepEqual(prepareSequence([]), { frames: [], steps: [], warnings: '' })
})

test('iptal edilen metin isteği hecelemeye veya sonraki kelimeye geçmez', async t => {
  const controller = new AbortController()
  const request = t.mock.method(globalThis, 'fetch', async (path, { signal }) => {
    if (path === '/signs/test_temas.json') return Response.json(sample)
    return new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
  })
  const pending = resolveText('abc test_temas', shapes, controller.signal)
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  assert.equal(request.mock.callCount(), 1)
  const next = prepareSequence(await resolveText('test_temas', shapes))
  assert.deepEqual(next.steps, [{ name: 'test_temas', end: 1200 }])
  assert.equal(next.warnings, '')
})

test('hecelemede tek elli harf sol eli kalçaya düşürmez ve çift harf ayrım darbesi ekler', async t => {
  const twoHand = sign('harf_a')
  const oneHand = sign('harf_l')
  for (const frame of oneHand.keyframes) {
    frame.left = {
      shape: 'rahat_sol',
      position: { anchor: 'hips', offset: [-0.65, -0.15, 0.26], point: 'wrist' },
      palm: [1, 0, -0.15],
      fingers: [0, -1, 0.2]
    }
  }
  mockFiles(t, { harf_a: twoHand, harf_l: oneHand })
  const { frames, steps } = prepareSequence(await resolveText('alaa', shapes))
  // Toplam süre ve adım uçları korunur (4 × 1200 ms).
  assert.deepEqual(steps, [
    { name: 'harf_a', end: 1200 },
    { name: 'harf_l', end: 2400 },
    { name: 'harf_a', end: 3600 },
    { name: 'harf_a', end: 4800 }
  ])
  // Aradaki tek elli harf_l sol eli kalçaya değil göğüs önünde hazır beklemeye alır.
  assert.equal(frames[2].left.position.anchor, 'chest')
  assert.equal(frames[3].left.position.anchor, 'chest')
  // İkinci ardışık harf_a başına kısa ayrım darbesi eklenir.
  assert.equal(frames.length, 9)
  assert.ok(frames[6].right.position.offset[0] > frames[7].right.position.offset[0])
  assert.equal(frames[6].duration + frames[7].duration, twoHand.keyframes[0].duration)
})
