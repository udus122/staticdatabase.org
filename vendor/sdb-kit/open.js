const fold = text => text.normalize("NFKC").toLowerCase()

// Convert normalized offsets to UTF-16 positions in the original string.
function span(text, normalized, start, length) {
  if (text === normalized) return [start, start + length]
  let offset = 0, first
  for (const { segment, index } of new Intl.Segmenter().segment(text)) {
    offset += fold(segment).length
    if (offset > start) first ??= index
    if (offset >= start + length) return [first, index + segment.length]
  }
  return [0, text.length]
}

function match(text, query) {
  const term = fold(query.trim())
  if (!term) return
  const normalized = fold(text)
  const i = normalized.indexOf(term)
  if (i >= 0) return span(text, normalized, i, term.length)
}

function snippet({ text, normalized }, term, { before, after }) {
  const [start, end] = span(text, normalized, normalized.indexOf(term), term.length)
  const parts = new Intl.Segmenter().segment(text)
  const left = parts.containing(Math.max(0, start - before)).index
  const last = parts.containing(Math.min(text.length, end + after) - 1)
  const right = last.index + last.segment.length
  return (left ? "…" : "") + text.slice(left, right) + (right < text.length ? "…" : "")
}

export function openSearch(source, { entries }) {
  const labels = new Map()
  for (const { id, text } of entries) {
    if (typeof id !== "string" || !id.trim() || labels.has(id)) throw new Error("Invalid or duplicate entry ID")
    labels.set(id, fold(text))
  }
  async function read() {
    let rows = source
    if (!Array.isArray(source)) {
      const response = await fetch(source)
      if (!response.ok) throw new Error(`Search HTTP ${response.status}`)
      rows = await response.json()
    }
    const fields = new Map()
    if (!Array.isArray(rows) || rows.length !== labels.size) throw new Error("Search entry count mismatch")
    for (const { id, values } of rows) {
      if (!labels.has(id) || fields.has(id)) throw new Error("Search ID mismatch")
      if (!Array.isArray(values) || !values.length || values.some(v => typeof v !== "string")) {
        throw new Error("Invalid search fields")
      }
      fields.set(id, values.map(text => ({ text, normalized: fold(text) })))
    }
    return fields
  }
  let pending
  async function find(query, { excerpt } = {}) {
    const term = fold(query.trim())
    if (!term) return Array.from(labels.keys(), id => ({ id }))
    if (excerpt && ![excerpt.before, excerpt.after].every(n => Number.isSafeInteger(n) && n >= 0)) {
      throw new RangeError("Expected nonnegative excerpt lengths")
    }
    const fields = await (pending ??= read().catch(error => {
      pending = undefined
      throw error
    }))
    const hits = []
    for (const [id, label] of labels) {
      if (label.includes(term)) hits.push({ id })
      else {
        const field = fields.get(id).find(value => value.normalized.includes(term))
        if (field) hits.push(excerpt ? { id, excerpt: snippet(field, term, excerpt) } : { id })
      }
    }
    return hits
  }
  return { find, match }
}
