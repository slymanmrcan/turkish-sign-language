import { validateSign } from '../sign-validation.js'
import type { HandShape, Keyframe, Sign } from '../types'

type Lookup =
  | { kind: 'sign', sign: Sign }
  | { kind: 'invalid' | 'unavailable', name: string, message: string }

// Bir el şekli sözlüğüyle doğrulanan işaret başka bir sözlükte geçersiz olabilir.
const caches = new WeakMap<Record<string, HandShape>, Map<string, Sign>>()
const cacheLimit = 128

async function lookup(name: string, shapes: Record<string, HandShape>, signal?: AbortSignal): Promise<Lookup | null> {
  signal?.throwIfAborted()
  // Arama yalnızca signs/ altındaki tek bir dosyaya gidebilir.
  if (/[/\\\0]/u.test(name)) return null
  let cache = caches.get(shapes)
  if (!cache) {
    cache = new Map<string, Sign>()
    caches.set(shapes, cache)
  }
  const cached = cache.get(name)
  if (cached) {
    // En son kullanılan kayıt sonda kalır. Oynatıcı her kareyi nesne kimliğiyle izler.
    cache.delete(name)
    cache.set(name, cached)
    return { kind: 'sign', sign: structuredClone(cached) }
  }

  let data: unknown
  try {
    const path = `${import.meta.env.BASE_URL}signs/${encodeURIComponent(name)}.json`
    const response = await fetch(path, { signal, headers: { Accept: 'application/json' } })
    signal?.throwIfAborted()

    // Bazı statik sunucular eksik dosya yerine index.html döndürür.
    const html = response.headers.get('content-type')?.startsWith('text/html')
    if (response.status === 404 || (response.ok && html)) return null
    if (!response.ok) return { kind: 'unavailable', name, message: `HTTP ${response.status}` }
    data = await response.json()
  } catch (error) {
    signal?.throwIfAborted()
    if (error instanceof SyntaxError) return { kind: 'invalid', name, message: 'Geçersiz JSON.' }
    return { kind: 'unavailable', name, message: 'Dosya okunamadı.' }
  }

  signal?.throwIfAborted()
  const { sign, errors } = validateSign(data, name, shapes)
  if (!sign) return { kind: 'invalid', name, message: errors.join('\n') }
  cache.set(name, structuredClone(sign))
  if (cache.size > cacheLimit) cache.delete(cache.keys().next().value!)
  return { kind: 'sign', sign }
}

export async function resolveText(text: string, shapes: Record<string, HandShape>, signal?: AbortSignal) {
  const entries: (Lookup | { kind: 'missing', letter: string })[] = []
  const words = text.normalize('NFC').toLocaleLowerCase('tr-TR').match(/\S+/gu) ?? []
  for (const word of words) {
    const entry = await lookup(word, shapes, signal)
    if (entry) {
      entries.push(entry)
      continue
    }
    for (const letter of word) {
      const match = await lookup(`harf_${letter}`, shapes, signal)
      entries.push(match ?? { kind: 'missing', letter })
    }
  }
  signal?.throwIfAborted()
  return entries
}

const SPELL_READY_LEFT: Keyframe['left'] = {
  shape: 'rahat_sol',
  position: { anchor: 'chest', offset: [-0.42, -0.34, 0.56], point: 'wrist' },
  palm: [0.92, 0.39, 0],
  fingers: [-0.20, 0.47, 0.86]
}

const DOUBLE_LETTER_PULSE_MS = 140

function isLetterSign(name: string) {
  return name.startsWith('harf_')
}

function isRestingLeft(left: Keyframe['left']) {
  return left.shape === 'rahat_sol' && left.position.anchor === 'hips'
}

function hasTwoHandedFrame(sign: Sign) {
  return sign.keyframes.some(frame => !isRestingLeft(frame.left))
}

export function prepareSequence(entries: Awaited<ReturnType<typeof resolveText>>) {
  const frames: Keyframe[] = []
  const steps: { name: string, end: number }[] = []
  const warnings = new Set<string>()
  let end = 0

  // Ardışık harf serilerinde en az bir çift elli harf varsa tek elli harflerde
  // sol eli kalçaya indirmeyip göğüs ön-solunda yarım-hazır beklet.
  const keepLeftReady = new Array<boolean>(entries.length).fill(false)
  for (let i = 0; i < entries.length;) {
    const entry = entries[i]
    if (entry.kind !== 'sign' || !isLetterSign(entry.sign.name)) {
      i++
      continue
    }
    let j = i
    let anyTwoHanded = false
    while (j < entries.length) {
      const next = entries[j]
      if (next.kind !== 'sign' || !isLetterSign(next.sign.name)) break
      if (hasTwoHandedFrame(next.sign)) anyTwoHanded = true
      j++
    }
    if (anyTwoHanded && j - i > 1) {
      for (let k = i; k < j; k++) keepLeftReady[k] = true
    }
    i = j
  }

  let previousLetter: string | null = null
  for (const [index, entry] of entries.entries()) {
    if (entry.kind === 'sign') {
      const letter = isLetterSign(entry.sign.name)
      const signFrames = entry.sign.keyframes.map(frame => {
        if (!keepLeftReady[index] || !isRestingLeft(frame.left)) return frame
        return { ...frame, left: structuredClone(SPELL_READY_LEFT) }
      })

      // Yan yana aynı harf gelince (örn. "saat") kısa bir ayrım darbesi ekle.
      if (letter && previousLetter === entry.sign.name && signFrames.length > 0) {
        const first = signFrames[0]
        const pulseMs = Math.min(DOUBLE_LETTER_PULSE_MS, Math.max(80, Math.floor(first.duration * 0.4)))
        const pulse = structuredClone(first)
        pulse.duration = pulseMs
        pulse.right.position.offset = [
          first.right.position.offset[0] + 0.1,
          first.right.position.offset[1],
          first.right.position.offset[2] + 0.04
        ]
        signFrames[0] = { ...first, duration: first.duration - pulseMs }
        signFrames.unshift(pulse)
      }

      for (const frame of signFrames) {
        frames.push(frame)
        end += frame.duration
      }
      steps.push({ name: entry.sign.name, end })
      previousLetter = letter ? entry.sign.name : null
    } else if (entry.kind === 'missing') {
      warnings.add(`“${entry.letter}” harfi bulunamadı.`)
      previousLetter = null
    } else {
      const reason = entry.kind === 'invalid' ? 'Geçersiz kayıt' : 'Kayıt okunamadı'
      warnings.add(`${reason} (${entry.name}). ${entry.message}`)
      previousLetter = null
    }
  }
  return { frames, steps, warnings: [...warnings].join(' ') }
}
