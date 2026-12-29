import { VRMHumanoid } from '@pixiv/three-vrm'
import { Bone, Group } from 'three'

// Yalnızca bellekteki kemikler. Ölçüler omuz genişliği cinsinden.
export function rig(width = 0.4, omit = []) {
  const root = new Group()
  const bones = {}
  function bone(parent, name, x, y, z) {
    const node = new Bone()
    node.position.set(x, y, z).multiplyScalar(width)
    parent.add(node)
    if (!omit.includes(name)) bones[name] = { node }
    return node
  }
  const hips = bone(root, 'hips', 0, 2, 0)
  const spine = bone(hips, 'spine', 0, 0.5, 0)
  const chest = bone(spine, 'chest', 0, 0.5, 0)
  const neck = bone(chest, 'neck', 0, 0.4, 0)
  const head = bone(neck, 'head', 0, 0.3, 0)
  for (const [side, x] of [['right', -1], ['left', 1]]) {
    bone(head, side + 'Eye', x * 0.08, 0.2, 0.15)
    const shoulder = bone(chest, side + 'Shoulder', x * 0.1, 0.25, 0)
    const arm = bone(shoulder, side + 'UpperArm', x * 0.4, 0, 0)
    const forearm = bone(arm, side + 'LowerArm', x * 0.7, 0, 0)
    const wrist = bone(forearm, side + 'Hand', x * 0.6, 0, 0)
    for (const [i, finger] of ['Thumb', 'Index', 'Middle', 'Ring', 'Little'].entries()) {
      const thumb = finger === 'Thumb'
      const base = bone(wrist, side + finger + (thumb ? 'Metacarpal' : 'Proximal'), x * 0.2, 0, 0.12 - i * 0.05)
      const middle = bone(base, side + finger + (thumb ? 'Proximal' : 'Intermediate'), x * 0.1, 0, 0)
      bone(middle, side + finger + 'Distal', x * 0.06, 0, 0)
    }
  }
  const humanoid = new VRMHumanoid(bones)
  root.add(humanoid.normalizedHumanBonesRoot)
  return { root, humanoid, node: name => humanoid.getNormalizedBoneNode(name) }
}
