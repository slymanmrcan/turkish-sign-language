import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { VRMExpression, VRMExpressionManager } from '@pixiv/three-vrm'
import { Quaternion, Vector3 } from 'three'
import { createServer } from 'vite'
import { rig } from './rig.mjs'

const vite = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})
after(() => vite.close())
const { createPlayer } = await vite.ssrLoadModule('/src/player/player.ts')
const { prepareSequence } = await vite.ssrLoadModule('/src/player/dictionary.ts')
const { applyPose } = await vite.ssrLoadModule('/src/avatar/avatar.ts')
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const { shapes } = read('public/handshapes.json')
const movement = read('public/signs/test_hareket.json').keyframes
const hands = read('public/signs/test_iki_el.json').keyframes
const contact = read('public/signs/test_temas.json').keyframes

function setup(frames) {
  const model = rig()
  model.expressionManager = new VRMExpressionManager()
  for (const name of ['happy', 'blink']) model.expressionManager.registerExpression(new VRMExpression(name))
  return { ...model, player: createPlayer(model, frames, shapes) }
}

const pos = bone => bone.getWorldPosition(new Vector3())
const rotation = bone => bone.getWorldQuaternion(new Quaternion())
const palm = (node, side) => pos(node(side + 'Hand')).lerp(pos(node(side + 'MiddleProximal')), 0.5)
const tip = (node, side) => node(side + 'IndexDistal').localToWorld(new Vector3(side === 'right' ? -0.024 : 0.024, 0, 0))

function close(error) {
  assert.ok(Math.abs(error) < 1e-9, `Fark: ${error}`)
}

test('metin tek zaman çizelgesinde oynar, eksik harften sonra temasla biter ve tekrar başlar', () => {
  const sequence = prepareSequence([
    { kind: 'sign', sign: read('public/signs/test_hareket.json') },
    { kind: 'missing', letter: 'ı' },
    { kind: 'sign', sign: read('public/signs/test_temas.json') }
  ])
  const { player, node, expressionManager } = setup(sequence.frames)
  assert.deepEqual(sequence.steps, [{ name: 'test_hareket', end: 1200 }, { name: 'test_temas', end: 2400 }])
  assert.equal(player.duration, 2400)
  player.play()
  player.update(1200)
  close(expressionManager.getValue('happy') - 0.3)
  player.pause()
  player.update(100)
  assert.equal(player.time, 1200)
  player.resume()
  player.update(500)
  close(expressionManager.getValue('happy'))
  close(tip(node, 'right').distanceTo(tip(node, 'left')) - 0.2)
  player.update(700)
  close(tip(node, 'right').distanceTo(tip(node, 'left')))
  assert.equal(player.state, 'finished')
  player.play()
  assert.equal(player.time, 0)
  player.update(1200)
  close(expressionManager.getValue('happy') - 0.3)
})

test('başlatma mevcut duruşu ve yüzü korur, duraklatılan süre harekete eklenmez', () => {
  const { player, humanoid, node, expressionManager } = setup(movement)
  node('rightUpperArm').rotation.z = 0.3
  node('rightIndexDistal').rotation.z = 0.4
  expressionManager.setValue('blink', 0.8)
  const start = pos(node('rightHand'))
  player.resume()
  player.update(100)
  assert.equal(player.state, 'ready')
  player.play()
  assert.equal(player.time, 0)
  close(pos(node('rightHand')).distanceTo(start))
  close(expressionManager.getValue('blink') - 0.8)
  player.update(200)
  assert.ok(pos(node('rightHand')).distanceTo(start) > 0.01)
  close(node('rightIndexDistal').rotation.z - 0.2)
  close(expressionManager.getValue('blink') - 0.4)
  player.pause()
  const paused = humanoid.getNormalizedPose()
  player.update(5000)
  assert.equal(player.state, 'paused')
  assert.equal(player.time, 200)
  assert.deepEqual(humanoid.getNormalizedPose(), paused)
  close(expressionManager.getValue('blink') - 0.4)
  player.resume()
  player.update(200)
  assert.equal(player.state, 'playing')
  close(palm(node, 'right').distanceTo(new Vector3(-0.18, 1.2, 0.26)))
  close(expressionManager.getValue('blink'))
})

