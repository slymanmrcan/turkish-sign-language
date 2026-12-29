import type { VRM } from '@pixiv/three-vrm'
import { Matrix4, type Object3D, Quaternion, Ray, SkinnedMesh, Vector3 } from 'three'
import type { HandPose, Side } from '../types'
import { getAnchors } from './anchors'
import { solveArmIK } from './arm-ik'
import { pointOffset } from './hand'

// Başın ön yüzünü omuz genişliği cinsinden bir kez ölç. X ve Y ızgara
// koordinatı, Z ise baş kemiğinden öne doğru derinliktir.
const resolution = 128
const surfaces = new WeakMap<VRM, ReturnType<typeof measure>>()

// Yüzün kenarında derinlik bir hücrede sıfıra düşerse yandan yaklaşan el
// öne sıçrar. Eğimi iki yönde de en fazla 3:1 olacak şekilde sınırla.
function softenEdges(depth: Float32Array) {
  const step = 3 / resolution
  for (const direction of [1, -1]) {
    for (let i = 0; i < depth.length; i++) {
      const k = direction > 0 ? i : depth.length - 1 - i
      if (i % resolution) depth[k] = Math.max(depth[k], depth[k - direction] - step)
      if (i >= resolution) depth[k] = Math.max(depth[k], depth[k - direction * resolution] - step)
    }
  }
}

function project(p: Vector3, local: Matrix4) {
  p.applyMatrix4(local)
  p.x = (p.x + 0.5) * resolution
  p.y = (p.y + 0.25) * resolution
  return p
}

// Her hücrede kameradan bağımsız olarak en öndeki üçgeni tut.
function rasterize(depth: Float32Array, ray: Ray, hit: Vector3, a: Vector3, b: Vector3, c: Vector3) {
  const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)))
  const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y)))
  const x1 = Math.min(resolution - 1, Math.max(a.x, b.x, c.x))
  const y1 = Math.min(resolution - 1, Math.max(a.y, b.y, c.y))
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      ray.origin.set(x, y, 2)
      if (!ray.intersectTriangle(a, b, c, false, hit)) continue
      const k = y * resolution + x
      depth[k] = Math.max(depth[k], hit.z)
    }
  }
}

function measure(vrm: VRM, local: Matrix4) {
  const depth = new Float32Array(resolution ** 2)
  const hands = { right: new Map<SkinnedMesh, number[]>(), left: new Map<SkinnedMesh, number[]>() }
  const head = vrm.humanoid.rawHumanBones.head.node
  const sides = new Map<Object3D, Side>()
  for (const side of ['right', 'left'] as const) {
    vrm.humanoid.rawHumanBones[`${side}Hand`].node.traverse(node => sides.set(node, side))
  }

  const ray = new Ray(new Vector3(), new Vector3(0, 0, -1))
  const hit = new Vector3()
  vrm.scene.traverse(mesh => {
    if (!(mesh instanceof SkinnedMesh)) return
    const { index, attributes } = mesh.geometry
    const { skinIndex, skinWeight } = attributes
    const bones = mesh.skeleton.bones
    if (!bones.some(b => b === head || sides.has(b))) return
    const face = new Map<number, Vector3>()
    const count = index?.count ?? skinIndex.count
    const vertex = (i: number) => index ? index.getX(i) : i
    // Farklı parçalar aynı konum tamponunu paylaşabilir.
    const seen = new Set<number>()
    const indices = { right: [] as number[], left: [] as number[] }
    for (let n = 0; n < count; n++) {
      const i = vertex(n)
      if (seen.has(i)) continue
      seen.add(i)
      let joint = 0
      for (let j = 1; j < skinWeight.itemSize; j++) {
        if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, joint)) joint = j
      }
      const bone = bones[skinIndex.getComponent(i, joint)]
      const side = sides.get(bone)
      if (side) {
        indices[side].push(i)
      } else if (bone === head) {
        const p = mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld)
        face.set(i, project(p, local))
      }
    }
    for (const side of ['right', 'left'] as const) {
      if (indices[side].length) hands[side].set(mesh, indices[side])
    }
    if (!face.size) return
    for (let i = 0; i + 2 < count; i += 3) {
      const a = face.get(vertex(i)), b = face.get(vertex(i + 1)), c = face.get(vertex(i + 2))
      if (!a || !b || !c || Math.max(a.z, b.z, c.z) <= 0) continue
      rasterize(depth, ray, hit, a, b, c)
    }
  })
  softenEdges(depth)
  let maxDepth = 0
  for (let i = 0; i < depth.length; i++) {
    if (depth[i] > maxDepth) maxDepth = depth[i]
  }
  return { depth, maxDepth, hands }
}

