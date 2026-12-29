import './style.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { MToonMaterial, VRM } from '@pixiv/three-vrm'
import type { HandShape, Keyframe } from './types'
import { loadAvatar } from './avatar/avatar'
import { getAnchors } from './avatar/anchors'
import { createPlayer } from './player/player'
import { searchWords } from './player/catalog.js'

const words: string[] = JSON.parse(document.querySelector('#word-list')!.textContent!)
const pageSize = 5
const demo = words.slice(0, pageSize).join(' ')
const samples = [
  ['Sağ el hareketi', 'signs/test_hareket.json'],
  ['İki el hareketi', 'signs/test_iki_el.json'],
  ['Parmak ucu teması', 'signs/test_temas.json'],
  ['El şekilleri', 'handshapes.json']
] as const

const list = document.querySelector('#samples')!
const avatars = document.querySelectorAll<HTMLButtonElement>('#avatars button')
const pose = document.querySelector<HTMLSelectElement>('#pose')!
const playAll = document.querySelector<HTMLButtonElement>('#play-all')!
const wordList = document.querySelector<HTMLFieldSetElement>('#words')!
const search = document.querySelector<HTMLInputElement>('#search')!
const pages = document.querySelector<HTMLElement>('#pages')!
const [previous, nextPage] = pages.querySelectorAll('button')
const noResults = document.querySelector<HTMLElement>('#no-results')!
const developer = document.querySelector<HTMLDetailsElement>('#developer')!
const editor = document.querySelector<HTMLFieldSetElement>('#editor')!
const form = document.querySelector<HTMLFormElement>('#text-playback')!
const text = form.querySelector('textarea')!
const submit = form.querySelector('button')!
const currentSign = document.querySelector<HTMLElement>('#current-sign')!
const textWarnings = document.querySelector<HTMLElement>('#text-warnings')!
const warnings = document.querySelector<HTMLElement>('#warnings')!
const playback = document.querySelector<HTMLElement>('#playback')!
const toggle = playback.querySelector('button')!
const scrubber = playback.querySelector<HTMLInputElement>('#scrubber')!
const clock = playback.querySelector('span')!
const speedSelect = playback.querySelector<HTMLSelectElement>('#speed')!
const loopButton = playback.querySelector<HTMLButtonElement>('#loop')!
const cameraButtons = document.querySelectorAll<HTMLButtonElement>('.camera-presets button')
const framePicker = document.querySelector<HTMLElement>('#frame-picker')!
const labels = { ready: 'Oynat', playing: 'Duraklat', paused: 'Sürdür', finished: 'Tekrar oynat' }
const viewer = document.querySelector<HTMLElement>('#player')!
const expand = document.querySelector<HTMLButtonElement>('#expand')!

function setExpanded(expanded: boolean) {
  viewer.classList.toggle('expanded', expanded)
  expand.ariaLabel = expand.title = expanded ? 'Tam ekrandan çık' : 'Tam ekran'
}

expand.addEventListener('click', async () => {
  if (document.fullscreenElement === viewer) {
    await document.exitFullscreen()
  } else if (viewer.classList.contains('expanded')) {
    setExpanded(false)
  } else {
    // Gömülü tarayıcılar tam ekranı engellerse sahne sekmeyi kaplasın.
    try {
      await viewer.requestFullscreen()
    } catch {
      setExpanded(true)
    }
  }
})
document.addEventListener('fullscreenchange', () => setExpanded(document.fullscreenElement === viewer))
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !document.fullscreenElement && viewer.classList.contains('expanded')) {
    setExpanded(false)
    expand.focus()
  }
})

const firstSample = words.length ? `signs/${words[0]}.json` : ''
let lastSample = firstSample
let activeWord = ''
let results = words
let offset = 0

function wordTitle(name: string) {
  return name.charAt(0).toLocaleUpperCase('tr-TR') + name.slice(1).replaceAll('_', ' ')
}

function sampleName(path: string) {
  return path.slice('signs/'.length, -'.json'.length)
}

function sampleUrl(path: string) {
  return import.meta.env.BASE_URL + path.split('/').map(encodeURIComponent).join('/')
}

