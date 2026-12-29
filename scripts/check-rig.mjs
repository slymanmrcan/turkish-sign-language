import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'vite'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm'
import { Ray, SkinnedMesh, Vector3 } from 'three'

// Node.js ortamında GLTFLoader'ın doku URL çözümlemesi için gerekli.
globalThis.self ??= globalThis

const MODELS = [
  'avatar-tasarim/emre.vrm',
  'avatar-tasarim/zeynep.vrm',
  'public/avatar.vrm'
]
const CHECK_POINTS = ['wrist', 'palmCenter', 'thumbTip', 'indexTip', 'middleTip', 'littleTip']
const TORSO_BONES = ['hips', 'spine', 'chest', 'upperChest', 'leftShoulder', 'rightShoulder']
const STEP_MS = 10
const MAX_ORTHO_DEVIATION_DEG = 20
const MAX_WRIST_BEND_DEG = 95
const MAX_TORSO_PENETRATION_MM = 12
const TORSO_GRID_RES = 96
const TORSO_X_MIN = -0.8
const TORSO_X_SPAN = 1.6
const TORSO_Y_MIN = -1.2
const TORSO_Y_SPAN = 2.0

function parseArgs(argv) {
  let includeTests = false
  let onlyWarnings = false
  const names = []
  for (const arg of argv) {
    if (arg === '--all') includeTests = true
    else if (arg === '--only-warnings') onlyWarnings = true
    else names.push(arg.replace(/\.json$/, '').normalize('NFC'))
  }
  return { includeTests, onlyWarnings, names }
}

function selectFiles({ includeTests, names }) {
  const all = readdirSync('public/signs')
    .filter(file => file.endsWith('.json'))
    .sort((a, b) => a.localeCompare(b, 'tr'))
  if (!names.length) {
    return all.filter(file => includeTests || !file.startsWith('test_'))
  }
  const byName = new Map(all.map(file => [file.slice(0, -5).normalize('NFC'), file]))
  const selected = []
  for (const name of names) {
    const file = byName.get(name)
    if (!file) {
      console.error(`İşaret dosyası bulunamadı: public/signs/${name}.json`)
      process.exitCode = 1
      continue
    }
    selected.push(file)
  }
  return selected
}

function usesBothHands(sign) {
  return sign.keyframes.some(frame => frame.left.shape !== 'rahat_sol')
}

function checkOrthogonality(sign) {
  const warnings = []
  for (const [i, frame] of sign.keyframes.entries()) {
    for (const side of ['right', 'left']) {
      const { palm, fingers } = frame[side]
      const lp = Math.hypot(palm[0], palm[1], palm[2])
      const lf = Math.hypot(fingers[0], fingers[1], fingers[2])
      if (!lp || !lf) continue
      const dot = (palm[0] * fingers[0] + palm[1] * fingers[1] + palm[2] * fingers[2]) / (lp * lf)
      const angle = Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI
      const dev = Math.abs(angle - 90)
      if (dev > MAX_ORTHO_DEVIATION_DEG) {
        const arm = side === 'right' ? 'sağ' : 'sol'
        warnings.push(`Kare ${i + 1} (${arm}): palm/fingers diklik sapması ${dev.toFixed(1)}° (açı ${angle.toFixed(1)}°).`)
      }
    }
  }
  return warnings
}

function measureWristBendDeg(humanoid, side) {
  const bones = humanoid.normalizedHumanBones
  const elbowNode = bones[`${side}LowerArm`]?.node
  const wristNode = bones[`${side}Hand`]?.node
  const middleNode = bones[`${side}MiddleProximal`]?.node
  if (!elbowNode || !wristNode || !middleNode) return null
  const elbow = elbowNode.getWorldPosition(new Vector3())
  const wrist = wristNode.getWorldPosition(new Vector3())
  const middle = middleNode.getWorldPosition(new Vector3())
  const forearm = wrist.clone().sub(elbow)
  const hand = middle.clone().sub(wrist)
  if (!forearm.lengthSq() || !hand.lengthSq()) return null
  return forearm.normalize().angleTo(hand.normalize()) * 180 / Math.PI
}

