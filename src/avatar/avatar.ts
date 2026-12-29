import type { VRM } from '@pixiv/three-vrm'
import { LoadingManager } from 'three'
import type { HandShape, Keyframe } from '../types'
import { solveArmIK } from './arm-ik'
import { applyFace } from './face'
import { avoidFace } from './face-contact'
import { applyHand, measureFingertips } from './hand'
import emre from '../../avatar-tasarim/emre.vrm?url'
import zeynep from '../../avatar-tasarim/zeynep.vrm?url'

const models = { emre, zeynep, classic: `${import.meta.env.BASE_URL}avatar.vrm` }

export async function loadAvatar(name = 'classic', retry = false): Promise<VRM> {
  if (!Object.hasOwn(models, name)) throw new Error('Bilinmeyen avatar.')
  // Üretimde Emre ve Zeynep'in adresi içerikle değişir. avatar.vrm aynı adla değiştirilebilir.
  const versioned = import.meta.env.PROD && name !== 'classic'
  const response = await fetch(models[name as keyof typeof models], {
    cache: retry ? 'reload' : versioned ? 'default' : 'no-cache',
    headers: { Accept: 'model/gltf-binary, application/octet-stream' }
  })

  // Bazı statik sunucular eksik dosya yerine index.html döndürür.
  const html = response.headers.get('content-type')?.startsWith('text/html')
  if (response.status === 404 || (response.ok && html)) {
    throw new Error('Avatar dosyası bulunamadı.')
  }
  if (!response.ok) throw new Error(`Avatar yüklenemedi (HTTP ${response.status}).`)

  const [{ GLTFLoader }, { VRM, VRMLoaderPlugin, VRMUtils }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('@pixiv/three-vrm')
  ])

  // VRM içindeki gömülü kaynakları aç, ek dosya isteklerine izin verme.
  const manager = new LoadingManager()
  manager.setURLModifier(url => {
    if (url.startsWith('blob:') || url.startsWith('data:')) return url
    throw new Error('VRM harici bir kaynak içeriyor.')
  })
  const loader = new GLTFLoader(manager)
  loader.register(parser => new VRMLoaderPlugin(parser))

  const data = await response.arrayBuffer()
  const gltf = await loader.parseAsync(data, '').catch(cause => {
    throw new Error('Avatar dosyası geçersiz.', { cause })
  })
  const vrm = gltf.userData.vrm
  if (!(vrm instanceof VRM)) throw new Error('Dosya bir VRM modeli içermiyor.')

  VRMUtils.rotateVRM0(vrm)
  measureFingertips(vrm.humanoid, vrm.scene)
  return vrm
}

export function applyPose(vrm: VRM, frame: Keyframe, shapes: Record<string, HandShape>) {
  const warnings: string[] = []
  for (const side of ['right', 'left'] as const) {
    const hand = applyHand(vrm.humanoid, side, frame[side], shapes)
    if (hand.missingBones.length) warnings.push(`Eksik eklemler: ${hand.missingBones.join(', ')}.`)
    if (!hand.wristTarget) {
      const label = side === 'right' ? 'Sağ' : 'Sol'
      warnings.push(`${label} elde ${hand.point} hesaplanamadı.`)
      continue
    }
    const { warning } = solveArmIK(vrm.humanoid, side, hand.wristTarget)
    if (warning) warnings.push(warning)
    const contactWarning = avoidFace(vrm, side, frame[side])
    if (contactWarning) warnings.push(contactWarning)
  }
  const missing = applyFace(vrm.expressionManager, frame.face)
  if (missing.length) warnings.push(`Desteklenmeyen ifadeler: ${missing.join(', ')}.`)
  return warnings
}
