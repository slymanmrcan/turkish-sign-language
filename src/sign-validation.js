import Ajv2020 from 'ajv/dist/2020.js'
import schema from '../schemas/sign.schema.json' with { type: 'json' }

// Node.js doğrulama komutu ve tarayıcı aynı kuralları kullanır.
const ajv = new Ajv2020({ strict: true, allErrors: true, ownProperties: true })
/** @type {import('ajv').ValidateFunction<import('./types').Sign>} */
const checkSign = ajv.compile(schema)
/** @type {import('./types').Side[]} */
const sides = ['right', 'left']

// Sıfır vektörünü şema eler. Ölçekleme, çok kısa yönlerde de açıyı korur.
/** @param {number[]} vector */
function scaled(vector) {
  const scale = Math.max(...vector.map(Math.abs))
  return vector.map(value => value / scale)
}

/** @param {number[]} palm @param {number[]} fingers */
function parallel(palm, fingers) {
  const [x, y, z] = scaled(palm)
  const [a, b, c] = scaled(fingers)
  return Math.hypot(y * c - z * b, z * a - x * c, x * b - y * a) <= 8 * Number.EPSILON
}

/**
 * @param {unknown} data
 * @param {string} name
 * @param {Record<string, import('./types').HandShape>} [shapes]
 */
export function validateSign(data, name, shapes) {
  if (!checkSign(data)) {
    const errors = (checkSign.errors ?? []).map(error => {
      const path = error.instancePath
      if (error.keyword === 'not' && /\/(palm|fingers)$/.test(path)) {
        return `${path} — Yön sıfır vektörü olamaz.`
      }
      if (error.keyword === 'exclusiveMinimum' && path.endsWith('/duration')) {
        return `${path} — Süre sıfırdan büyük olmalı.`
      }
      return `${path} — ${error.message}`
    })
    return { sign: null, errors }
  }

  const errors = []
  if (data.name.normalize('NFC') !== name.normalize('NFC')) {
    errors.push('/name — İşaret adı dosya adıyla eşleşmiyor.')
  }
  for (const [index, frame] of data.keyframes.entries()) {
    for (const side of sides) {
      const path = `/keyframes/${index}/${side}`
      const hand = frame[side]
      if (shapes && !Object.hasOwn(shapes, hand.shape)) {
        errors.push(`${path}/shape — Tanımsız el şekli "${hand.shape}".`)
      }
      if (parallel(hand.palm, hand.fingers)) {
        errors.push(`${path}/fingers — palm ve fingers aynı veya zıt yönde olamaz.`)
      }
    }
  }
  return { sign: errors.length ? null : data, errors }
}
