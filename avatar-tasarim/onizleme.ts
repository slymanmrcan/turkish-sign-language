import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm'
import { applyPose } from '../src/avatar/avatar'
import { measureFingertips } from '../src/avatar/hand'
import { createPlayer } from '../src/player/player'

const canvas = document.querySelector('canvas')!
const message = document.querySelector('p')!
const choices = document.querySelectorAll<HTMLButtonElement>('header button')
const zoom = document.querySelector<HTMLButtonElement>('#zoom')!
const sample = document.querySelector<HTMLSelectElement>('#sample')!
const speed = document.querySelector<HTMLSelectElement>('#speed')!
const play = document.querySelector<HTMLButtonElement>('#play')!
const progress = document.querySelector('progress')!
const time = document.querySelector('output')!

async function loadModel(name: string) {
  const response = await fetch(`./${name}.vrm`)
  if (!response.ok) throw new Error('Model okunamadı.')
  const manager = new THREE.LoadingManager()
  manager.setURLModifier(url => {
    if (url.startsWith('blob:') || url.startsWith('data:')) return url
    throw new Error('Harici kaynak içeren model açılamaz.')
  })
  const loader = new GLTFLoader(manager)
  loader.register(parser => new VRMLoaderPlugin(parser))
  const model = await loader.parseAsync(await response.arrayBuffer(), '')
  const vrm = model.userData.vrm
  if (!(vrm instanceof VRM)) throw new Error('VRM yüklenemedi.')
  VRMUtils.rotateVRM0(vrm)
  measureFingertips(vrm.humanoid, vrm.scene)
  return vrm
}

function preview() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 10)
  const light = new THREE.DirectionalLight(0xfff7f1, 1.9)
  light.position.set(-2, 4, 4)
  scene.add(light, new THREE.HemisphereLight(0xffffff, 0xf1eeff, 1.45))
  let model: VRM | undefined
  let player: ReturnType<typeof createPlayer> | undefined
  let last = 0
  let request = 0

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) return
    const portrait = zoom.ariaPressed === 'true'
    const aspect = width / height
    const size = Math.max(portrait ? 0.42 : 0.84, (portrait ? 0.38 : 0.72) / aspect)
    camera.top = size / 2
    camera.right = camera.top * aspect
    camera.bottom = -camera.top
    camera.left = -camera.right
    camera.position.set(0, portrait ? 1.63 : 1.43, 3)
    camera.updateProjectionMatrix()
    renderer.setDrawingBufferSize(width, height, Math.min(devicePixelRatio, 2))
    renderer.render(scene, camera)
  }
  new ResizeObserver(resize).observe(canvas)
  zoom.onclick = () => {
    zoom.ariaPressed = String(zoom.ariaPressed !== 'true')
    zoom.querySelector('span')!.textContent = zoom.ariaPressed === 'true' ? 'Elleri göster' : 'Yüze yaklaş'
    resize()
  }

  function draw() {
    if (!player || !model) return
    model.update(0)
    renderer.render(scene, camera)
    const playing = player.state === 'playing'
    play.classList.toggle('playing', playing)
    play.ariaLabel = playing ? 'Duraklat' : player.state === 'paused' ? 'Sürdür' : 'Oynat'
    progress.value = player.time
    time.value = (player.time / 1000).toFixed(2).replace('.', ',') + ' sn'
    message.textContent = [...player.warnings].join(' ')
  }

  function tick(now: number) {
    if (player?.state !== 'playing') return
    player.update(Math.max(0, now - last) * Number(speed.value))
    last = now
    draw()
    if (player.state === 'playing') request = requestAnimationFrame(tick)
  }

  play.onclick = () => {
    if (!player) return
    cancelAnimationFrame(request)
    if (player.state === 'playing') player.pause()
    else {
      if (player.state === 'paused') player.resume()
      else player.play()
      last = performance.now()
      request = requestAnimationFrame(tick)
    }
    draw()
  }

  async function show(choice: HTMLButtonElement) {
    cancelAnimationFrame(request)
    player = undefined
    play.disabled = sample.disabled = true
    choices.forEach(button => { button.disabled = true })
    message.textContent = 'Yükleniyor…'
    try {
      if (!model || choice.ariaPressed !== 'true') {
        const next = await loadModel(choice.value)
        if (model) {
          scene.remove(model.scene)
          VRMUtils.deepDispose(model.scene)
        }
        model = next
        scene.add(model.scene)
        choices.forEach(button => { button.ariaPressed = String(button === choice) })
      }
      const [sign, hands] = await Promise.all([
        fetch(`/signs/${sample.value}.json`).then(r => r.json()),
        fetch('/handshapes.json').then(r => r.json())
      ])
      player = createPlayer(model, sign.keyframes, hands.shapes)
      for (const warning of applyPose(model, sign.keyframes.at(-1), hands.shapes)) player.warnings.add(warning)
      progress.max = player.duration
      draw()
      play.disabled = false
    } catch {
      player = undefined
      message.textContent = 'Önizleme açılamadı. Avatarı tekrar seçin.'
    } finally {
      sample.disabled = false
      choices.forEach(button => { button.disabled = false })
    }
  }
  choices.forEach(button => { button.onclick = () => show(button) })
  sample.onchange = () => show([...choices].find(button => button.ariaPressed === 'true')!)
  show(choices[0])
}

try {
  preview()
} catch {
  message.textContent = 'Önizleme için WebGL 2 destekli bir tarayıcı gerekiyor.'
}