// Editör de yalnızca bu sayfayı, son seçimi ve sabit test örneklerini listeler.
function renderWords() {
  const visible = results.slice(offset, offset + pageSize)
  wordList.replaceChildren()
  const entries = new Map<string, string>()
  for (const [index, name] of visible.entries()) {
    const button = document.createElement('button')
    button.type = 'button'
    button.value = name
    button.dataset.number = String(offset + index + 1).padStart(2, '0')
    button.ariaLabel = button.textContent = wordTitle(name)
    button.setAttribute('aria-current', String(name === activeWord))
    wordList.append(button)
    entries.set(`signs/${name}.json`, wordTitle(name))
  }
  pages.hidden = results.length <= pageSize
  previous.disabled = offset === 0
  nextPage.disabled = offset + pageSize >= results.length
  pages.querySelector('span')!.textContent = `${offset + 1}–${offset + visible.length} / ${results.length}`
  showMessage(noResults, visible.length ? '' : words.length ? 'Eşleşen kelime yok.' : 'Henüz kelime eklenmedi.')

  const selected = pose.value
  if (lastSample) entries.set(lastSample, wordTitle(sampleName(lastSample)))
  for (const [title, path] of samples) entries.set(path, title)
  pose.options.length = 2
  list.replaceChildren()
  for (const [path, title] of entries) {
    if (path.startsWith('signs/')) pose.add(new Option(title, path))
    const item = document.createElement('li')
    const link = document.createElement('a')
    const filename = document.createElement('code')
    link.href = sampleUrl(path)
    filename.textContent = path.split('/').pop()!
    link.append(title, filename)
    item.append(link)
    list.append(item)
  }
  pose.value = selected
}

playAll.hidden = !demo
playAll.querySelector('span')!.textContent = `${words.length > pageSize ? 'İlk ' : ''}${Math.min(words.length, pageSize)} kelimeyi oynat`
renderWords()
search.addEventListener('input', () => {
  results = searchWords(words, search.value)
  offset = 0
  renderWords()
})
previous.addEventListener('click', () => {
  offset -= pageSize
  renderWords()
})
nextPage.addEventListener('click', () => {
  offset += pageSize
  renderWords()
})

const notice = document.querySelector<HTMLElement>('#notice')!
const status = notice.querySelector('[role="status"]')!
const recovery = notice.querySelector<HTMLElement>('#recovery')!

async function readSample(path: string, signal: AbortSignal) {
  const response = await fetch(sampleUrl(path), { signal })
  if (!response.ok) throw new Error(`${path} okunamadı.`)
  return response.text()
}

function showMessage(output: HTMLElement, message: string) {
  if (output.textContent === message) return
  output.textContent = message
  output.hidden = !message
}

type Step = { name: string, end: number }

function showWord(name: string, position = '') {
  const label = position + wordTitle(name)
  if (currentSign.textContent === label) return
  activeWord = name
  showMessage(currentSign, label)
  for (const button of wordList.querySelectorAll('button')) {
    button.setAttribute('aria-current', String(button.value === name))
  }
}

function showProgress(player: ReturnType<typeof createPlayer>, steps: Step[], frameEnds: number[] = []) {
  const label = labels[player.state]
  if (toggle.ariaLabel !== label) {
    toggle.ariaLabel = toggle.title = label
    toggle.dataset.state = player.state
  }
  scrubber.value = String(Math.round(player.time))
  const elapsed = (player.time / 1000).toFixed(2)
  const total = (player.duration / 1000).toFixed(2)
  clock.textContent = `${elapsed} / ${total} sn`.replaceAll('.', ',')
  showMessage(warnings, [...player.warnings].join(' '))
  if (steps.length) {
    const next = player.state === 'ready' ? -1 : steps.findIndex(step => player.time < step.end)
    const index = next === -1 ? steps.length - 1 : next
    showWord(steps[index].name, steps.length > 1 ? `${index + 1} / ${steps.length} · ` : '')
  }
  if (frameEnds.length) {
    const active = frameEnds.findIndex(end => player.time <= end + 1e-6)
    const current = active === -1 ? frameEnds.length - 1 : active
    for (const button of framePicker.querySelectorAll('button')) {
      button.ariaPressed = String(Number(button.value) === current)
    }
  }
}

