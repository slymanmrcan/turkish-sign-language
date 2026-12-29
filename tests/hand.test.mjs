import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { Euler, PerspectiveCamera, Quaternion, Scene, Vector3 } from 'three'
import { createServer } from 'vite'
import { rig } from './rig.mjs'

const vite = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})
after(() => vite.close())
const { getAnchors, resolvePosition } = await vite.ssrLoadModule('/src/avatar/anchors.ts')
const { applyHand, pointOffset } = await vite.ssrLoadModule('/src/avatar/hand.ts')

const read = file => JSON.parse(readFileSync(file, 'utf8'))
const { shapes } = read('public/handshapes.json')
const movement = read('public/signs/test_hareket.json').keyframes
const hands = read('public/signs/test_iki_el.json').keyframes
const contact = read('public/signs/test_temas.json').keyframes
const { anchor, point } = read('schemas/sign.schema.json').$defs.position.properties

test('sözlükteki hareketler sentetik veya karşı ele ait şekil kullanmaz', () => {
  for (const file of readdirSync('public/signs')) {
    if (file.startsWith('test_') || !file.endsWith('.json')) continue
    const { keyframes } = read(`public/signs/${file}`)
    for (const [i, frame] of keyframes.entries()) {
      assert.doesNotMatch(frame.right.shape, /^test_|_sol$/, `${file}/keyframes/${i}/right/shape`)
      assert.doesNotMatch(frame.left.shape, /^test_|_sag$/, `${file}/keyframes/${i}/left/shape`)
    }
  }
})

function close(actual, expected) {
  assert.ok(actual.distanceTo(expected) < 1e-9, `${actual.toArray()} ≠ ${expected.toArray()}`)
}

function checkDirections(node, side, palm, fingers) {
  const wrist = node(side + 'Hand')
  const rotation = wrist.getWorldQuaternion(new Quaternion())
  close(new Vector3(0, -1, 0).applyQuaternion(rotation), palm)
  const middle = node(side + 'MiddleProximal').getWorldPosition(new Vector3())
  close(middle.sub(wrist.getWorldPosition(new Vector3())).normalize(), fingers)
}

for (const width of [0.32, 0.54]) {
  test(`omuz genişliği ${width} — avatarın sağı, solu, yukarısı ve önü`, () => {
    const { humanoid, node } = rig(width)
    const body = getAnchors(humanoid)
    assert.ok(Math.abs(body.shoulderWidth - width) < 1e-9)
    close(body.points.rightShoulder, new Vector3(-0.5, 3.25, 0).multiplyScalar(width))
    close(body.points.leftShoulder, new Vector3(0.5, 3.25, 0).multiplyScalar(width))
    const right = applyHand(humanoid, 'right', movement[0].right, shapes)
    const left = applyHand(humanoid, 'left', movement[0].left, shapes)
    close(right.target, new Vector3(-0.45, 3, 0.65).multiplyScalar(width))
    close(left.target, new Vector3(0.5, 2.55, 0.6).multiplyScalar(width))
    assert.equal(right.point, 'palmCenter')
    assert.equal(left.point, 'wrist')
    checkDirections(node, 'right', new Vector3(0, 0, 1), new Vector3(0, 1, 0))
    checkDirections(node, 'left', new Vector3(-1, 0, 0), new Vector3(0, 0, 1))
  })
}

test('v1 referansları ve el noktaları korunur, başla birlikte yüz hedefleri döner', () => {
  const { humanoid, node } = rig()
  const body = getAnchors(humanoid)
  assert.deepEqual(Object.keys(body.points).sort(), [...anchor.enum].sort())
  for (const name of anchor.enum) {
    for (const key of point.enum) {
      const result = resolvePosition(body, { anchor: name, offset: [0, 0, 0], point: key })
      assert.equal(result.point, key)
      close(result.target, body.points[name])
    }
  }
  const { leftCheek, rightCheek, forehead, nose, mouth, chin, head } = body.points
  assert.ok(leftCheek.x > 0 && rightCheek.x < 0)
  assert.ok(forehead.y > nose.y && nose.y > mouth.y && mouth.y > chin.y)
  node('head').rotation.y = Math.PI / 2
  const turned = getAnchors(humanoid)
  close(turned.points.mouth, mouth.clone().sub(head).applyQuaternion(node('head').quaternion).add(head))
  close(turned.points.chest, body.points.chest)
})

