import { findNodeAtLocation, parseTree, type ParseError } from 'jsonc-parser'
import { validateSign } from '../sign-validation.js'
import type { HandShape, Sign } from '../types'

type Preview = { sign: Sign, index: number }
type Draft = { filename: string, text: string, preview?: Preview }
const drafts = new Map<string, Draft>()

function selectError(input: HTMLTextAreaElement, offset: number, length: number) {
  input.focus()
  input.setSelectionRange(offset, offset + length)
  // Dar alanda aynı JSON satırı birkaç satıra sarılabilir. Metni bozmadan
  // hatadan önceki bölümün yüksekliğini aynı genişlikte ölç.
  const measure = input.cloneNode(false) as HTMLTextAreaElement
  measure.removeAttribute('id')
  measure.style.cssText = `position:absolute;visibility:hidden;border:0;overflow:hidden;
    width:${input.clientWidth}px;min-height:0;height:0`
  measure.value = input.value.slice(0, offset)
  input.after(measure)
  input.scrollTop = measure.scrollHeight - input.clientHeight / 2
  measure.remove()
}

// Kabul kararını JSON.parse ve CLI ile ortak doğrulayıcı verir.
// Kaynak ağacı yalnızca hatanın metindeki yerini bulmak için gerekir.
function errorPosition(text: string, message: string) {
  const syntax: ParseError[] = []
  let node = parseTree(text, syntax, { disallowComments: true })
  const pointer = message.split(' — ')[0]
  for (const part of pointer.split('/').slice(1)) {
    if (!node) break
    const key = node.type === 'array' ? Number(part) : part.replaceAll('~1', '/').replaceAll('~0', '~')
    node = findNodeAtLocation(node, [key])
  }
  const { offset, length } = syntax[0] ?? node ?? { offset: text.length, length: 0 }
  const lines = text.slice(0, offset).split(/\r\n?|\n/)
  return { offset, length, line: lines.length, column: lines.at(-1)!.length + 1 }
}

export function checkDraft(text: string, name: string, shapes: Record<string, HandShape>, previous?: Preview) {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    const errors = ['Geçersiz JSON. Tırnakları, virgülleri ve parantezleri kontrol edin.']
    return { preview: previous, errors, position: errorPosition(text, errors[0]) }
  }

  const { sign, errors } = validateSign(data, name, shapes)
  if (!sign) return { preview: previous, errors, position: errorPosition(text, errors[0]) }

  // İlk açılışta son pozu, düzenlerken değişen kareyi göster.
  let index = sign.keyframes.length - 1
  if (previous && previous.sign.keyframes.length === sign.keyframes.length) {
    index = previous.index
    sign.keyframes.forEach((frame, i) => {
      if (JSON.stringify(frame) !== JSON.stringify(previous.sign.keyframes[i])) index = i
    })
  }
  return { preview: { sign, index }, errors, position: undefined }
}

export function openEditor(
  filename: string, original: string, shapes: Record<string, HandShape>,
  onChange: (preview?: Preview) => void
) {
  const field = document.querySelector<HTMLFieldSetElement>('#editor')!
  const input = field.querySelector('textarea')!
  const openBtn = field.querySelector<HTMLButtonElement>('#open-json')!
  const fileInput = field.querySelector<HTMLInputElement>('#json-file')!
  const download = field.querySelector<HTMLButtonElement>('#download-json')!
  const reset = field.querySelector<HTMLButtonElement>('#reset-json')!
  const status = field.querySelector<HTMLElement>('#json-status')!
  const errors = field.querySelector<HTMLElement>('#json-errors')!
  const jump = field.querySelector<HTMLButtonElement>('#error-position')!
  const draft: Draft = drafts.get(filename) ?? { filename, text: original }
  drafts.set(filename, draft)
  input.value = draft.text
  field.disabled = false

  function update(mode: 'open' | 'edit' | 'replace') {
    field.querySelector('code')!.textContent = draft.filename
    draft.text = input.value
    const result = checkDraft(draft.text, draft.filename.slice(0, -5), shapes,
      mode === 'replace' ? undefined : draft.preview)
    const { position } = result
    const preview = result.preview ?? draft.preview
    reset.disabled = draft.filename === filename && draft.text === original
    download.disabled = !!position || !preview
    input.setAttribute('aria-invalid', String(!!position))
    errors.hidden = !position
    errors.textContent = result.errors.join('\n')
    jump.hidden = !position
    if (position) {
      jump.textContent = `Satır ${position.line}, sütun ${position.column}`
      jump.onclick = () => selectError(input, position.offset, position.length)
    }

    try {
      // Yazım hatasında mevcut pozu dondur. Avatar değiştiyse son geçerli
      // kareyi yeni iskelete uygula, hatalı metni düzenleme alanında tut.
      onChange(position && mode !== 'open' ? undefined : preview)
      draft.preview = preview
      status.textContent = position
        ? (preview ? 'Son geçerli poz korunuyor.' : 'Geçerli poz yok.')
        : `Geçerli · ${preview!.sign.keyframes.length} kare`
    } catch (error) {
      status.textContent = 'Poz uygulanamadı.'
      errors.textContent = error instanceof Error ? error.message : 'Avatarı kontrol edin.'
      errors.hidden = false
    }
  }

  input.oninput = () => update('edit')
  openBtn.onclick = () => fileInput.click()
  fileInput.onchange = async function readFile() {
    const file = fileInput.files?.[0]
    fileInput.value = ''
    if (!file) return
    const text = await file.text()
    if (fileInput.onchange !== readFile) return
    draft.filename = file.name.toLowerCase().endsWith('.json') ? file.name.normalize('NFC') : filename
    input.value = text
    update('replace')
  }
  download.onclick = () => {
    if (!draft.preview) return
    const blob = new Blob([input.value], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = draft.filename
    link.click()
    URL.revokeObjectURL(url)
  }
  reset.onclick = () => {
    draft.filename = filename
    input.value = original
    update('replace')
  }
  update('open')
}
