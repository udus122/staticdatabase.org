function nonblank(value) {
  return typeof value === "string" && value.trim() !== ""
}

function readText(row, column, position) {
  const value = row != null && Object.hasOwn(row, column) ? row[column] : undefined
  if (typeof value !== "string") {
    throw new TypeError(`Row ${position}: expected a string in column "${column}"`)
  }
  return value
}

export function buildSearch(rows, { id, fields }) {
  if (!Array.isArray(rows)) throw new TypeError("Expected an array of rows")
  if (!nonblank(id)) throw new TypeError("Expected an ID column name")
  if (!Array.isArray(fields) || !fields.length || !Array.from(fields).every(nonblank)) {
    throw new TypeError("Expected a nonempty list of search columns")
  }
  if (new Set(fields).size !== fields.length) throw new Error("Duplicate search column")

  const seen = new Set()
  return Array.from(rows, (row, i) => {
    const key = readText(row, id, i + 1)
    if (!nonblank(key)) throw new Error(`Row ${i + 1}: empty ID in "${id}"`)
    if (seen.has(key)) throw new Error(`Row ${i + 1}: duplicate ID in "${id}"`)
    seen.add(key)
    return { id: key, values: fields.map(field => readText(row, field, i + 1)) }
  })
}

export function searchIds(index, query) {
  const term = query.trim().toLowerCase()
  if (!term) return []
  return index
    .filter(row => row.values.some(value => value.toLowerCase().includes(term)))
    .map(row => row.id)
}

// Keep original rows and ordering, even when titles or URLs repeat.
export function matchRows(rows, query, text) {
  const term = query.trim().toLowerCase()
  return term ? rows.filter(row => text(row).toLowerCase().includes(term)) : rows.slice()
}
