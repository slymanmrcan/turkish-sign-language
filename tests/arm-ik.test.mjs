import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { Quaternion, Vector3 } from 'three'
import { createServer } from 'vite'
import { rig } from './rig.mjs'

const vite = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})
after(() => vite.close())
const { solveArmIK } = await vite.ssrLoadModule('/src/avatar/arm-ik.ts')
const { applyHand } = await vite.ssrLoadModule('/src/avatar/hand.ts')

const position = node => node.getWorldPosition(new Vector3())

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`)
}

function checkArm(node, side, result, a = 0.28, b = 0.24) {
  const shoulder = position(node(side + 'UpperArm'))
  const elbow = position(node(side + 'LowerArm'))
  const wrist = position(node(side + 'Hand'))
  close(elbow.distanceTo(shoulder), a)
  close(wrist.distanceTo(elbow), b)
  close(result.elbow.distanceTo(elbow), 0)
  close(result.wrist.distanceTo(wrist), 0)
  for (const name of ['UpperArm', 'LowerArm', 'Hand']) close(node(side + name).quaternion.length(), 1)
}

for (const side of ['right', 'left']) {
  test(`${side} — bilek hedefe ulaşır, dirsek aşağı ve dışa bükülür`, () => {
    const { humanoid, node } = rig()
    const shoulder = position(node(side + 'UpperArm'))
    const other = node(side === 'right' ? 'leftHand' : 'rightHand')
    const before = position(other)
    const target = shoulder.clone().add(new Vector3(0, 0, 0.35))
    const result = solveArmIK(humanoid, side, target.clone())
    checkArm(node, side, result)
    assert.equal(result.warning, null)
    close(result.wrist.distanceTo(target), 0)
    assert.ok(result.elbow.y < shoulder.y)
    assert.ok(side === 'right' ? result.elbow.x < shoulder.x : result.elbow.x > shoulder.x)
    close(position(other).distanceTo(before), 0)
    humanoid.update()
    close(position(humanoid.getRawBoneNode(side + 'Hand')).distanceTo(target), 0)
  })

  test(`${side} — yakın ve uzak sınırlar, erişim dışı uyarıları ve tam uzanma`, () => {
    const { humanoid, node } = rig()
    const shoulder = position(node(side + 'UpperArm'))
    const axis = new Vector3(1, -2, 3).normalize()
    for (const distance of [0.04, 0.01, 0, 0.040001, 0.519999, 0.52, 0.53, 1e250, 0.32]) {
      const target = shoulder.clone().addScaledVector(axis, distance)
      const result = solveArmIK(humanoid, side, target)
      checkArm(node, side, result)
      const reach = Math.max(0.04, Math.min(distance, 0.52))
      close(result.wrist.distanceTo(shoulder.clone().addScaledVector(axis, reach)), 0)
      if (distance < 0.04) assert.match(result.warning, /erişim dışında.*yakın/)
      else if (distance > 0.52) assert.match(result.warning, /erişim dışında.*uzak/)
      else assert.equal(result.warning, null)
    }
  })
}

test('dönmüş ve ölçekli iskelette applyHand yönelimi ve parmak pozu korunur', () => {
  const { root, humanoid, node } = rig()
  root.position.set(2, 1, -0.5)
  root.rotation.set(-0.4, 1.2, 0.5)
  root.scale.setScalar(1.5)
  node('leftShoulder').rotation.z = -0.2
  const { shapes } = JSON.parse(readFileSync('public/handshapes.json', 'utf8'))
  const { left } = JSON.parse(readFileSync('public/signs/test_hareket.json', 'utf8')).keyframes[0]
  const pose = applyHand(humanoid, 'left', { ...left, shape: 'test_flex' }, shapes)
  assert.equal(pose.point, 'wrist')
  const finger = node('leftMiddleIntermediate').quaternion.clone()
  const target = pose.target.clone()
  for (let i = 0; i < 10; i++) {
    const result = solveArmIK(humanoid, 'left', pose.target)
    assert.equal(result.warning, null)
    checkArm(node, 'left', result, 0.42, 0.36)
    close(result.wrist.distanceTo(target), 0)
    close(pose.target.distanceTo(target), 0)
    close(Math.abs(node('leftHand').getWorldQuaternion(new Quaternion()).dot(pose.rotation)), 1)
    close(Math.abs(node('leftMiddleIntermediate').quaternion.dot(finger)), 1)
  }
})

test('dirsek tam uzanma ve katlanma sınırlarından geri dönerken taraf değiştirmez', () => {
  const { humanoid, node } = rig()
  const shoulder = position(node('rightUpperArm'))
  let previous
  for (const distance of [0.05, 0.04001, 0.04, 0.03, 0.04, 0.04001, 0.32, 0.51999, 0.52, 0.53, 0.52, 0.51999]) {
    const result = solveArmIK(humanoid, 'right', shoulder.clone().add(new Vector3(0, 0, distance)))
    checkArm(node, 'right', result)
    const bend = result.elbow.clone().sub(shoulder)
    bend.z = 0
    if (bend.length() < 1e-9) continue
    bend.normalize()
    if (previous) close(bend.dot(previous), 1)
    previous = bend
  }
})

test('hedef dirseğin bükülme yönünden geçerken dirsek sıçramaz', () => {
  const { humanoid, node } = rig()
  const shoulder = position(node('leftUpperArm'))
  let previous
  for (let i = -20; i <= 20; i++) {
    const axis = new Vector3(0.5, -1, i / 100).normalize()
    const target = shoulder.clone().addScaledVector(axis, 0.3)
    const result = solveArmIK(humanoid, 'left', target)
    checkArm(node, 'left', result)
    close(result.wrist.distanceTo(target), 0)
    if (previous) assert.ok(previous.distanceTo(result.elbow) < 0.005)
    previous = result.elbow
  }
})

test('eşit kemikler omuzda tam katlanır ve aynı hedefte dirsek sabit kalır', () => {
  const { humanoid, node } = rig()
  node('rightHand').position.copy(node('rightLowerArm').position)
  const shoulder = position(node('rightUpperArm'))
  let previous
  for (const d of [1e-7, 0, 0, -1e-7, 0, 1e-7]) {
    const target = shoulder.clone().add(new Vector3(0, -d, 0))
    const result = solveArmIK(humanoid, 'right', target)
    checkArm(node, 'right', result, 0.28, 0.28)
    close(result.wrist.distanceTo(target), 0)
    assert.equal(result.warning, null)
    if (previous) assert.ok(previous.distanceTo(result.elbow) < 1e-6)
    previous = result.elbow
  }
})

test('önkol daha uzunsa iç sınırda dirsek hedefin karşı tarafında kalır', () => {
  const { humanoid, node } = rig()
  node('leftLowerArm').position.set(0, -0.2, 0)
  node('leftHand').position.set(0.18, -0.24, 0)
  const shoulder = position(node('leftUpperArm'))
  const result = solveArmIK(humanoid, 'left', shoulder.clone().add(new Vector3(0, 0, 0.05)))
  assert.match(result.warning, /çok yakın/)
  checkArm(node, 'left', result, 0.2, 0.3)
  close(result.wrist.distanceTo(shoulder.clone().add(new Vector3(0, 0, 0.1))), 0)
  close(result.elbow.distanceTo(shoulder.clone().add(new Vector3(0, 0, -0.2))), 0)
})

test('geçersiz hedef ve sıfır uzunlukta kemik iskeleti bozmadan reddedilir', () => {
  const { humanoid, node } = rig()
  const before = humanoid.getNormalizedPose()
  assert.throws(() => solveArmIK(humanoid, 'right', new Vector3(Infinity, 0, 0)), /hedefi geçersiz/)
  assert.deepEqual(humanoid.getNormalizedPose(), before)
  node('rightHand').position.set(0, 0, 0)
  const invalid = humanoid.getNormalizedPose()
  assert.throws(() => solveArmIK(humanoid, 'right', new Vector3()), /uzunluğu geçersiz/)
  assert.deepEqual(humanoid.getNormalizedPose(), invalid)
})

test('önkol burkulması elin dünya yönelimini ve bilek konumunu bozmadan paylaşılır', () => {
  const { humanoid, node } = rig()
  const { shapes } = JSON.parse(readFileSync('public/handshapes.json', 'utf8'))
  const pose = applyHand(humanoid, 'right', {
    shape: 'test_open',
    position: { anchor: 'chest', offset: [0.2, 0.1, 0.7], point: 'wrist' },
    palm: [0, 1, 0],
    fingers: [0, 0, 1]
  }, shapes)
  const result = solveArmIK(humanoid, 'right', pose.target)
  checkArm(node, 'right', result)
  close(result.wrist.distanceTo(pose.target), 0)
  close(Math.abs(node('rightHand').getWorldQuaternion(new Quaternion()).dot(pose.rotation)), 1)
  // Önkol burkulma payı alındığı için bilek tek başına tam 180° dönmek zorunda kalmaz.
  const wristAngle = 2 * Math.acos(Math.min(1, Math.abs(node('rightHand').quaternion.w)))
  assert.ok(wristAngle < Math.PI * 0.75, `Bilek yerel açısı çok büyük: ${wristAngle}`)
})
