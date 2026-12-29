import { MathUtils } from 'three'
import type { Keyframe } from '../types'

export function createTimeline(keyframes: readonly Keyframe[]) {
  if (!keyframes.length) throw new Error('Zaman çizelgesi en az bir kare gerektirir.')

  let duration = 0
  const segments = keyframes.map((to, index) => {
    const start = duration
    duration += to.duration
    if (!Number.isFinite(duration) || duration <= start) {
      throw new Error(`keyframes/${index}/duration geçersiz.`)
    }
    // İlk geçiş, oynatma başlarken avatarın bulunduğu pozdan başlar.
    const from = index === 0 ? null : keyframes[index - 1]
    return { start, end: duration, from, to }
  })

  function sample(timeMs: number) {
    if (!Number.isFinite(timeMs)) throw new Error('Zaman sonlu bir sayı olmalı.')
    const time = MathUtils.clamp(timeMs, 0, duration)
    // Tam sınırda o anda ulaşılan hedefi döndür. Önceki çağrının konumunu tutma.
    const { start, end, from, to } = segments.find(segment => time <= segment.end)!
    const weight = MathUtils.smoothstep(time, start, end)
    return { from, to, weight, finished: time === duration }
  }

  return { duration, sample }
}