function measureTorsoSurface(vrm, body) {
  const invLocal = body.basis.clone()
    .setPosition(body.points.chest)
    .scale(new Vector3().setScalar(body.shoulderWidth))
    .invert()

  const torsoBones = new Set()
  for (const name of TORSO_BONES) {
    const raw = vrm.humanoid.rawHumanBones[name]?.node
    if (raw) torsoBones.add(raw)
  }

  const depth = new Float32Array(TORSO_GRID_RES * TORSO_GRID_RES)
  const project = p => {
    p.applyMatrix4(invLocal)
    p.x = ((p.x - TORSO_X_MIN) / TORSO_X_SPAN) * TORSO_GRID_RES
    p.y = ((p.y - TORSO_Y_MIN) / TORSO_Y_SPAN) * TORSO_GRID_RES
    return p
  }
  const ray = new Ray(new Vector3(), new Vector3(0, 0, -1))
  const hit = new Vector3()

  vrm.scene.traverse(mesh => {
    if (!(mesh instanceof SkinnedMesh)) return
    const { index, attributes } = mesh.geometry
    const { skinIndex, skinWeight } = attributes
    const bones = mesh.skeleton.bones
    if (!bones.some(b => torsoBones.has(b))) return
    const verts = new Map()
    const count = index?.count ?? skinIndex.count
    const vertex = i => (index ? index.getX(i) : i)
    const seen = new Set()
    for (let n = 0; n < count; n++) {
      const i = vertex(n)
      if (seen.has(i)) continue
      seen.add(i)
      let joint = 0
      for (let j = 1; j < skinWeight.itemSize; j++) {
        if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, joint)) joint = j
      }
      if (torsoBones.has(bones[skinIndex.getComponent(i, joint)])) {
        const p = mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld)
        verts.set(i, project(p))
      }
    }
    if (!verts.size) return
    for (let i = 0; i + 2 < count; i += 3) {
      const a = verts.get(vertex(i))
      const b = verts.get(vertex(i + 1))
      const c = verts.get(vertex(i + 2))
      if (!a || !b || !c || Math.max(a.z, b.z, c.z) <= 0) continue
      const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)))
      const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y)))
      const x1 = Math.min(TORSO_GRID_RES - 1, Math.floor(Math.max(a.x, b.x, c.x)))
      const y1 = Math.min(TORSO_GRID_RES - 1, Math.floor(Math.max(a.y, b.y, c.y)))
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          ray.origin.set(x, y, 2)
          if (!ray.intersectTriangle(a, b, c, false, hit)) continue
          const k = y * TORSO_GRID_RES + x
          if (hit.z > depth[k]) depth[k] = hit.z
        }
      }
    }
  })

  return function sampleTorsoDepth(bx, by) {
    const gx = ((bx - TORSO_X_MIN) / TORSO_X_SPAN) * TORSO_GRID_RES
    const gy = ((by - TORSO_Y_MIN) / TORSO_Y_SPAN) * TORSO_GRID_RES
    const x = Math.floor(gx)
    const y = Math.floor(gy)
    if (x < 0 || x >= TORSO_GRID_RES - 1 || y < 0 || y >= TORSO_GRID_RES - 1) return 0
    const k = y * TORSO_GRID_RES + x
    const dx = gx - x
    const dy = gy - y
    const lower = depth[k] * (1 - dx) + depth[k + 1] * dx
    const upper = depth[k + TORSO_GRID_RES] * (1 - dx) + depth[k + TORSO_GRID_RES + 1] * dx
    return lower * (1 - dy) + upper * dy
  }
}