test('iki el şekil değiştirir, dönüşler birikmez ve açık el başlangıç pozuna döner', () => {
  const { humanoid, node } = rig()
  for (const frame of [hands[0], hands[1], hands[1], hands[0]]) {
    for (const side of ['right', 'left']) {
      const result = applyHand(humanoid, side, frame[side], shapes)
      assert.deepEqual(result.missingBones, [])
      const flex = frame[side].shape === 'test_open' ? 0 : side === 'right' ? -1 : 1
      for (const [bone, angle] of [['MiddleProximal', 20], ['RingIntermediate', 40], ['LittleDistal', 25]]) {
        assert.ok(Math.abs(node(side + bone).rotation.z - flex * angle * Math.PI / 180) < 1e-9)
      }
    }
  }
  const shape = structuredClone(shapes.test_open)
  shape.thumb[0] = [30, -45, 90]
  shape.index[2] = [0, 90, 0]
  applyHand(humanoid, 'right', { ...hands[0].right, shape: 'test_xyz' }, { test_xyz: shape })
  const expected = new Quaternion().setFromEuler(new Euler(Math.PI / 6, -Math.PI / 4, Math.PI / 2, 'XYZ'))
  assert.ok(1 - Math.abs(node('rightThumbMetacarpal').quaternion.dot(expected)) < 1e-9)
  humanoid.update()
  assert.ok(1 - Math.abs(humanoid.getRawBoneNode('rightThumbMetacarpal').quaternion.dot(expected)) < 1e-9)
  close(new Vector3(1, 0, 0).applyQuaternion(node('rightIndexDistal').quaternion), new Vector3(0, 0, -1))
  assert.equal(node('leftThumbMetacarpal').quaternion.w, 1)
})

const openFingers = {
  l: ['thumb', 'index'],
  v: ['index', 'middle'],
  iki_bitisik: ['index', 'middle'],
  basparmak: ['thumb'],
  bas_serce: ['thumb', 'little']
}

test('ortak el şekillerinde sağ ve sol parmak uçları bileğe göre simetriktir', () => {
  const { humanoid } = rig()
  for (const name of [
    'duz', 'basparmak_acik', 'isaret', 'acik', 'rahat',
    'yumruk', 'kivrik', 't_el', 'c_el', 'o_el', 'uclar_bitisik', 'serce',
    'uc_el', 'dort_el', 'isaret_kivrik', 'f_el',
    'uc_parmak', 'isaret_serce', 'p_el',
    ...Object.keys(openFingers)
  ]) {
    applyHand(humanoid, 'right', { ...contact[0].right, shape: name + '_sag' }, shapes)
    applyHand(humanoid, 'left', { ...contact[0].left, shape: name + '_sol' }, shapes)
    for (const tip of ['thumbTip', 'indexTip', 'middleTip', 'ringTip', 'littleTip']) {
      const right = pointOffset(humanoid, 'right', tip)
      close(pointOffset(humanoid, 'left', tip), new Vector3(-right.x, right.y, right.z))
    }
  }
})

test('başparmak yana açılır, diğer açık parmaklar ileri uzanır, kapalılar avuca döner', () => {
  const { humanoid, node } = rig()
  const wrist = node('rightHand').getWorldPosition(new Vector3())
  const base = bone => node('right' + bone).getWorldPosition(new Vector3()).sub(wrist)
  const tip = finger => pointOffset(humanoid, 'right', finger + 'Tip')
  for (const [name, open] of Object.entries(openFingers)) {
    applyHand(humanoid, 'right', { ...contact[0].right, shape: name + '_sag' }, shapes)
    const forward = base('MiddleProximal').normalize()
    const outward = base('IndexProximal').sub(base('LittleProximal')).normalize()
    const thumb = tip('thumb').sub(base('ThumbMetacarpal')).dot(outward)
    assert.ok(open.includes('thumb') ? thumb > 0 : thumb < 0, name)
    for (const finger of ['Index', 'Middle', 'Ring', 'Little']) {
      const reach = tip(finger.toLowerCase()).sub(base(finger + 'Proximal')).dot(forward)
      assert.ok(open.includes(finger.toLowerCase()) ? reach > 0 : reach < 0, name + ' ' + finger)
    }
    if (name === 'v' || name === 'iki_bitisik') {
      const gap = base('IndexProximal').distanceTo(base('MiddleProximal'))
      const spread = tip('index').distanceTo(tip('middle'))
      assert.ok(name === 'v' ? spread > gap : spread < gap, name)
    }
  }
})

