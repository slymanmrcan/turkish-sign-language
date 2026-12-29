import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { VRMExpression, VRMExpressionManager, VRMExpressionMorphTargetBind } from '@pixiv/three-vrm'
import {
  Bone, BufferGeometry, Float32BufferAttribute, Mesh, Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3
} from 'three'
import { createServer } from 'vite'
import { rig } from './rig.mjs'

const vite = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})
after(() => vite.close())
const { applyPose } = await vite.ssrLoadModule('/src/avatar/avatar.ts')
const { measureFingertips } = await vite.ssrLoadModule('/src/avatar/hand.ts')
const { applyFace } = await vite.ssrLoadModule('/src/avatar/face.ts')

const read = file => JSON.parse(readFileSync(file, 'utf8'))
const { shapes } = read('public/handshapes.json')
const contact = read('public/signs/test_temas.json').keyframes
const movement = read('public/signs/test_hareket.json').keyframes
const position = node => node.getWorldPosition(new Vector3())

function close(actual, expected) {
  assert.ok(actual.distanceTo(expected) < 1e-9, `${actual.toArray()} ≠ ${expected.toArray()}`)
}

for (const width of [0.32, 0.54]) {
  test(`test_temas — omuz genişliği ${width}, modelin iki uç işaretçisi hedefte buluşur`, () => {
    const { root, humanoid } = rig(width)
    root.position.set(1, 2, -3)
    root.rotation.set(-0.2, 1.2, 0.3)
    root.scale.setScalar(1.5)
    const tips = {}
    for (const side of ['right', 'left']) {
      const tip = new Bone()
      tip.name = side + 'Index3_end'
      tip.position.set(side === 'right' ? -0.015 : 0.018, 0.002, -0.001)
      humanoid.getRawBoneNode(side + 'IndexDistal').add(tip)
      tips[side] = tip
    }
    measureFingertips(humanoid, root)
    for (const i of [0, 1, 1, 0, 1]) {
      assert.deepEqual(applyPose({ humanoid }, contact[i], shapes), [])
      humanoid.update()
      const x = i === 0 ? 0.25 : 0
      close(position(tips.right), root.localToWorld(new Vector3(-x, 3, 0.6).multiplyScalar(width)))
      close(position(tips.left), root.localToWorld(new Vector3(x, 3, 0.6).multiplyScalar(width)))
    }
    close(position(tips.left), position(tips.right))
  })
}

test('parmak yüzeyi uç işaretçisinden önce biterse yüzey hedefte durur', () => {
  const { root, humanoid } = rig()
  const distal = humanoid.getRawBoneNode('rightIndexDistal')
  const marker = new Bone()
  marker.name = 'Index_end'
  marker.position.x = -0.03
  distal.add(marker)
  root.updateMatrixWorld(true)

  // İlk köşe son ekleme bağlı. Daha uzaktaki ikinci köşe başka bir kemiğe bağlı.
  const geometry = new BufferGeometry()
  const tip = position(distal).add(new Vector3(-0.015, 0.001, 0))
  geometry.setAttribute('position', new Float32BufferAttribute([...tip.toArray(), -1, 0, 0], 3))
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute([0, 1, 0, 0, 0, 1, 0, 0], 4))
  geometry.setAttribute('skinWeight', new Float32BufferAttribute([1, 0, 0, 0, 0, 1, 0, 0], 4))
  const mesh = new SkinnedMesh(geometry)
  mesh.bind(new Skeleton([distal, distal.parent]))
  root.add(mesh)
  measureFingertips(humanoid, root)
  assert.deepEqual(applyPose({ humanoid }, contact[1], shapes), [])
  humanoid.update()
  root.updateMatrixWorld(true)
  const target = new Vector3(0, 1.2, 0.24)
  close(mesh.getVertexPosition(0, new Vector3()), target)
  assert.ok(position(marker).distanceTo(target) > 0.01)
})