async function loadVrm(file) {
  const origWarn = console.warn
  const origError = console.error
  const suppressed = msg =>
    typeof msg === 'string' && (msg.includes('GLTFLoader') || msg.includes('GLTFMToonMaterialParamsAssignHelper'))
  console.warn = (...args) => { if (!suppressed(args[0])) origWarn(...args) }
  console.error = (...args) => { if (!suppressed(args[0])) origError(...args) }
  try {
    const buffer = readFileSync(file)
    const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
    const loader = new GLTFLoader()
    loader.register(parser => new VRMLoaderPlugin(parser))
    const gltf = await loader.parseAsync(arrayBuffer, '')
    const vrm = gltf.userData.vrm
    VRMUtils.rotateVRM0(vrm)
    vrm.scene.updateMatrixWorld(true)
    return vrm
  } finally {
    console.warn = origWarn
    console.error = origError
  }
}

const options = parseArgs(process.argv.slice(2))
const files = selectFiles(options)
if (!files.length) {
  if (!process.exitCode) console.log('Kontrol edilecek işaret bulunamadı.')
  process.exit(process.exitCode ?? 0)
}

const availableModels = []
for (const model of MODELS) {
  if (existsSync(model)) availableModels.push(model)
  else console.warn(`Atlandı (dosya yok): ${model}`)
}
if (!availableModels.length) {
  console.warn('Yerel VRM modeli bulunamadı; iskelet kontrolü açık bırakıldı.')
  process.exit(0)
}

const { shapes } = JSON.parse(readFileSync('public/handshapes.json', 'utf8'))
const signs = files.map(file => ({
  file,
  data: JSON.parse(readFileSync(`public/signs/${file}`, 'utf8'))
}))

const vite = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})