test('hedef ve yön kameradan bağımsızdır, kök dönüşünü izler ve önkol dönüşünü dengeler', () => {
  const { root, humanoid, node } = rig()
  const scene = new Scene()
  const camera = new PerspectiveCamera()
  scene.add(root, camera)
  camera.position.set(0, 1, 3)
  scene.updateMatrixWorld()
  const first = applyHand(humanoid, 'right', contact[0].right, shapes)
  const projected = first.target.clone().project(camera)
  camera.position.set(4, 2, -2)
  camera.lookAt(0, 1, 0)
  scene.updateMatrixWorld()
  const second = applyHand(humanoid, 'right', contact[0].right, shapes)
  assert.ok(second.target.clone().project(camera).distanceTo(projected) > 0.01)
  close(second.target, first.target)
  assert.ok(1 - Math.abs(first.rotation.dot(second.rotation)) < 1e-9)
  root.position.set(1, -2, 0.5)
  root.rotation.set(0.2, 1.3, -0.4)
  root.scale.setScalar(1.5)
  node('rightLowerArm').rotation.z = 0.7
  const wrist = node('rightHand').getWorldPosition(new Vector3())
  const moved = applyHand(humanoid, 'right', contact[0].right, shapes)
  assert.equal(moved.point, 'indexTip')
  close(moved.target, root.localToWorld(first.target.clone()))
  close(node('rightHand').getWorldPosition(new Vector3()), wrist)
  checkDirections(node, 'right', new Vector3(0, -1, 0).applyQuaternion(root.quaternion),
    new Vector3(1, 0, 0).applyQuaternion(root.quaternion))
})

test('dik olmayan yönlerde avuç sabit kalır, geçersiz girdiler pozu bozmaz', () => {
  const { humanoid, node } = rig()
  const hand = { ...movement[0].right, palm: [0, 0, 1e-250], fingers: [0, 1e250, 1e250] }
  applyHand(humanoid, 'right', hand, shapes)
  checkDirections(node, 'right', new Vector3(0, 0, 1), new Vector3(0, 1, 0))
  const before = humanoid.getNormalizedPose()
  for (const fingers of [[0, 0, 0], [0, 0, 1], [0, 0, -1]]) {
    assert.throws(() => applyHand(humanoid, 'right', { ...hand, fingers }, shapes), /sıfır|paralel/)
  }
  assert.throws(() => applyHand(humanoid, 'right', { ...hand, shape: 'test_eksik' }, shapes), /Tanımsız/)
  assert.deepEqual(humanoid.getNormalizedPose(), before)
})

test('isteğe bağlı kemikler eksikken referanslar hesaplanır, eksik parmak eklemleri bildirilir', () => {
  const { humanoid, node } = rig(0.4, ['chest', 'neck', 'leftEye', 'rightEye', 'leftIndexProximal', 'leftMiddleProximal'])
  const body = getAnchors(humanoid)
  for (const name of anchor.enum) assert.ok(body.points[name].toArray().every(Number.isFinite))
  const hand = applyHand(humanoid, 'left', hands[0].left, shapes)
  assert.deepEqual(hand.missingBones, ['leftIndexProximal', 'leftMiddleProximal'])
  assert.ok(node('leftRingIntermediate').rotation.z > 0)
})

test('çakışan omuz eklemleri geçersiz bir yön üretmeden bildirilir', () => {
  const { humanoid } = rig(0)
  assert.throws(() => getAnchors(humanoid), /Omuzlardan/)
})