// Üç yerel modelde de T pozunda manşetler bileği geçiyor. Yalnızca
// üst giysinin konumlarını kopyala, el ile paylaşılan tamponu değiştirme.
function shortenSleeves(geometry: THREE.BufferGeometry, distance: number) {
  if (!geometry.index) return
  const position = geometry.getAttribute('position').clone()
  for (const i of new Set(geometry.index.array)) {
    const x = position.getX(i)
    // Dirsekten manşete doğru kademeli olarak geri çek.
    const weight = THREE.MathUtils.smoothstep(Math.abs(x), 0.38, 0.63)
    position.setX(i, x - Math.sign(x) * weight * distance)
  }
  geometry.setAttribute('position', position)
}

function styleAvatar(model: VRM, name: string) {
  // public/avatar.vrm değiştirilebilir. Manşet ölçüleri paketle gelen modele ait.
  const classic = name === 'classic'
  if (classic && (model.meta.metaVersion !== '0' || model.meta.title !== 'HairSample_Male')) return
  model.scene.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return
    const base = Array.isArray(node.material) ? node.material[0] : node.material
    if (base.name === 'M00_006_01_Tops_01_CLOTH') {
      shortenSleeves(node.geometry, classic ? 0.09 : 0.07)
    }
    if (classic) return
    node.castShadow = !base.transparent
    node.receiveShadow = true
  })
  if (classic) return

  for (const item of model.materials ?? []) {
    if (!('isMToonMaterial' in item)) continue
    const material = item as MToonMaterial
    if (material.isOutline) {
      // Parmak aralarındaki koyu konturu incelt.
      if (material.name.includes('_SKIN')) {
        material.outlineWidthFactor *= 0.6
        material.outlineColorFactor.set(0x86452e)
      }
      continue
    }

    const shirt = material.name.includes('Tops')
    if (shirt) {
      material.color.set(name === 'emre' ? 0x354880 : 0x225977)
      material.shadeColorFactor.set(0x0d1031)
    }
    if (shirt || material.name.includes('Hair')) {
      material.parametricRimColorFactor.set(0x434f7e)
      material.parametricRimFresnelPowerFactor = 3
      material.shadingToonyFactor = 0
    } else if (material.name.endsWith('_SKIN')) {
      material.shadingToonyFactor = 0
      material.shadingShiftFactor = -0.18
      material.parametricRimColorFactor.set(0x845552)
    } else if (material.name.includes('FaceBrow')) {
      material.opacity = 0.84
    } else if (material.name.includes('EyeIris')) {
      material.color.set(0xffbd9c)
      material.shadeColorFactor.set(0xc69685)
    }
  }
}

