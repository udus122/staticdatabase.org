// Map, Set and Date would otherwise compare equal to an empty object.
function validateJSON(value, path, parents) {
  if (value === null || typeof value === "string" || typeof value === "boolean" ||
      Number.isFinite(value)) return
  if (typeof value !== "object") throw new TypeError(`Invalid JSON value at ${path}`)
  const proto = Object.getPrototypeOf(value)
  const array = Array.isArray(value)
  if (!array && proto !== Object.prototype && proto !== null) {
    throw new TypeError(`Expected JSON object at ${path}`)
  }
  if (parents.has(value)) throw new TypeError(`Cyclic value at ${path}`)
  parents.add(value)
  const keys = Object.keys(value)
  if (array && (keys.length !== value.length || keys.some((k, i) => k !== String(i)))) {
    throw new TypeError(`Invalid JSON array at ${path}`)
  }
  for (const k of keys) validateJSON(value[k], `${path}.${k}`, parents)
  parents.delete(value)
}

function equal(a, b) {
  if (a === b) return true
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length &&
    keys.every(k => Object.hasOwn(b, k) && equal(a[k], b[k]))
}

function indexRows(rows, key, side) {
  if (!Array.isArray(rows)) throw new TypeError(`${side} must be an array`)
  const index = new Map()
  for (const [i, row] of rows.entries()) {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      throw new TypeError(`${side}[${i}] must be a row`)
    }
    const values = key.map(column => {
      if (!Object.hasOwn(row, column)) throw new Error(`${side}[${i}] missing key column ${column}`)
      const value = row[column]
      if (typeof value !== "string" && !Number.isFinite(value)) {
        throw new TypeError(`${side}[${i}] invalid key column ${column}`)
      }
      return value
    })
    // JSON tuples preserve value types and do not need a delimiter convention.
    validateJSON(row, `${side}[${i}]`, new Set())
    const id = JSON.stringify(values)
    if (index.has(id)) throw new Error(`Duplicate ${side} key (${key})=${id}`)
    index.set(id, row)
  }
  return index
}

// Compare JSON rows by key. Row order is ignored, array order within a field is not.
export function checkRows(expected, actual, { key }) {
  if (!Array.isArray(key) || key.length === 0 || new Set(key).size !== key.length ||
      !Array.from(key).every(k => typeof k === "string" && k.length > 0)) {
    throw new TypeError("key must contain distinct column names")
  }
  const wanted = indexRows(expected, key, "expected")
  const found = indexRows(actual, key, "actual")
  for (const [id, row] of wanted) {
    const other = found.get(id)
    if (!other) throw new Error(`Missing row (${key})=${id}`)
    for (const column of new Set([...Object.keys(row), ...Object.keys(other)])) {
      if (!Object.hasOwn(row, column) || !Object.hasOwn(other, column) ||
          !equal(row[column], other[column])) {
        throw new Error(`Column ${column} differs at (${key})=${id}`)
      }
    }
    found.delete(id)
  }
  if (found.size) throw new Error(`Unexpected row (${key})=${found.keys().next().value}`)
}
