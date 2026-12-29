import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})
after(() => vite.close())
const { createTimeline } = await vite.ssrLoadModule('/src/player/timeline.ts')
const contact = JSON.parse(readFileSync('public/signs/test_temas.json', 'utf8')).keyframes
const [first, last] = contact

test('test_temas başlangıç duruşundan ilk hedefe 500 ms içinde yumuşak geçer', () => {
  const { sample } = createTimeline(contact)
  assert.deepEqual(sample(-10), sample(0))
  for (const [time, weight] of [[0, 0], [125, 0.15625], [250, 0.5], [375, 0.84375], [500, 1]]) {
    assert.deepEqual(sample(time), { from: null, to: first, weight, finished: false })
  }
})

test('test_temas ikinci hedefe 1200 ms anında ulaşır ve son pozda kalır', () => {
  const { duration, sample } = createTimeline(contact)
  assert.equal(duration, 1200)
  assert.deepEqual(sample(850), { from: first, to: last, weight: 0.5, finished: false })
  assert.ok(sample(1199).weight < 1)
  assert.equal(sample(1199).finished, false)
  const end = { from: first, to: last, weight: 1, finished: true }
  assert.deepEqual(sample(1200), end)
  assert.deepEqual(sample(5000), end)
})

test('tekrarlanan poz bekleme süresini korur ve sonraki hedefi geciktirir', () => {
  const hold = { ...structuredClone(first), duration: 200 }
  const { duration, sample } = createTimeline([first, hold, last])
  assert.equal(duration, 1400)
  for (const time of [501, 600, 700]) {
    const { from, to, finished } = sample(time)
    assert.equal(finished, false)
    for (const key of ['right', 'left', 'face']) {
      assert.deepEqual(from[key], first[key])
      assert.deepEqual(to[key], first[key])
    }
  }
  assert.deepEqual(sample(1050), { from: hold, to: last, weight: 0.5, finished: false })
  assert.equal(sample(1400).finished, true)
})

test('tek kare ve kesirli milisaniyelerde ilk geçiş de süreden sayılır', () => {
  const frame = { ...first, duration: 12.5 }
  const { duration, sample } = createTimeline([frame])
  assert.equal(duration, 12.5)
  assert.deepEqual(sample(6.25), { from: null, to: frame, weight: 0.5, finished: false })
  assert.deepEqual(sample(12.5), { from: null, to: frame, weight: 1, finished: true })
})

test('geri sarma ve ileri atlama doğrudan aynı zamanı seçmekle aynı sonucu verir', () => {
  const { sample } = createTimeline(contact)
  const times = [0, 212.5, 500, 500.5, 975, 1200]
  const forward = times.map(sample)
  for (const i of [2, 0, 5, 4, 3, 1, 0]) assert.deepEqual(sample(times[i]), forward[i])
})

test('20, 60 ve 120 kare/s ile aynı zamanlarda aynı geçiş örneklenir', () => {
  function play(fps, speed) {
    const { sample } = createTimeline(contact)
    const checkpoints = []
    // Her kareyi örnekle, ortak 50 ms aralıklarındaki sonuçları karşılaştır.
    const step = fps / (20 * speed)
    for (let frame = 0; frame <= 25 * step; frame++) {
      const pose = sample(frame * 1000 / fps * speed)
      if (frame % step === 0) checkpoints.push(pose)
    }
    return checkpoints
  }
  const reference = play(20, 1)
  assert.deepEqual(play(60, 1), reference)
  assert.deepEqual(play(120, 1), reference)
  assert.deepEqual(play(60, 0.5), reference)
})

test('boş kayıt, geçersiz süre, toplamda taşma ve sonlu olmayan zaman reddedilir', () => {
  assert.throws(() => createTimeline([]), /en az bir kare/)
  for (const duration of [0, -1, NaN, Infinity]) {
    assert.throws(() => createTimeline([first, { ...last, duration }]), /keyframes\/1\/duration/)
  }
  const long = { ...first, duration: Number.MAX_VALUE }
  assert.throws(() => createTimeline([long, long]), /keyframes\/1\/duration/)
  const { sample } = createTimeline(contact)
  for (const time of [NaN, Infinity, -Infinity]) assert.throws(() => sample(time), /sonlu/)
})
