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
const directory = {
  technologies: [
    'id',
    'name',
    'category',
    'url',
    'logo',
    'wasm',
    'description',
  ],
  showcases: ['id', 'title', 'description', 'url', 'publisher', 'kind'],
  showcase_technologies: ['showcase_id', 'technology_id'],
}
const tables = {}
async function getRows(name) {
  tables[name] ??= await readTable(store, version, 'main.' + name, { cache })
  return tables[name]
}
async function query({ mode, sql, term }) {
  if (mode === 'catalog') {
    await Promise.all(Object.keys(directory).map(getRows))
    return { tables }
  }
  rows ??= await getRows('sections')
  if (mode === 'search') {
    const key = term.trim().toLowerCase()
    const [tools, stories] = await Promise.all([
      getRows('technologies'),
      getRows('showcases'),
    ])
    const includes = (...fields) =>
      key && fields.join('\n').toLowerCase().includes(key)
    const guide = rows.filter((row) => includes(row.title, row.body))
    return {
      guideCount: guide.length,
      matches: [
        ...guide,
        ...tools
          .filter((t) => includes(t.name, t.description))
          .map((t) => ({
            title: t.name,
            body: t.description,
            source: 'Ecosystem',
            path: '../ecosystem/?tech=' + t.id,
          })),
        ...stories
          .filter((s) => includes(s.title, s.publisher, s.description))
          .map((s) => ({
            title: s.title,
            body: s.description,
            source: 'Showcase',
            path: '../showcase/?q=' + encodeURIComponent(s.title),
          })),
      ],
    }
  }
  if (!/^\s*(select|with)\b/i.test(sql)) throw Error('select')
  if (!db) {
    importScripts('/sql-wasm.js')
    const SQL = await self.initSqlJs()
    const schema = { sections: ['title', 'category', 'body'] }
    Object.assign(schema, directory)
    const local = new SQL.Database()
    for (const [name, columns] of Object.entries(schema)) {
      const records = await getRows(name)
      local.run(
        'CREATE TABLE ' +
          name +
          '(' +
          columns.map((c) => c + ' TEXT').join(',') +
          ')',
      )
      const insert = local.prepare(
        'INSERT INTO ' +
          name +
          ' VALUES (' +
          columns.map(() => '?').join(',') +
          ')',
      )
      for (const row of records) insert.run(columns.map((c) => row[c]))
      insert.free()
    }
    local.run('PRAGMA query_only=ON')
    db = local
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
