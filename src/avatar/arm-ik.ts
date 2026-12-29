import type { VRMHumanoid } from '@pixiv/three-vrm'
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import type { Side } from '../types'
import { getAnchors } from './anchors'

// Kemik ekseniyle birlikte bükülme düzlemini de eşleştir. Kol düzken de eksen sabit kalır.
function boneRotation(offset: Vector3, direction: Vector3, hinge: Vector3, normal: Vector3) {
  const origin = new Vector3()
  // Dikey bir kemiğe paralel Y ekseni, lookAt'ın kemiği hafifçe eğmesine yol açar.
  const reference = offset.x === 0 && offset.z === 0 ? new Vector3(0, 0, 1) : hinge
  const rest = new Matrix4().lookAt(offset, origin, reference)
  const aimed = new Matrix4().lookAt(direction, origin, normal)
  return new Quaternion().setFromRotationMatrix(aimed.multiply(rest.transpose())).normalize()
}

const FOREARM_TWIST_SHARE = 0.6
const MAX_FOREARM_TWIST = MathUtils.degToRad(85)

// Bilek dönüşünün önkol ekseni etrafındaki burkulma bileşenini ayırıp
// bir kısmını önkola aktar. Dirsek, bilek ve elin dünya yönelimi değişmez.
function shareForearmTwist(lower: Quaternion, hand: Quaternion, forearmAxis: Vector3) {
  const axis = forearmAxis.clone().normalize()
  const dot = hand.x * axis.x + hand.y * axis.y + hand.z * axis.z
  const twist = new Quaternion(axis.x * dot, axis.y * dot, axis.z * dot, hand.w)
  if (twist.lengthSq() <= 1e-12) return
  twist.normalize()
  if (twist.w < 0) twist.set(-twist.x, -twist.y, -twist.z, -twist.w)
  const sinHalf = Math.hypot(twist.x, twist.y, twist.z)
  if (sinHalf <= 1e-9) return
  const sign = (twist.x * axis.x + twist.y * axis.y + twist.z * axis.z) >= 0 ? 1 : -1
  const angle = 2 * Math.atan2(sinHalf, twist.w) * sign
  const shared = MathUtils.clamp(angle * FOREARM_TWIST_SHARE, -MAX_FOREARM_TWIST, MAX_FOREARM_TWIST)
  const forearmTwist = new Quaternion().setFromAxisAngle(axis, shared)
  lower.multiply(forearmTwist).normalize()
  hand.premultiply(forearmTwist.invert()).normalize()
}

// Bilek hedefi dünya koordinatlarındadır. Elin dünya yönelimini ve parmak pozunu korur.
export function solveArmIK(humanoid: VRMHumanoid, side: Side, wristTarget: Vector3) {
  const bones = humanoid.normalizedHumanBones
  const upper = bones[`${side}UpperArm`].node
  const lower = bones[`${side}LowerArm`].node
  const hand = bones[`${side}Hand`].node
  const { basis, points } = getAnchors(humanoid)
  const shoulder = points[`${side}Shoulder`]
  const previousElbow = lower.getWorldPosition(new Vector3())
  const previousWrist = hand.getWorldPosition(new Vector3())
  const a = shoulder.distanceTo(previousElbow)
  const b = previousElbow.distanceTo(previousWrist)
  const min = Math.abs(a - b)
  const max = a + b
  const epsilon = max * 1e-12
  if (!Number.isFinite(max) || Math.min(a, b) <= epsilon) throw new Error('Kol uzunluğu geçersiz.')

  const axis = wristTarget.clone().sub(shoulder)
  const distance = Math.hypot(axis.x, axis.y, axis.z)
  if (!Number.isFinite(distance)) throw new Error('Bilek hedefi geçersiz.')
  const reach = MathUtils.clamp(distance, min, max)
  const forward = new Vector3().setFromMatrixColumn(basis, 2)
  if (distance <= epsilon) {
    // Omuzda hedef yönü belirsizdir. Tam katlanmış kol zaten hedefteyse pozu koru.
    axis.subVectors(previousWrist, shoulder)
    if (axis.length() <= epsilon) return { elbow: previousElbow, wrist: previousWrist, warning: null }
    axis.normalize()
  } else {
    axis.divideScalar(distance)
  }

  // Dirseği aşağı ve dışa yönelt. Bu yönü hedefle birlikte döndürmek,
  // bilek aşağıdan geçerken dirsek yönünün aniden tersine dönmesini önler.
  const sign = side === 'right' ? 1 : -1
  const bend = new Vector3(sign * 0.5, -1, 0).transformDirection(basis)
  const behind = forward.dot(axis) < -1 + 1e-8
  if (!behind) bend.applyQuaternion(new Quaternion().setFromUnitVectors(forward, axis))

  // Tam arkada ve omuza çok yakınken hedef yönü tek başına güvenilir değildir.
  const nearShoulder = max * 1e-6
  if (behind || (reach < nearShoulder && previousWrist.distanceTo(shoulder) < nearShoulder)) {
    const previous = previousElbow.sub(shoulder).projectOnPlane(axis)
    if (previous.length() > epsilon) bend.copy(previous)
  }
  const normal = axis.clone().cross(bend).normalize()
  bend.crossVectors(normal, axis)

  // Kosinüs teoremiyle dirseğin hedef eksenindeki izdüşümünü ve eksene uzaklığını bul.
  let along = reach / 2
  if (reach >= max - epsilon) along = a
  else if (min > epsilon && reach <= min + epsilon) along = Math.sign(a - b) * a
  else if (min > epsilon) along += (a - b) * max / (2 * reach)
  const height = Math.sqrt(Math.max(0, (a - along) * (a + along)))
  const upperVector = axis.clone().multiplyScalar(along).addScaledVector(bend, height)
  const lowerVector = axis.clone().multiplyScalar(reach).sub(upperVector)

  const hinge = new Vector3(0, -sign, 0)
  const upperWorld = boneRotation(lower.position, upperVector, hinge, normal)
  const lowerWorld = boneRotation(hand.position, lowerVector, hinge, normal)
  const handWorld = hand.getWorldQuaternion(new Quaternion())
  const parentWorld = upper.parent!.getWorldQuaternion(new Quaternion())
  upper.quaternion.copy(parentWorld.invert()).multiply(upperWorld)
  lower.quaternion.copy(upperWorld.invert()).multiply(lowerWorld)
  hand.quaternion.copy(lowerWorld.invert()).multiply(handWorld)
  shareForearmTwist(lower.quaternion, hand.quaternion, hand.position)

  const arm = side === 'right' ? 'Sağ' : 'Sol'
  const warning = Math.abs(distance - reach) > epsilon
    ? `${arm} bilek hedefi erişim dışında, ${distance > max ? 'çok uzak' : 'çok yakın'}.`
    : null
  return { elbow: lower.getWorldPosition(new Vector3()), wrist: hand.getWorldPosition(new Vector3()), warning }
}
