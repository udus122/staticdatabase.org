import { deepStrictEqual } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { openDatabase } from '@queria-io/fdl'
import { fileStore } from '@queria-io/fdl/node'

const keys = {
  technologies: ['id'],
  showcases: ['id'],
  showcase_technologies: ['showcase_id', 'technology_id'],
}

// Compare by identity, including both columns of each resource link.
function byKey(rows, key) {
  const index = new Map()
  for (const row of rows) {
    const id = JSON.stringify(key.map((column) => row[column]))
    if (index.has(id)) throw Error('Duplicate key ' + id)
    // node:sqlite returns rows with a null prototype.
    index.set(id, { ...row })
  }
  return index
}

// Build expectations from the source JSON independently of the generated files.
function entries(table) {
  return readdirSync('data/' + table)
    .filter((name) => name.endsWith('.json'))
    .map((name) =>
      JSON.parse(readFileSync('data/' + table + '/' + name, 'utf8')),
    )
}

const tools = entries('technologies')
const resources = entries('showcases')

function expected(lang) {
  return {
    technologies: tools.map((t) => ({
      id: t.id,
      name: t.name.trim(),
      category: t.category,
      url: t.url.trim(),
      logo: t.logo ?? '',
      wasm: t.wasm?.trim() ?? '',
      description: t.description[lang].trim(),
    })),
    showcases: resources.map((r) => ({
      id: r.id,
      title: r.title[lang].trim(),
      description: r.description[lang].trim(),
      publisher: r.publisher.trim(),
      kind: r.kind,
      url: lang === 'ja' && r.url === '/fdl/' ? '/ja/fdl/' : r.url.trim(),
    })),
    showcase_technologies: resources.flatMap((r) =>
      r.technologies.map((technology_id) => ({
        showcase_id: r.id,
        technology_id,
      })),
    ),
  }
}

function pageVersion(lang) {
  const root = lang === 'ja' ? 'dist/ja/' : 'dist/'
  let version
  for (const route of [
    'resources/',
    'ecosystem/',
    '',
    'architecture/',
    'architecture/types/',
    'sdb/',
    'faq/',
    'fdl/',
  ]) {
    const path = root + route + 'index.html'
    const html = readFileSync(path, 'utf8')
    const match = html.match(/<script[^>]*id="site-data"[^>]*>(.*?)<\/script>/s)
    const id = match && JSON.parse(match[1]).id
    if (typeof id !== 'string' || !id)
      throw Error(path + ': missing FDL version')
    if (version && id !== version)
      throw Error(path + ': expected FDL ' + version + ', got ' + id)
    version = id
  }
  return version
}

// Use the same Python environment as the catalog writer, without rebuilding anything.
function readParquet(dir) {
  return JSON.parse(
    execFileSync(
      '.venv/bin/python',
      [
        '-c',
        `
import duckdb, json, sys
from pathlib import Path
tables = {}
with duckdb.connect() as db:
    for name in sys.argv[2:]:
        rows = db.read_parquet(str(Path(sys.argv[1]) / (name + '.parquet')))
        tables[name] = [dict(zip(rows.columns, row)) for row in rows.fetchall()]
print(json.dumps(tables))
`,
        dir,
        ...Object.keys(keys),
      ],
      { encoding: 'utf8' },
    ),
  )
}

for (const lang of ['en', 'ja']) {
  const version = pageVersion(lang)
  const dir = 'dist/data/' + lang
  const db = await openDatabase(fileStore(dir), version)
  const want = expected(lang)
  const parquet = readParquet(dir + '/export')
  const sqlite = new DatabaseSync(dir + '/export/catalog.sqlite', {
    readOnly: true,
  })
  try {
    for (const [table, key] of Object.entries(keys)) {
      const readers = {
        FDL: () => db.table('main.' + table),
        SQLite: () => sqlite.prepare('SELECT * FROM ' + table).all(),
        Parquet: () => parquet[table],
      }
      for (const [format, read] of Object.entries(readers)) {
        try {
          deepStrictEqual(byKey(await read(), key), byKey(want[table], key))
        } catch (cause) {
          throw Error([lang, format, table, cause.message].join(' '), { cause })
        }
      }
    }
  } finally {
    sqlite.close()
  }
  console.log(lang, version, 'catalog verified (FDL, SQLite, Parquet)')
}
