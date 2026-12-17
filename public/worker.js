import { httpStore, open, readTable, memoryFooterCache } from '@queria-io/fdl'

let store, version, rows, db
const stats = { metadata: 0, parquet: 0, ranges: 0, whole: 0 }
async function measuredFetch(url, init) {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(8000),
  })
  if (init.method !== 'HEAD' && response.ok) {
    const bytes = (await response.clone().arrayBuffer()).byteLength
    if (url.endsWith('.parquet')) {
      stats.parquet += bytes
      if (response.status === 206) stats.ranges++
      else stats.whole++
    } else stats.metadata += bytes
  }
  return response
}

const cache = memoryFooterCache()
const table = 'main.sections'
const columns = ['title', 'category']
function list(matches) {
  return { columns, values: matches.map((row) => [row.title, row.category]) }
}
async function query({ mode, category, sql, term }) {
  if (mode === 'filter') {
    const matches = await readTable(store, version, table, {
      columns,
      filter: { category },
      cache,
    })
    return list(matches)
  }
  rows ??= await readTable(store, version, table, { cache })
  if (mode === 'search') {
    const key = term.trim().toLowerCase()
    return list(
      rows.filter((row) =>
        (row.title + '\n' + row.body).toLowerCase().includes(key),
      ),
    )
  }
  if (!/^\s*(select|with)\b/i.test(sql)) throw Error('select')
  if (!db) {
    importScripts('/sql-wasm.js')
    const SQL = await self.initSqlJs()
    db = new SQL.Database()
    db.run('CREATE TABLE sections(title TEXT, category TEXT, body TEXT)')
    for (const row of rows)
      db.run('INSERT INTO sections VALUES (?,?,?)', [
        row.title,
        row.category,
        row.body,
      ])
    db.run('PRAGMA query_only=ON')
  }
  const stmt = db.prepare(sql)
  try {
    const values = []
    while (stmt.step()) {
      if (values.length === 500) throw Error('limit')
      values.push(stmt.get())
    }
    return { columns: stmt.getColumnNames(), values }
  } finally {
    stmt.free()
  }
}

// Serialize requests while the first read or WASM initialization is pending.
let queue = Promise.resolve()
self.onmessage = ({ data }) => {
  queue = queue
    .then(async () => {
      if (!version) {
        store = httpStore(data.root, { fetch: measuredFetch })
        version = await open(store, data.id)
      }
      const result = await query(data)
      postMessage({ ...result, stats, seq: data.seq })
    })
    .catch((error) =>
      postMessage({ error: error.message, stats, seq: data.seq }),
    )
}