test('test_hareket ikinci geçişinde sol kol ve el sabitken sağ avuç, yönelim ve yüz birlikte değişir', () => {
  const { player, node, expressionManager } = setup(movement)
  player.play()
  player.update(400)
  const fixed = ['leftLowerArm', 'leftHand', 'leftIndexDistal'].map(node)
  const positions = fixed.map(pos)
  const rotations = fixed.map(rotation)
  const first = palm(node, 'right')
  const q = rotation(node('rightHand'))
  const end = setup(movement)
  applyPose(end, movement[1], shapes)
  for (let i = 1; i <= 40; i++) {
    player.update(20)
    for (const [j, bone] of fixed.entries()) {
      close(pos(bone).distanceTo(positions[j]))
      close(1 - Math.abs(rotation(bone).dot(rotations[j])))
    }
    if (i === 20) {
      close(palm(node, 'right').distanceTo(first.lerp(palm(end.node, 'right'), 0.5)))
      close(1 - Math.abs(rotation(node('rightHand')).dot(q.slerp(rotation(end.node('rightHand')), 0.5))))
      close(expressionManager.getValue('happy') - 0.15)
    }
  }
  close(expressionManager.getValue('happy') - 0.3)
  assert.equal(player.state, 'finished')
  assert.equal(player.warnings.size, 0)
})

test('test_iki_el omuz ve göğüs arasında iki avucu ve parmakları ters yönde taşır', () => {
  const { player, node } = setup(hands)
  player.play()
  player.update(450)
  const right = palm(node, 'right')
  const left = palm(node, 'left')
  player.update(450)
  close(palm(node, 'right').distanceTo(new Vector3(-0.19, 1.2, 0.28)))
  close(palm(node, 'left').distanceTo(new Vector3(0.19, 1.2, 0.28)))
  close(node('rightRingIntermediate').rotation.z + 20 * Math.PI / 180)
  close(node('leftRingIntermediate').rotation.z - 20 * Math.PI / 180)
  player.update(450)
  assert.ok(palm(node, 'right').y > right.y)
  assert.ok(palm(node, 'left').y < left.y)
  close(node('rightRingIntermediate').rotation.z + 40 * Math.PI / 180)
  close(node('leftRingIntermediate').rotation.z)
  assert.equal(player.warnings.size, 0)
})

test('test_temas aynı konumlara farklı kare hızlarında ulaşır, son karede durur ve tekrar oynar', () => {
  for (const fps of [20, 60, 120]) {
    const { player, node } = setup(contact)
    player.play()
    for (let i = 1; i <= fps * 1.2; i++) {
      player.update(1000 / fps)
      if (i === fps / 2) close(tip(node, 'right').distanceTo(tip(node, 'left')) - 0.2)
      if (i === fps * 0.85) close(tip(node, 'right').distanceTo(tip(node, 'left')) - 0.1)
    }
    assert.equal(player.state, 'finished')
    assert.equal(player.time, 1200)
    player.resume()
    player.update(300)
    assert.equal(player.time, 1200)
    for (const side of ['right', 'left']) close(tip(node, side).distanceTo(new Vector3(0, 1.2, 0.24)))
    player.play()
    assert.equal(player.time, 0)
    close(tip(node, 'right').distanceTo(tip(node, 'left')))
    player.update(500)
    close(tip(node, 'right').distanceTo(tip(node, 'left')) - 0.2)
  }
})

test('avuç yönü ve son eklem değişirken ortak temas noktası kaymaz', () => {
  const frame = structuredClone(contact[1])
  frame.right.palm = [0, 0, 1]
  frame.right.shape = 'test_bent'
  const shape = structuredClone(shapes.test_open)
  shape.index[2][2] = 60
  const model = rig()
  const player = createPlayer(model, [contact[1], frame], { ...shapes, test_bent: shape })
  player.play()
  player.update(700)
  for (let i = 0; i < 35; i++) {
    player.update(20)
    close(tip(model.node, 'right').distanceTo(tip(model.node, 'left')))
  }
})

test('farklı el noktaları arasında bilek kesintisiz ilerler ve bekleme karesinde sabit kalır', () => {
  const hold = { ...structuredClone(contact[1]), duration: 300 }
  const { player, node, expressionManager } = setup([movement[1], contact[1], hold])
  player.play()
  player.update(800)
  const start = pos(node('rightHand'))
  player.update(350)
  const middle = pos(node('rightHand'))
  close(expressionManager.getValue('happy') - 0.15)
  player.update(350)
  const end = pos(node('rightHand'))
  close(middle.distanceTo(start.lerp(end, 0.5)))
  close(expressionManager.getValue('happy'))
  player.update(150)
  close(pos(node('rightHand')).distanceTo(end))
  close(tip(node, 'right').distanceTo(tip(node, 'left')))
  assert.equal(player.state, 'playing')
  player.update(150)
  assert.equal(player.state, 'finished')
})

test('geçersiz hedefte önceki poz ve yüz korunur, eksik özellikler uyarı verir', () => {
  const frames = structuredClone(movement)
  frames[1].left.shape = 'test_eksik'
  const { player, humanoid, expressionManager } = setup(frames)
  expressionManager.setValue('blink', 0.2)
  const start = humanoid.getNormalizedPose()
  assert.throws(() => player.play(), /Tanımsız/)
  assert.equal(player.state, 'ready')
  assert.deepEqual(humanoid.getNormalizedPose(), start)
  close(expressionManager.getValue('blink') - 0.2)
  const other = createPlayer(rig(0.4, ['leftIndexDistal']), movement, shapes)
  other.play()
  other.update(3000)
  assert.equal(other.state, 'finished')
  assert.match([...other.warnings].join(' '), /leftIndexDistal.*happy/)
})

