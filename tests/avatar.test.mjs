import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const options = {
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }
}
const vite = await createServer({ ...options, define: { 'import.meta.env.PROD': false } })
after(() => vite.close())
const { loadAvatar } = await vite.ssrLoadModule('/src/avatar/avatar.ts')

const html = new Response('<html></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
const gltf = Response.json({ asset: { version: '2.0' }, scenes: [{}] })

test('seçim yalnızca tanımlı yerel VRM dosyalarını ister', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }))
  for (const name of ['emre', 'zeynep', 'classic']) {
    await assert.rejects(loadAvatar(name), /bulunamadı/)
  }
  for (const name of ['../other', 'toString', 'https://example.com/other.vrm']) {
    await assert.rejects(loadAvatar(name), /Bilinmeyen avatar/)
  }
  assert.deepEqual(request.mock.calls.map(call => call.arguments[0]), [
    '/avatar-tasarim/emre.vrm', '/avatar-tasarim/zeynep.vrm', '/avatar.vrm'
  ])
  for (const call of request.mock.calls) assert.equal(call.arguments[1].cache, 'no-cache')
})

test('üretimde yalnızca sürümlü modeller normal HTTP önbelleğini kullanır', async t => {
  const production = await createServer({ ...options, define: { 'import.meta.env.PROD': true } })
  t.after(() => production.close())
  const { loadAvatar } = await production.ssrLoadModule('/src/avatar/avatar.ts')
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }))
  for (const name of ['emre', 'zeynep', 'classic']) {
    await assert.rejects(loadAvatar(name), /bulunamadı/)
  }
  assert.deepEqual(request.mock.calls.map(call => call.arguments[1].cache), [
    'default', 'default', 'no-cache'
  ])
  await assert.rejects(loadAvatar('emre', true), /bulunamadı/)
  assert.equal(request.mock.calls.at(-1).arguments[1].cache, 'reload')
})

for (const [name, response, error] of [
  ['eksik dosya', new Response(null, { status: 404 }), /bulunamadı/],
  ['eksik dosya yerine HTML', html, /bulunamadı/],
  ['sunucu hatası', new Response(null, { status: 500 }), /HTTP 500/],
  ['bozuk içerik', new Response('bozuk'), /geçersiz/],
  ['VRM içermeyen glTF', gltf, /VRM modeli içermiyor/]
]) {
  test(`avatar yükleme — ${name}`, async t => {
    const request = t.mock.method(globalThis, 'fetch', async () => response)
    await assert.rejects(loadAvatar(), error)
    assert.equal(request.mock.calls[0].arguments[0], '/avatar.vrm')
  })
}
