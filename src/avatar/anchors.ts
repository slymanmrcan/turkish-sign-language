import type { VRMHumanoid } from '@pixiv/three-vrm'
import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Anchor, HandPose } from '../types'

export function getAnchors(humanoid: VRMHumanoid) {
  const bones = humanoid.normalizedHumanBones
  const hips = bones.hips.node.getWorldPosition(new Vector3())
  const head = bones.head.node.getWorldPosition(new Vector3())
  // VRM'de omuz eklemi üst kolun başlangıcıdır. Shoulder köprücük kemiğine aittir.
  const leftShoulder = bones.leftUpperArm.node.getWorldPosition(new Vector3())
  const rightShoulder = bones.rightUpperArm.node.getWorldPosition(new Vector3())
  const center = leftShoulder.clone().lerp(rightShoulder, 0.5)
  const right = rightShoulder.clone().sub(leftShoulder)
  const shoulderWidth = right.length()
  const forward = center.clone().sub(hips).cross(right)
  if (!shoulderWidth || !forward.lengthSq()) throw new Error('Omuzlardan vücut yönü hesaplanamadı.')
  right.normalize()
  forward.normalize()
  const up = right.clone().cross(forward)
  const basis = new Matrix4().makeBasis(right, up, forward)

  const chest = (bones.chest ?? bones.upperChest)?.node.getWorldPosition(new Vector3())
    ?? bones.spine.node.getWorldPosition(new Vector3()).lerp(center, 0.5)
  const neck = bones.neck?.node.getWorldPosition(new Vector3()) ?? center.clone().lerp(head, 0.5)

  // Yüz noktaları yaklaşık değerlerdir. Baş döndüğünde gözlerle birlikte dönerler.
  const torso = bones.upperChest ?? bones.chest ?? bones.spine
  const headTurn = bones.head.node.getWorldQuaternion(new Quaternion())
    .multiply(torso.node.getWorldQuaternion(new Quaternion()).invert())
  const faceBasis = new Matrix4().makeRotationFromQuaternion(headTurn).multiply(basis)
  function faceOffset(x: number, y: number, z: number) {
    return new Vector3(x, y, z).applyMatrix4(faceBasis).multiplyScalar(shoulderWidth)
  }
  const eyes = bones.leftEye && bones.rightEye
    ? bones.leftEye.node.getWorldPosition(new Vector3()).lerp(bones.rightEye.node.getWorldPosition(new Vector3()), 0.5)
    : head.clone().add(faceOffset(0, 0.22, 0.2))
  const points: Record<Anchor, Vector3> = {
    hips, chest, neck, head, leftShoulder, rightShoulder,
    chin: faceOffset(0, -0.25, 0.02).add(eyes),
    mouth: faceOffset(0, -0.17, 0.04).add(eyes),
    nose: faceOffset(0, -0.08, 0.07).add(eyes),
    forehead: faceOffset(0, 0.12, 0.02).add(eyes),
    leftCheek: faceOffset(-0.14, -0.1, 0).add(eyes),
    rightCheek: faceOffset(0.14, -0.1, 0).add(eyes)
  }
  return { points, basis, faceBasis, shoulderWidth }
}

export function resolvePosition(body: ReturnType<typeof getAnchors>, position: HandPose['position']) {
  const target = new Vector3(...position.offset).applyMatrix4(body.basis)
    .multiplyScalar(body.shoulderWidth).add(body.points[position.anchor])
  return { target, point: position.point }
}
