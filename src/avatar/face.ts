import type { VRMExpressionManager } from '@pixiv/three-vrm'
import type { Keyframe } from '../types'

export function applyFace(manager: VRMExpressionManager | undefined, face: Keyframe['face']) {
  if (!manager) return Object.keys(face)

  manager.resetValues()
  const expressions = manager.expressionMap
  const missing: string[] = []
  for (const [name, weight] of Object.entries(face)) {
    if (Object.hasOwn(expressions, name)) manager.setValue(name, weight)
    else missing.push(name)
  }
  return missing
}