let totalWarnings = 0
const counts = { ortho: 0, wrist: 0, torso: 0, ik: 0 }
try {
  const { createPlayer } = await vite.ssrLoadModule('/src/player/player.ts')
  const { applyPose } = await vite.ssrLoadModule('/src/avatar/avatar.ts')
  const { getAnchors } = await vite.ssrLoadModule('/src/avatar/anchors.ts')
  const { measureFingertips, pointOffset } = await vite.ssrLoadModule('/src/avatar/hand.ts')

  const orthoBySign = new Map(signs.map(({ data }) => [data.name, checkOrthogonality(data)]))

  for (const modelFile of availableModels) {
    const vrm = await loadVrm(modelFile)
    measureFingertips(vrm.humanoid, vrm.scene)
    const body = getAnchors(vrm.humanoid)
    const sampleTorsoDepth = measureTorsoSurface(vrm, body)
    const chest = body.points.chest
    const invBasis = body.basis.clone().transpose()
    const toBody = world => world.clone().sub(chest).applyMatrix4(invBasis).divideScalar(body.shoulderWidth)

    console.log(`\n=== ${modelFile} ===`)
    for (const { data: sign } of signs) {
      const twoHanded = usesBothHands(sign)
      const warnings = new Set()
      let maxWristBend = 0
      let maxTorsoPenMm = 0

      // 1. Statik palm/fingers diklik kontrolü
      for (const msg of orthoBySign.get(sign.name) ?? []) {
        warnings.add(msg)
        counts.ortho++
      }

      // 2. Hedef karelerde bilek kırılması ve gerçek gövde yüzey kesişmesi kontrolü
      for (const [kfIndex, frame] of sign.keyframes.entries()) {
        vrm.humanoid.resetNormalizedPose()
        vrm.humanoid.update()
        applyPose(vrm, frame, shapes)
        vrm.humanoid.update()

        for (const side of ['right', 'left']) {
          const active = side === 'right' || frame.left.shape !== 'rahat_sol'
          if (!active) continue
          const arm = side === 'right' ? 'sağ' : 'sol'

          const wristBend = measureWristBendDeg(vrm.humanoid, side)
          if (wristBend !== null) {
            maxWristBend = Math.max(maxWristBend, wristBend)
            if (wristBend > MAX_WRIST_BEND_DEG) {
              warnings.add(`Kare ${kfIndex + 1} (${arm}): bilek bükülmesi ${wristBend.toFixed(1)}° (>${MAX_WRIST_BEND_DEG}°).`)
              counts.wrist++
            }
          }

          const wrist = vrm.humanoid.normalizedHumanBones[`${side}Hand`].node.getWorldPosition(new Vector3())
          let frameMaxPen = 0
          let frameDeepestPoint = ''
          for (const point of CHECK_POINTS) {
            const offset = pointOffset(vrm.humanoid, side, point)
            if (!offset) continue
            const local = toBody(wrist.clone().add(offset))
            const surfaceZ = sampleTorsoDepth(local.x, local.y)
            if (surfaceZ > 0 && local.z > -0.15) {
              const penMm = (surfaceZ - local.z) * body.shoulderWidth * 1000
              if (penMm > frameMaxPen) {
                frameMaxPen = penMm
                frameDeepestPoint = point
              }
            }
          }
          maxTorsoPenMm = Math.max(maxTorsoPenMm, frameMaxPen)
          if (frameMaxPen > MAX_TORSO_PENETRATION_MM) {
            warnings.add(`Kare ${kfIndex + 1} (${arm}): gövde yüzeyine ${frameMaxPen.toFixed(1)} mm gömülme (${frameDeepestPoint}).`)
            counts.torso++
          }
        }
      }

      // 3. 10 ms adımlı oynatma simülasyonu (IK erişim, eksik kemik, minFrontZ, minHandGap)
      vrm.humanoid.resetNormalizedPose()
      vrm.humanoid.update()
      const player = createPlayer(vrm, sign.keyframes, shapes)
      player.play()
      let minFrontZ = Infinity
      let minHandGap = Infinity

      for (let elapsed = 0; elapsed <= player.duration + STEP_MS; elapsed += STEP_MS) {
        player.update(STEP_MS)
        vrm.humanoid.update()
        for (const msg of player.warnings) {
          if (!warnings.has(msg)) counts.ik++
          warnings.add(msg)
        }

        const handPoints = { right: [], left: [] }
        for (const side of ['right', 'left']) {
          const wrist = vrm.humanoid.normalizedHumanBones[`${side}Hand`].node.getWorldPosition(new Vector3())
          for (const point of CHECK_POINTS) {
            const offset = pointOffset(vrm.humanoid, side, point)
            if (!offset) continue
            const local = toBody(wrist.clone().add(offset))
            handPoints[side].push(local)
            if ((side === 'right' || twoHanded) && Math.abs(local.x) < 0.55 && local.y > -0.75 && local.y < 0.75) {
              minFrontZ = Math.min(minFrontZ, local.z)
            }
          }
        }
        if (twoHanded) {
          for (const r of handPoints.right) {
            for (const l of handPoints.left) {
              minHandGap = Math.min(minHandGap, r.distanceTo(l))
            }
          }
        }
      }

      const zText = Number.isFinite(minFrontZ) ? minFrontZ.toFixed(3) : 'dışta'
      const gapText = twoHanded && Number.isFinite(minHandGap) ? ` minHandGap=${minHandGap.toFixed(3)}` : ''
      const wristText = ` wrist=${maxWristBend.toFixed(0)}°`
      const torsoText = maxTorsoPenMm > 0 ? ` torsoIn=${maxTorsoPenMm.toFixed(1)}mm` : ''
      const status = warnings.size ? `UYARI(${warnings.size})` : 'OK'
      if (!options.onlyWarnings || warnings.size) {
        console.log(`  ${sign.name.padEnd(14)} ${String(player.duration).padStart(4)}ms  ${status.padEnd(9)} minFrontZ=${zText}${gapText}${wristText}${torsoText}`)
        for (const msg of warnings) console.error(`    ! ${msg}`)
      }
      totalWarnings += warnings.size
    }
  }
} finally {
  await vite.close()
}

if (totalWarnings > 0) {
  console.error(`\nToplam ${totalWarnings} uyarı bulundu (diklik: ${counts.ortho}, bilek: ${counts.wrist}, gövde: ${counts.torso}, IK/diğer: ${counts.ik}).`)
  process.exitCode = 1
} else if (!process.exitCode) {
  console.log(`\n${signs.length} işaret, ${availableModels.length} yerel VRM modelinde 10 ms adımla uyarısız geçti.`)
}