test('uç işaretçisi olmayan beş parmakta son eklemin dönüşü bilek hedefini değiştirir', () => {
  const { humanoid, node } = rig()
  const frame = structuredClone(contact[1])
  const shape = structuredClone(shapes.test_open)
  frame.right.shape = 'test_bent'
  const target = new Vector3(0, 1.2, 0.24)
  for (const finger of Object.keys(shape)) {
    frame.right.position.point = finger + 'Tip'
    const distal = node('right' + finger[0].toUpperCase() + finger.slice(1) + 'Distal')
    for (const z of [0, 90]) {
      shape[finger][2] = [0, 0, z]
      assert.deepEqual(applyPose({ humanoid }, frame, { ...shapes, test_bent: shape }), [])
      close(distal.localToWorld(new Vector3(-0.024, 0, 0)), target)
    }
    close(position(distal), target.clone().add(new Vector3(0, 0.024, 0)))
  }
})

test('avuç merkezi ve bilek ayrı hedeflere yerleşir, erişim dışı hedef bildirilir', () => {
  const { humanoid, node } = rig()
  const frame = structuredClone(movement[0])
  assert.deepEqual(applyPose({ humanoid }, frame, shapes), [])
  const palm = position(node('rightHand')).lerp(position(node('rightMiddleProximal')), 0.5)
  close(palm, new Vector3(-0.18, 1.2, 0.26))
  close(position(node('leftHand')), new Vector3(0.2, 1.02, 0.24))
  frame.right.position.offset[2] = 5
  const warnings = applyPose({ humanoid }, frame, shapes)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /Sağ.*çok uzak/)
})

test('eksik el noktası bilekle değiştirilmez, diğer el hedefine ulaşır', () => {
  for (const [frame, missing] of [[contact[1], 'rightIndexDistal'], [movement[0], 'rightMiddleProximal']]) {
    const { humanoid, node } = rig(0.4, [missing])
    const wrist = position(node('rightHand'))
    const warnings = applyPose({ humanoid }, frame, shapes)
    assert.ok(warnings.some(message => message.includes(missing)))
    assert.ok(warnings.some(message => message.includes(frame.right.position.point)))
    close(position(node('rightHand')), wrist)
    if (frame === contact[1]) {
      close(node('leftIndexDistal').localToWorld(new Vector3(0.024, 0, 0)), new Vector3(0, 1.2, 0.24))
    } else {
      close(position(node('leftHand')), new Vector3(0.2, 1.02, 0.24))
    }
  }
})

test('yüzde önceki ağırlıklar temizlenir, test_hareket sonrasında test_temas nötre döner', () => {
  const manager = new VRMExpressionManager()
  const mesh = new Mesh()
  mesh.morphTargetInfluences = [0, 0]
  for (const [index, name] of ['happy', 'blink'].entries()) {
    const expression = new VRMExpression(name)
    expression.addBind(new VRMExpressionMorphTargetBind({ primitives: [mesh], index, weight: 1 }))
    manager.registerExpression(expression)
  }
  const vrm = { humanoid: rig().humanoid, expressionManager: manager }
  assert.deepEqual(applyFace(manager, { happy: 1, blink: 0.5 }), [])
  manager.update()
  assert.deepEqual(mesh.morphTargetInfluences, [1, 0.5])
  assert.deepEqual(applyPose(vrm, movement[1], shapes), [])
  manager.update()
  assert.deepEqual(mesh.morphTargetInfluences, [0.3, 0])
  assert.deepEqual(applyPose(vrm, contact[1], shapes), [])
  manager.update()
  assert.deepEqual(mesh.morphTargetInfluences, [0, 0])
})

test('desteklenmeyen ifadeler bildirilir, ifade yöneticisi yokken nötr yüz geçerlidir', () => {
  const manager = new VRMExpressionManager()
  assert.deepEqual(applyFace(manager, { happy: 1, constructor: 0.4 }), ['happy', 'constructor'])
  assert.deepEqual(applyFace(undefined, {}), [])
  assert.match(applyPose(rig(), movement[1], shapes)[0], /happy/)
})
