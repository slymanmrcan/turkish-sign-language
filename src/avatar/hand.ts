import type { VRMHumanBoneName, VRMHumanoid, VRMPose } from '@pixiv/three-vrm'
import { Euler, MathUtils, Matrix4, type Object3D, Quaternion, SkinnedMesh, Vector3 } from 'three'
import type { Finger, HandPose, HandShape, Side } from '../types'
import { getAnchors, resolvePosition } from './anchors'

const joints = {
  thumb: ['ThumbMetacarpal', 'ThumbProximal', 'ThumbDistal'],
  index: ['IndexProximal', 'IndexIntermediate', 'IndexDistal'],
  middle: ['MiddleProximal', 'MiddleIntermediate', 'MiddleDistal'],
  ring: ['RingProximal', 'RingIntermediate', 'RingDistal'],
  little: ['LittleProximal', 'LittleIntermediate', 'LittleDistal']
} as const

const fingertips = new WeakMap<Object3D, Vector3>()

// Başlangıç pozunda bir kez ölç. Normalize iskelet son eklemde biter,
// modelin uç işaretçisi ise parmak yüzeyinin biraz dışında kalabilir.
export function measureFingertips(humanoid: VRMHumanoid, scene: Object3D) {
  scene.updateMatrixWorld(true)
  const fingers = new Map<Object3D, { distal: Object3D, axis: Vector3, reach: number }>()
  for (const side of ['right', 'left'] as const) {
    for (const [, , suffix] of Object.values(joints)) {
      const name = `${side}${suffix}` as const
      const distal = humanoid.getNormalizedBoneNode(name)
      const raw = humanoid.getRawBoneNode(name)
      if (!raw || !distal) continue
      const end = raw.children.find(child => /(?:end|tip)$/i.test(child.name))
      const tip = end && distal.worldToLocal(end.getWorldPosition(new Vector3()))
      if (tip?.lengthSq()) fingertips.set(distal, tip)
      fingers.set(raw, { distal, axis: fingertips.get(distal) ?? distal.position, reach: 0 })
    }
  }

  // Yalnızca son eklemle birlikte hareket eden yüzey noktalarını karşılaştır.
  const vertex = new Vector3()
  scene.traverse(mesh => {
    if (!(mesh instanceof SkinnedMesh)) return
    const byIndex = mesh.skeleton.bones.map(bone => fingers.get(bone))
    if (!byIndex.some(Boolean)) return
    const { skinIndex, skinWeight } = mesh.geometry.attributes
    for (let i = 0; i < skinIndex.count; i++) {
      for (let j = 0; j < skinIndex.itemSize; j++) {
        if (skinWeight.getComponent(i, j) < 0.999) continue
        const finger = byIndex[skinIndex.getComponent(i, j)]
        if (!finger) continue
        mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld)
        finger.distal.worldToLocal(vertex)
        const reach = vertex.dot(finger.axis)
        if (reach > finger.reach) {
          finger.reach = reach
          fingertips.set(finger.distal, vertex.clone())
        }
      }
    }
  })
}

export function pointOffset(humanoid: VRMHumanoid, side: Side, point: HandPose['position']['point']) {
  if (point === 'wrist') return new Vector3()
  const bones = humanoid.normalizedHumanBones
  const wrist = bones[`${side}Hand`].node.getWorldPosition(new Vector3())
  if (point === 'palmCenter') {
    const middle = bones[`${side}MiddleProximal`]?.node
    return middle ? middle.getWorldPosition(new Vector3()).sub(wrist).multiplyScalar(0.5) : null
  }

  const chain = joints[point.slice(0, -3) as Finger]
  if (chain.some(suffix => !bones[`${side}${suffix}`])) return null
  const distal = bones[`${side}${chain[2]}`]!.node
  // Yüzey ve uç işaretçisi yoksa son boğumu bir öncekiyle aynı uzunlukta ve yönde varsay.
  const tip = fingertips.get(distal) ?? distal.position
  return distal.localToWorld(tip.clone()).sub(wrist)
}

// Doğrulayıcı gibi, çok kısa veya uzun vektörleri çarpmadan önce ölçekle.
function direction([x, y, z]: HandPose['palm'], basis: Matrix4) {
  const scale = Math.max(Math.abs(x), Math.abs(y), Math.abs(z))
  if (!scale) throw new Error('El yönü sıfır olamaz.')
  return new Vector3(x / scale, y / scale, z / scale).applyMatrix4(basis)
}

function orientation(palm: Vector3, fingers: Vector3) {
  const across = new Vector3().crossVectors(palm, fingers)
  if (across.length() <= 8 * Number.EPSILON) throw new Error('Avuç ve parmak yönleri paralel olamaz.')
  // Avuç yönünü koru, parmak yönünün avuç düzlemindeki izdüşümünü kullan.
  across.normalize()
  palm.normalize()
  const along = across.clone().cross(palm)
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(across, palm, along))
}

function restOrientation(humanoid: VRMHumanoid, side: Side) {
  const bones = humanoid.normalizedHumanBones
  const index = bones[`${side}IndexProximal`]?.node.position
  const little = bones[`${side}LittleProximal`]?.node.position
  const middle = bones[`${side}MiddleProximal`]?.node.position
  // Parmak kemikleri isteğe bağlıdır. Eksikse normalize T pozunda önkolu ve aşağı bakan avucu kullan.
  const along = middle?.lengthSq() ? middle : bones[`${side}Hand`].node.position
  const palm = new Vector3(0, -1, 0)
  if (index && little) {
    palm.subVectors(index, little).cross(along)
    if (side === 'left') palm.negate()
    if (!palm.lengthSq()) palm.set(0, -1, 0)
  }
  return orientation(palm, along)
}

// Hedef ve bilek yönelimi dünya uzayındadır. Kolun konumunu değiştirmez.
export function applyHand(
  humanoid: VRMHumanoid, side: Side, hand: HandPose, shapes: Record<string, HandShape>
) {
  if (!Object.hasOwn(shapes, hand.shape)) throw new Error(`Tanımsız el şekli "${hand.shape}".`)
  const shape = shapes[hand.shape]
  const body = getAnchors(humanoid)
  const position = resolvePosition(body, hand.position)
  const rotation = orientation(direction(hand.palm, body.basis), direction(hand.fingers, body.basis))
    .multiply(restOrientation(humanoid, side).invert())

  const forearm = humanoid.normalizedHumanBones[`${side}LowerArm`].node
  const local = forearm.getWorldQuaternion(new Quaternion()).invert().multiply(rotation)
  const pose: VRMPose = { [`${side}Hand`]: { rotation: local.toArray() } }
  const missingBones: VRMHumanBoneName[] = []
  for (const finger of Object.keys(joints) as Finger[]) {
    for (const [i, suffix] of joints[finger].entries()) {
      const name = `${side}${suffix}` as const
      if (!humanoid.normalizedHumanBones[name]) {
        missingBones.push(name)
        continue
      }
      const [x, y, z] = shape[finger][i].map(MathUtils.degToRad)
      const joint = new Quaternion().setFromEuler(new Euler(x, y, z, 'XYZ'))
      pose[name] = { rotation: joint.toArray() }
    }
  }
  humanoid.setNormalizedPose(pose)
  const offset = pointOffset(humanoid, side, position.point)
  const wristTarget = offset && position.target.clone().sub(offset)
  return { ...position, wristTarget, rotation, missingBones }
}
