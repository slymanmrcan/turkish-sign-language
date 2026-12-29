import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { BufferGeometry, Float32BufferAttribute, Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3 } from 'three'
import { createServer } from 'vite'
import { rig } from './rig.mjs'

const vite = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})
after(() => vite.close())
const { applyPose } = await vite.ssrLoadModule('/src/avatar/avatar.ts')
const { createPlayer } = await vite.ssrLoadModule('/src/player/player.ts')
const { shapes } = JSON.parse(readFileSync('public/handshapes.json', 'utf8'))
const [template] = JSON.parse(readFileSync('public/signs/test_temas.json', 'utf8')).keyframes

// Baş kemiğine bağlı bir düzlem ve her elin üzerinde birer ölçüm noktası.
function model(width) {
  const { root, humanoid, node } = rig(width)
  const bones = ['head', 'rightHand', 'leftHand'].map(name => humanoid.getRawBoneNode(name))
  root.updateMatrixWorld(true)
  const vertices = [[-0.22, -0.2], [0.22, -0.2], [0.22, 0.3], [-0.22, 0.3]].map(([x, y]) =>
    bones[0].localToWorld(new Vector3(x, y, 0.28).multiplyScalar(width)))
  vertices.push(...bones.slice(1).map(bone => bone.getWorldPosition(new Vector3())))
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices.flatMap(v => v.toArray()), 3))
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute([0, 0, 0, 0, 1, 2].flatMap(i => [i, 0, 0, 0]), 4))
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(vertices.flatMap(() => [1, 0, 0, 0]), 4))
  geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 4])
  const mesh = new SkinnedMesh(geometry)
  mesh.bind(new Skeleton(bones))
  root.add(mesh)
  root.rotation.set(0.1, 1.2, -0.2)
  root.position.set(-1, 2, 3)
  root.scale.setScalar(1.5)
  const wrist = side => node('head').worldToLocal(node(side + 'Hand').getWorldPosition(new Vector3())).divideScalar(width)
  return { vrm: { scene: root, humanoid }, wrist, head: node('head') }
}

function frame(x, z) {
  const pose = structuredClone(template)
  pose.right.position = { anchor: 'head', offset: [x, 0, z], point: 'wrist' }
  pose.left.position = { anchor: 'head', offset: [-x, 0, z], point: 'wrist' }
  return pose
}

test('iki el yüzün önünde kalır, yüzey başla döner ve uzaktaki hedef korunur', () => {
  const { vrm, wrist, head } = model(0.32)
  for (const angle of [0.2, -0.3]) {
    head.rotation.y = angle
    assert.deepEqual(applyPose(vrm, frame(0.1, 0.16), shapes), [])
    for (const side of ['right', 'left']) {
      const p = wrist(side)
      assert.ok(p.z >= 0.28 && p.z < 0.29, String(p.z))
      const original = new Vector3(side === 'right' ? -0.1 : 0.1, 0, 0.16).applyQuaternion(head.quaternion.clone().invert())
      assert.ok(Math.abs(p.x - original.x) < 1e-6 && Math.abs(p.y) < 1e-6)
    }
  }
  head.rotation.y = 0
  assert.deepEqual(applyPose(vrm, frame(0.1, 0.45), shapes), [])
  assert.ok(wrist('right').distanceTo(new Vector3(-0.1, 0, 0.45)) < 1e-6)
})

test('parmak ucunu yüzde tutarken elin geride kalan kısmını öne alır', () => {
  const width = 0.4
  const { vrm, wrist, head } = model(width)
  const pose = frame(0.1, 0.45)
  pose.right = {
    shape: 'test_open',
    position: { anchor: 'forehead', offset: [0.1, -0.05, 0.11], point: 'indexTip' },
    palm: [0, 0.2, -1],
    fingers: [0, 1, 0.2]
  }
  assert.deepEqual(applyPose(vrm, pose, shapes), [])
  const distal = vrm.humanoid.getNormalizedBoneNode('rightIndexDistal')
  const tip = head.worldToLocal(distal.localToWorld(distal.position.clone())).divideScalar(width)
  assert.ok(wrist('right').z >= 0.28)
  assert.ok(tip.distanceTo(new Vector3(-0.1, 0.27, 0.28)) < 0.01, String(tip.toArray()))
})

test('iki güvenli hedef arasındaki geçiş de yüzü delmez ve kenarda sıçramaz', () => {
  const { vrm, wrist } = model(0.54)
  const player = createPlayer(vrm, [frame(0.4, 0.18), frame(-0.4, 0.18)], shapes)
  player.play()
  player.update(500)
  let previous = wrist('right')
  assert.ok(Math.abs(previous.z - 0.18) < 1e-6)
  for (let i = 1; i <= 250; i++) {
    player.update(2)
    const point = wrist('right')
    if (Math.abs(point.x) <= 0.21) assert.ok(point.z >= 0.28)
    assert.ok(Math.abs(point.z - previous.z) < 0.02)
    previous = point
  }
  assert.ok(previous.distanceTo(new Vector3(0.4, 0, 0.18)) < 1e-6)
  assert.equal(player.warnings.size, 0)
})