function startPreview() {
  const canvas = document.querySelector('canvas')!
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  // Işık sabit. Yalnızca kamera değiştiğinde aynı gölge haritasını kullan.
  renderer.shadowMap.autoUpdate = false
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(21, 1, 0.01, 100)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.enablePan = false
  controls.minPolarAngle = Math.PI * 0.25
  controls.maxPolarAngle = Math.PI * 0.72
  const presetAngles: Record<string, number> = {
    front: 0,
    quarter: THREE.MathUtils.degToRad(36),
    right: -Math.PI / 2,
    left: Math.PI / 2
  }
  let cameraAngle = 0
  let cameraNeedsRender = false
  let framePending = false
  let poseChanged = false
  let physicsRemaining = 0

  function requestFrame() {
    if (framePending) return
    framePending = true
    requestAnimationFrame(renderFrame)
  }

  function refreshPose() {
    if (!framePending) timer.reset()
    poseChanged = true
    requestFrame()
  }

  function refreshCamera() {
    cameraNeedsRender = true
    requestFrame()
  }

  controls.addEventListener('change', refreshCamera)
  controls.addEventListener('start', () => {
    cameraButtons.forEach(button => { button.ariaPressed = 'false' })
  })

  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const light = new THREE.DirectionalLight(0xfff7ee, 2.5)
  light.position.set(-3, 5, 5)
  light.castShadow = true
  light.shadow.mapSize.set(coarsePointer ? 512 : 1024, coarsePointer ? 512 : 1024)
  Object.assign(light.shadow.camera, { left: -1, right: 1, bottom: -0.25, top: 1.9, near: 4, far: 10 })
  light.shadow.normalBias = 0.004
  light.shadow.radius = 5
  light.shadow.intensity = 0.66
  scene.add(light, new THREE.HemisphereLight(0xe6edff, 0xffe3f0, 1.05))

  const center = new THREE.Vector3(0, 1, 0)
  const size = new THREE.Vector3(2, 2, 0)
  function frameCamera() {
    // Sürüklemeden kalan ivmeyi yeni açıya taşımadan tüket.
    controls.enableDamping = false
    controls.update()
    controls.enableDamping = true
    const halfHeight = Math.max(size.y, size.x / camera.aspect) * 0.55
    const distance = size.z / 2 + halfHeight / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    controls.target.copy(center)
    controls.minDistance = distance * 0.45
    controls.maxDistance = distance * 2.2
    camera.position.set(
      center.x + Math.sin(cameraAngle) * distance,
      center.y,
      center.z + Math.cos(cameraAngle) * distance
    )
    camera.updateProjectionMatrix()
    controls.update()
  }
  let lastWidth = 0
  let lastHeight = 0
  let framedMode: 'full' | 'upper' | '' = ''
  function resize(forceFrame = false) {
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) return
    const sizeChanged = width !== lastWidth || height !== lastHeight
    lastWidth = width
    lastHeight = height
    // Küçük görüntüde parmakları pürüzsüz tut; mobilde 1,5×, masaüstünde en fazla 2× ve 4K çiz.
    const maxPixelRatio = coarsePointer ? 1.5 : 2
    const pixelRatio = THREE.MathUtils.clamp(window.devicePixelRatio, 1.5, maxPixelRatio)
    const ratio = Math.min(pixelRatio, Math.sqrt(3840 * 2160 / (width * height)))
    if (sizeChanged || ratio !== renderer.getPixelRatio()) {
      renderer.setDrawingBufferSize(width, height, ratio)
    } else if (!forceFrame) return
    camera.aspect = width / height
    if (sizeChanged || forceFrame) frameCamera()
    refreshCamera()
  }
  new ResizeObserver(() => resize()).observe(canvas)
  canvas.addEventListener('webglcontextlost', event => {
    // Mobil tarayıcı arka plandan dönünce WebGL bağlamını geri yükleyebilsin.
    event.preventDefault()
  })
  canvas.addEventListener('webglcontextrestored', refreshPose)

  cameraButtons.forEach(button => button.addEventListener('click', () => {
    cameraAngle = presetAngles[button.value] ?? 0
    cameraButtons.forEach(item => { item.ariaPressed = String(item === button) })
    frameCamera()
    refreshCamera()
  }))

  const timer = new THREE.Timer()
  timer.connect(document)
  const bounds = new THREE.Box3()
  let vrm: VRM | undefined
  let player: ReturnType<typeof createPlayer> | undefined
  let steps: Step[] = []
  let frameEnds: number[] = []
  let request: AbortController | undefined
  let submittedText = ''
  let handshapes: Record<string, HandShape> | undefined
  let speed = Number(speedSelect.value) || 1
  let looping = false

  speedSelect.addEventListener('change', () => {
    speed = Number(speedSelect.value) || 1
    timer.reset()
  })
  loopButton.addEventListener('click', () => {
    looping = !looping
    loopButton.ariaPressed = String(looping)
  })
  scrubber.addEventListener('input', () => {
    if (!player) return
    try {
      player.seek(Number(scrubber.value))
      refreshPose()
      showProgress(player, steps, frameEnds)
    } catch {
      showMessage(warnings, 'Zaman konumu uygulanamadı.')
    }
  })

  function renderFramePicker(ends: number[]) {
    frameEnds = ends
    framePicker.replaceChildren()
    framePicker.hidden = !developer.open || ends.length < 2
    if (framePicker.hidden) return
    for (const [index, end] of ends.entries()) {
      const button = document.createElement('button')
      button.type = 'button'
      button.value = String(index)
      button.textContent = `Kare ${index + 1}`
      button.title = `${(end / 1000).toFixed(2).replace('.', ',')} sn`
      button.ariaPressed = 'false'
      button.addEventListener('click', () => {
        if (!player) return
        player.pause()
        player.seek(end)
        refreshPose()
        showProgress(player, steps, frameEnds)
      })
      framePicker.append(button)
    }
  }

  function stopPlayback() {
    request?.abort()
    editor.disabled = true
    player = undefined
    steps = []
    frameEnds = []
    framePicker.hidden = true
    playback.hidden = true
    showWord('')
    showMessage(textWarnings, '')
    showMessage(warnings, '')
  }

  function resetPose(model: VRM) {
    model.humanoid.resetNormalizedPose()
    model.expressionManager?.resetValues()
    bounds.getCenter(center)
    bounds.getSize(size)
    framedMode = 'full'
    refreshPose()
  }

  toggle.addEventListener('click', () => {
    if (!player) return
    try {
      if (player.state === 'playing') player.pause()
      else if (player.state === 'paused') player.resume()
      else player.play()
      timer.reset()
      requestFrame()
      showProgress(player, steps, frameEnds)
    } catch {
      showMessage(warnings, 'Hareket oynatılamadı. İşaret ve el şekli dosyalarını kontrol edin.')
    }
  })

  function preparePlayer(
    model: VRM, frames: Keyframe[], shapes: Record<string, HandShape>, autoplay: boolean,
    index = frames.length - 1
  ) {
    const next = createPlayer(model, frames, shapes)
    let total = 0
    const ends = frames.map(frame => { total += frame.duration; return total })
    if (autoplay) {
      // Dar ekranlarda metin düzenlenirken avatar yukarıda kalabilir.
      viewer.scrollIntoView({ block: 'nearest' })
      next.play()
    } else {
      next.seek(ends[index])
    }
    // Yüzü ve iki eli birlikte görebilmek için üst gövdeyi kadraja al.
    const { points, shoulderWidth } = getAnchors(model.humanoid)
    center.copy(points.hips)
    center.y = (bounds.max.y + points.hips.y) / 2
    size.set(2.6 * shoulderWidth, bounds.max.y - points.hips.y, 0.4 * shoulderWidth)
    if (framedMode !== 'upper') {
      framedMode = 'upper'
      frameCamera()
    }
    player = next
    scrubber.max = String(player.duration)
    renderFramePicker(ends)
    playback.hidden = false
    timer.reset()
    refreshPose()
    showProgress(player, steps, frameEnds)
  }

  async function showPose(autoplay = false) {
    if (!vrm) return
    stopPlayback()
    const source = pose.value
    editor.hidden = !developer.open || !source
    if (developer.open) showMessage(currentSign, pose.selectedOptions[0]?.text ?? '')
    if (!source) {
      resetPose(vrm)
      resize(true)
      return
    }

    request = new AbortController()
    const { signal } = request
    if (source === 'text') showMessage(currentSign, 'İşaretler aranıyor…')
    try {
      if (!handshapes) {
        const data = JSON.parse(await readSample('handshapes.json', signal))
        if (signal.aborted) return
        handshapes = data.shapes as Record<string, HandShape>
      }
      const shapes = handshapes
      if (!developer.open) {
        const { resolveText, prepareSequence } = await import('./player/dictionary')
        const value = source === 'text' ? submittedText : sampleName(source)
        const entries = await resolveText(value, shapes, signal)
        if (signal.aborted) return
        const sequence = prepareSequence(entries)
        if (source === 'text') steps = sequence.steps
        showMessage(textWarnings, sequence.warnings)
        if (!sequence.frames.length) {
          showMessage(currentSign, 'Oynatılacak kayıt bulunamadı.')
          return
        }
        if (source !== 'text') showWord(value)
        preparePlayer(vrm, sequence.frames, shapes, autoplay)
        return
      }

      const raw = await readSample(source, signal)
      if (signal.aborted) return
      const { openEditor } = await import('./editor/editor')
      if (signal.aborted) return
      openEditor(source.split('/').pop()!, raw, shapes, preview => {
        if (!vrm || signal.aborted) return
        if (player?.state === 'playing') {
          player.pause()
          showProgress(player, steps, frameEnds)
        }
        if (preview) preparePlayer(vrm, preview.sign.keyframes, shapes, false, preview.index)
      })
    } catch {
      if (signal.aborted) return
      showMessage(currentSign, '')
      showMessage(warnings, 'Hareket hazırlanamadı. İşaret ve el şekli dosyalarını kontrol edin.')
      pose.value = ''
      resetPose(vrm)
    } finally {
      if (!signal.aborted) resize()
    }
  }

  pose.value = lastSample
  pose.addEventListener('change', () => {
    if (pose.value) lastSample = pose.value
    showPose()
  })
  function updatePresetState() {
    framePicker.hidden = !developer.open || frameEnds.length < 2
  }
  developer.addEventListener('toggle', () => {
    updatePresetState()
    // Kelime düğmesi paneli kapattıysa başlamış olan oynatmayı kesme.
    if (!developer.open && pose.value === 'text') return
    if (developer.open) pose.value = lastSample
    else if (!pose.value || pose.value.startsWith('signs/test_')) {
      lastSample = firstSample
      renderWords()
      pose.value = firstSample
    }
    showPose()
  })

  function playText(value: string) {
    if (!vrm) return
    developer.open = false
    submittedText = value
    pose.value = 'text'
    showPose(true)
  }

  wordList.addEventListener('click', event => {
    if (!(event.target instanceof HTMLButtonElement)) return
    lastSample = `signs/${event.target.value}.json`
    playText(event.target.value)
  })
  search.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) wordList.querySelector('button')?.click()
  })
  playAll.addEventListener('click', () => playText(demo))
  form.addEventListener('submit', event => {
    event.preventDefault()
    playText(text.value.trim())
  })

  async function showAvatar(choice: HTMLButtonElement, retry = false) {
    stopPlayback()
    pose.hidden = true
    playAll.disabled = wordList.disabled = submit.disabled = true
    notice.hidden = false
    recovery.hidden = true
    status.textContent = `${choice.textContent!.trim()} yükleniyor…`
    avatars.forEach(button => {
      button.disabled = true
      button.ariaPressed = String(button === choice)
    })
    try {
      if (vrm) {
        const { VRMUtils } = await import('@pixiv/three-vrm')
        scene.remove(vrm.scene)
        VRMUtils.deepDispose(vrm.scene)
        vrm = undefined
        if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true
        renderer.render(scene, camera)
      }
      const model = await loadAvatar(choice.value, retry)
      styleAvatar(model, choice.value)
      const classic = choice.value === 'classic'
      renderer.shadowMap.enabled = !classic
      renderer.shadowMap.needsUpdate = false
      // Klasik modelin kapüşon ipleri ilk yüklemede birkaç saniyede durulur.
      // Kullanıcının yüklediği farklı bir VRM sürekli animasyon içerebilir.
      physicsRemaining = !classic ? 0
        : model.meta.metaVersion === '0' && model.meta.title === 'HairSample_Male' ? 4 : Infinity
      bounds.setFromObject(model.scene)
      if (bounds.isEmpty()) throw new Error('Avatar dosyasında görüntülenecek bir model yok.')
      vrm = model
      scene.add(model.scene)
      resetPose(model)
      resize(true)
      notice.hidden = true
      pose.hidden = false
      playAll.disabled = wordList.disabled = submit.disabled = false
      timer.reset()
      showPose()
    } catch (error) {
      status.textContent = error instanceof Error && !(error instanceof TypeError)
        ? error.message
        : 'Avatar yüklenemedi.'
      recovery.hidden = false
    } finally {
      avatars.forEach(button => { button.disabled = false })
    }
  }

  avatars.forEach(button => button.addEventListener('click', () => {
    if (!vrm || button.ariaPressed !== 'true') showAvatar(button)
  }))
  recovery.querySelector('button')!.addEventListener('click', () => {
    showAvatar(document.querySelector<HTMLButtonElement>('#avatars [aria-pressed="true"]')!, true)
  })

  function renderFrame() {
    const damped = controls.update()
    framePending = false
    if (!vrm) return
    timer.update()
    const delta = timer.getDelta()
    if (player?.state === 'playing') {
      if (player.update(delta * 1000 * speed, looping)) poseChanged = true
      showProgress(player, steps, frameEnds)
    }
    // Son pozdan sonra saçın hareketini tamamlamasına izin ver.
    if (poseChanged && vrm.springBoneManager?.joints.size) {
      physicsRemaining = Math.max(physicsRemaining, 0.75)
    }
    if (poseChanged || physicsRemaining > 0) {
      vrm.update(delta)
      physicsRemaining = Math.max(0, physicsRemaining - delta)
      if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true
    }
    if (cameraNeedsRender || poseChanged || renderer.shadowMap.needsUpdate) renderer.render(scene, camera)
    cameraNeedsRender = false
    poseChanged = false
    if (damped || physicsRemaining > 0 || player?.state === 'playing') requestFrame()
  }
  showAvatar(avatars[0])
}

try {
  startPreview()
} catch {
  status.textContent = 'Önizleme başlatılamadı. WebGL 2 destekleyen bir tarayıcı kullanın.'
}
