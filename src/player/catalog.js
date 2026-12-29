// İlk sayfadaki tanıtım sırası korunur. Yeni sözcükler Türkçe alfabetik sırayla izler.
const pilot = ['merhaba', 'ben', 'sen', 'biz', 'siz']

/** @param {string[]} files */
export function catalogWords(files) {
  const names = new Set()
  for (const file of files) {
    if (!file.endsWith('.json')) continue
    const name = file.slice(0, -5).normalize('NFC')
    if (!name || /^(?:test_|harf_|\.)|[\s/\\\0]/u.test(name)) continue
    if (name === name.toLocaleLowerCase('tr-TR')) names.add(name)
  }
  const first = pilot.filter(name => names.has(name))
  for (const name of first) names.delete(name)
  return first.concat([...names].sort(new Intl.Collator('tr-TR').compare))
}

/**
 * @param {string[]} words
 * @param {string} input
 */
export function searchWords(words, input) {
  const query = input.trim().normalize('NFC').toLocaleLowerCase('tr-TR').replace(/\s+/gu, '_')
  if (!query) return words
  const matches = []
  const partial = []
  for (const word of words) {
    if (word === query) matches.unshift(word)
    else if (word.startsWith(query)) matches.push(word)
    else if (word.includes(query)) partial.push(word)
  }
  return matches.concat(partial)
}
