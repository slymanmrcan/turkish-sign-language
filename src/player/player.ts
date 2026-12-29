import type { VRM, VRMHumanoid } from '@pixiv/three-vrm'
import { MathUtils, type Object3D, Quaternion, Vector3 } from 'three'
import { solveArmIK } from '../avatar/arm-ik'
import { applyPose } from '../avatar/avatar'
import { avoidFace } from '../avatar/face-contact'
import { pointOffset } from '../avatar/hand'
import type { HandPose, HandShape, Keyframe, Side } from '../types'
import { createTimeline } from './timeline'

function captureArm(humanoid: VRMHumanoid, side: Side, pose?: HandPose) {
  const bones = humanoid.normalizedHumanBones
  const hand = bones[`${side}Hand`].node
  const fingers = new Map<Object3D, Quaternion>()
  hand.traverse(node => {
    if (node !== hand) fingers.set(node, node.quaternion.clone())
  })

  const wrist = hand.getWorldPosition(new Vector3())
  const point = pose?.position.point
  const offset = point && pointOffset(humanoid, side, point)
  return {
    upper: bones[`${side}UpperArm`].node.quaternion.clone(),
    lower: bones[`${side}LowerArm`].node.quaternion.clone(),
    hand: hand.quaternion.clone(),
    rotation: hand.getWorldQuaternion(new Quaternion()),
    fingers, wrist, point: offset ? point : undefined,
    target: offset ? offset.add(wrist) : wrist
  }
}

type Arm = ReturnType<typeof captureArm>

function samePose(a: Keyframe, b: Keyframe) {
  return JSON.stringify([a.right, a.left, a.face]) === JSON.stringify([b.right, b.left, b.face])
}

function blendArm(humanoid: VRMHumanoid, side: Side, from: Arm, to: Arm, weight: number) {
  const bones = humanoid.normalizedHumanBones
  const upper = bones[`${side}UpperArm`].node
  const lower = bones[`${side}LowerArm`].node
  const hand = bones[`${side}Hand`].node
  for (const [node, rotation] of from.fingers) {
    node.quaternion.slerpQuaternions(rotation, to.fingers.get(node)!, weight)
  }

  // İlk duruşun dirseği IK çözümünden farklı olabilir. İlk geçişte kolu ve
  // bileği yerel eklem dönüşleriyle harmanlayarak ara karede bilek katlanmasını önle.
  upper.quaternion.slerpQuaternions(from.upper, to.upper, weight)
  lower.quaternion.slerpQuaternions(from.lower, to.lower, weight)
  if (!from.point || !to.point || weight === 0 || weight === 1) {
    hand.quaternion.slerpQuaternions(from.hand, to.hand, weight)
    return null
  }

  const rotation = from.rotation.clone().slerp(to.rotation, weight)
  hand.quaternion.copy(lower.getWorldQuaternion(new Quaternion()).invert()).multiply(rotation)

  // Aynı el noktası seçildiyse parmak bükülürken de o noktayı hedefte tut.
  // Temas noktası değiştiğinde iki çözülmüş bilek konumu arasında ilerle.
  const offset = from.point === to.point && pointOffset(humanoid, side, from.point)
  const wrist = offset
    ? from.target.clone().lerp(to.target, weight).sub(offset)
    : from.wrist.clone().lerp(to.wrist, weight)
  return solveArmIK(humanoid, side, wrist).warning
}

export function createPlayer(vrm: VRM, keyframes: readonly Keyframe[], shapes: Record<string, HandShape>) {
  const timeline = createTimeline(keyframes)
  const expressions = vrm.expressionManager?.expressions ?? []
  const warnings = new Set<string>()
  let state: 'ready' | 'playing' | 'paused' | 'finished' = 'ready'
  let time = 0
  let previous: ReturnType<typeof timeline.sample> | undefined
  let holding = false

  function capture(frame?: Keyframe) {
    return {
      right: captureArm(vrm.humanoid, 'right', frame?.right),
      left: captureArm(vrm.humanoid, 'left', frame?.left),
      face: expressions.map(expression => expression.weight)
    }
  }

  const poses = new Map<Keyframe | null, ReturnType<typeof capture>>()

  function render(from: Keyframe | null, to: Keyframe | null, weight: number) {
    const start = poses.get(from)!
    const end = poses.get(to)!
    for (const side of ['right', 'left'] as const) {
      const warning = blendArm(vrm.humanoid, side, start[side], end[side], weight)
      if (warning) warnings.add(warning)
      if (weight > 0 && weight < 1) {
        const contactWarning = avoidFace(vrm, side)
        if (contactWarning) warnings.add(contactWarning)
      }
    }
    expressions.forEach((expression, i) => {
      expression.weight = MathUtils.lerp(start.face[i], end.face[i], weight)
    })
  }

  function prepare() {
    warnings.clear()
    poses.set(null, capture())
    // Hedefleri bir kez çöz. Hazırlık sırasında hiçbir ara pozu ekrana çizme.
    try {
      for (const frame of keyframes) {
        for (const warning of applyPose(vrm, frame, shapes)) warnings.add(warning)
        poses.set(frame, capture(frame))
      }
    } finally {
      render(null, null, 0)
    }
  }

  function applyTime(nextTime: number) {
    time = MathUtils.clamp(nextTime, 0, timeline.duration)
    // Kesirli kare sürelerinin toplamı bitişi bir kare geciktirmesin.
    if (timeline.duration - time <= 1e-12 * timeline.duration) time = timeline.duration
    const sample = timeline.sample(time)
    // Bekleme aralığına girerken pozu uygula. Sonraki adımlarda yalnızca saat
    // ilerler. Tam hedefte geçiş IK'si yerine son çözümü yine uygula.
    if (previous?.to !== sample.to || previous.from !== sample.from) {
      holding = sample.from !== null && samePose(sample.from, sample.to)
    } else if (holding && previous.weight < 1 && sample.weight < 1) {
      return false
    }
    previous = sample
    render(sample.from, sample.to, sample.weight)
    return true
  }

  function play() {
    time = 0
    previous = undefined
    state = 'ready'
    prepare()
    state = 'playing'
  }

  function seek(targetMs: number) {
    if (!Number.isFinite(targetMs)) throw new Error('Geçersiz zaman konumu.')
    if (!poses.has(null)) prepare()
    previous = undefined
    applyTime(targetMs)
    if (state !== 'playing') state = time === timeline.duration ? 'finished' : 'paused'
  }

  return {
    play,
    seek,
    pause() {
      if (state === 'playing') state = 'paused'
    },
    resume() {
      if (state === 'paused') state = 'playing'
    },
    update(deltaMs: number, looping = false) {
      if (state !== 'playing') return false
      if (!Number.isFinite(deltaMs) || deltaMs < 0) throw new Error('Geçen süre geçersiz.')
      const nextTime = time + deltaMs
      const changed = applyTime(nextTime)
      if (time < timeline.duration) return changed
      if (!looping) {
        state = 'finished'
        return true
      }
      // Hedefler aynı. Yalnızca ilk geçişi son pozdan başlat.
      poses.set(null, capture())
      time = 0
      if (nextTime > timeline.duration) applyTime(nextTime % timeline.duration)
      return true
    },
    get state() { return state },
    get time() { return time },
    duration: timeline.duration,
    warnings
  }
}