test('seek aynı zaman konumunda update ile aynı pozu verir ve 0,5× hızda 1200 ms hareket 2400 ms sürer', () => {
  const first = setup(contact)
  const second = setup(contact)
  first.player.seek(850)
  assert.equal(first.player.time, 850)
  assert.equal(first.player.state, 'paused')
  close(tip(first.node, 'right').distanceTo(tip(first.node, 'left')) - 0.1)

  second.player.play()
  for (let i = 0; i < 24; i++) {
    second.player.update(100 * 0.5)
  }
  assert.equal(second.player.time, 1200)
  assert.equal(second.player.state, 'finished')
  close(tip(second.node, 'right').distanceTo(tip(second.node, 'left')))

  first.player.seek(-50)
  assert.equal(first.player.time, 0)
  assert.equal(first.player.state, 'paused')
  first.player.seek(9999)
  assert.equal(first.player.time, 1200)
  assert.equal(first.player.state, 'finished')
  close(tip(first.node, 'right').distanceTo(tip(first.node, 'left')))
})

test('döngü son pozdan başlar ve turu aşan süreyi sonraki tura aktarır', () => {
  const { player, node } = setup(contact)
  player.play()
  player.update(1200, true)
  assert.equal(player.state, 'playing')
  assert.equal(player.time, 0)
  close(tip(node, 'right').distanceTo(tip(node, 'left')))

  const replay = setup(contact)
  replay.player.play()
  replay.player.update(1200)
  replay.player.play()
  replay.player.update(250)
  player.update(1190, true)
  player.update(260, true)
  assert.equal(player.time, 250)
  for (const side of ['right', 'left']) {
    close(tip(node, side).distanceTo(tip(replay.node, side)))
  }
  player.update(2 * 1200 + 250, true)
  assert.equal(player.time, 500)
  close(tip(node, 'right').distanceTo(tip(node, 'left')) - 0.2)
  player.update(700, false)
  assert.equal(player.state, 'finished')
  assert.equal(player.time, 1200)
})

test('bekleme karesinin ara adımları ve durmuş oynatıcı yeniden çizim istemez', () => {
  const hold = { ...structuredClone(contact[1]), duration: 300 }
  const { player, humanoid, node } = setup([contact[1], hold])
  assert.equal(player.update(50), false)
  player.play()
  assert.equal(player.update(350), true)
  player.pause()
  assert.equal(player.update(50), false)
  player.resume()
  assert.equal(player.update(350), true)
  close(tip(node, 'right').distanceTo(tip(node, 'left')))

  assert.equal(player.update(100), true)
  close(tip(node, 'right').distanceTo(tip(node, 'left')))
  const settled = humanoid.getNormalizedPose()
  assert.equal(player.update(100), false)
  assert.equal(player.time, 900)
  assert.deepEqual(humanoid.getNormalizedPose(), settled)
  assert.equal(player.update(100), true)
  assert.equal(player.state, 'finished')
  close(tip(node, 'right').distanceTo(tip(node, 'left')))
  assert.equal(player.update(50), false)
})

test('başlangıç pozundan ilk kareye geçişte bilek yerel eklem yoluyla katlanmadan ilerler', () => {
  const firstFrame = {
    duration: 400,
    right: {
      shape: 'test_open',
      position: { anchor: 'chest', offset: [0.1, 0.1, 0.6], point: 'wrist' },
      palm: [0, 0, -1],
      fingers: [-1, 0, 0]
    },
    left: {
      shape: 'test_open',
      position: { anchor: 'hips', offset: [-0.65, -0.15, 0.26], point: 'wrist' },
      palm: [1, 0, -0.15],
      fingers: [0, -1, 0.2]
    },
    face: {}
  }
  const { player, node } = setup([firstFrame])
  player.play()
  let maxBendDeg = 0
  for (let t = 0; t <= 400; t += 20) {
    player.seek(t)
    const elbow = pos(node('rightLowerArm'))
    const wrist = pos(node('rightHand'))
    const middle = pos(node('rightMiddleProximal'))
    const deg = wrist.clone().sub(elbow).normalize().angleTo(middle.clone().sub(wrist).normalize()) * 180 / Math.PI
    maxBendDeg = Math.max(maxBendDeg, deg)
  }
  assert.ok(maxBendDeg < 95, `Ara karede bilek katlandı: ${maxBendDeg.toFixed(1)}°`)
})