function front(depth: Float32Array, p: Vector3) {
  const x = Math.floor(p.x), y = Math.floor(p.y)
  if (x < 0 || x >= resolution - 1 || y < 0 || y >= resolution - 1) return 0
  const k = y * resolution + x
  const dx = p.x - x, dy = p.y - y
  const lower = depth[k] * (1 - dx) + depth[k + 1] * dx
  const upper = depth[k + resolution] * (1 - dx) + depth[k + resolution + 1] * dx
  return lower * (1 - dy) + upper * dy
}

export function avoidFace(vrm: VRM, side: Side, pose?: HandPose) {
  if (!vrm.scene) return null
  const h = vrm.humanoid
  const { points, faceBasis, shoulderWidth } = getAnchors(h)
  const hand = h.normalizedHumanBones[`${side}Hand`].node
  const wrist = hand.getWorldPosition(new Vector3())
  if (wrist.distanceTo(points.head) > 1.45 * shoulderWidth) return null

  const forward = new Vector3().setFromMatrixColumn(faceBasis, 2)
  const local = faceBasis.setPosition(points.head).scale(new Vector3().setScalar(shoulderWidth)).invert()
  let surface = surfaces.get(vrm)
  if (surface) {
    if (!surface.hands[side].size) return null
    // Bilek yüz derinlik haritasından el boyu kadar uzaktaysa ağır CPU taramasını atla.
    const localWrist = wrist.clone().applyMatrix4(local)
    if (
      localWrist.z > surface.maxDepth + 0.85 ||
      Math.abs(localWrist.x) > 1.05 ||
      localWrist.y < -0.95 ||
      localWrist.y > 1.25
    ) {
      return null
    }
  }
  // El ve baş yüzeyleri ham iskeleti kullanıyor.
  h.update()
  vrm.scene.updateMatrixWorld(true)
  if (!surface) {
    surface = measure(vrm, local)
    surfaces.set(vrm, surface)
  }
  const { depth, hands } = surface
  if (!hands[side].size) return null

  // Avucu ve kapalı parmakları da yüzeyle karşılaştır.
  const p = new Vector3(), sample = new Vector3(), deepest = new Vector3()
  function penetration() {
    let max = 0
    for (const [mesh, indices] of hands[side]) {
      for (const i of indices) {
        mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld)
        project(sample.copy(p), local)
        const z = front(depth, sample)
        if (z <= 0 || sample.z < -0.15) continue
        const overlap = z - sample.z + 0.005
        if (overlap > max) {
          max = overlap
          deepest.copy(p)
        }
      }
    }
    return max * shoulderWidth
  }

  const push = penetration()
  if (!push) return null
  // Yüzdeki parmak temasını korumak için diğer parmaklar gömülüyorsa
  // eli temas ucu etrafında en fazla 18° döndür. Kalan farkı IK ile al.
  const position = pose?.position
  const onFace = position && ['chin', 'mouth', 'nose', 'forehead', 'leftCheek', 'rightCheek'].includes(position.anchor)
  const pivot = onFace && position.point.endsWith('Tip') && pointOffset(h, side, position.point)?.add(wrist)
  if (pivot) {
    const axis = deepest.sub(pivot).cross(forward)
    const radius = axis.length()
    if (radius > shoulderWidth * 0.1) {
      const turn = new Quaternion().setFromAxisAngle(axis.normalize(), Math.min(Math.PI / 10, push / radius))
      const rotation = hand.getWorldQuaternion(new Quaternion())
      const localRotation = () => hand.parent!.getWorldQuaternion(new Quaternion()).invert()
      hand.quaternion.copy(localRotation()).multiply(turn).multiply(rotation)
      const turned = wrist.clone().sub(pivot).applyQuaternion(turn).add(pivot)
      const result = solveArmIK(h, side, turned)
      h.update()
      vrm.scene.updateMatrixWorld(true)
      const remaining = penetration()
      if (!result.warning && remaining < push) {
        return solveArmIK(h, side, turned.addScaledVector(forward, remaining)).warning
      }
      // Dönüş başka bir parmağı daha derine itiyorsa başlangıç yönünü koru.
      hand.quaternion.copy(localRotation()).multiply(rotation)
    }
  }
  return solveArmIK(h, side, wrist.addScaledVector(forward, push)).warning
}
