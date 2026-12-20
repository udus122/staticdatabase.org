// Exercise the production verifier against disposable copies of the build.
import { strict as assert } from 'node:assert'
import { spawnSync } from 'node:child_process'
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const root = mkdtempSync(join(tmpdir(), 'site-catalog-'))
function verify(expected) {
  const result = spawnSync(process.execPath, [resolve('verify-catalog.mjs')], {
    cwd: root,
    encoding: 'utf8',
  })
  if (!expected) assert.equal(result.status, 0, result.stderr)
  else {
    assert.equal(result.status, 1)
    assert.match(result.stderr, expected)
  }
}

try {
  for (const name of ['data', '.venv'])
    symlinkSync(resolve(name), join(root, name), 'dir')
  cpSync('dist', join(root, 'dist'), { recursive: true })
  verify()
  const file = 'dist/data/en/export/catalog.sqlite'
  for (const statement of [
    'DELETE FROM technologies',
    "UPDATE showcases SET title = 'stale'",
    "INSERT INTO showcase_technologies VALUES ('extra','extra')",
    'INSERT INTO showcase_technologies SELECT * FROM showcase_technologies LIMIT 1',
  ]) {
    const db = new DatabaseSync(join(root, file))
    try {
      db.exec(statement)
    } finally {
      db.close()
    }
    verify(/en SQLite /)
    cpSync(file, join(root, file))
  }
  cpSync(
    'dist/data/en/export/showcases.parquet',
    join(root, 'dist/data/ja/export/showcases.parquet'),
  )
  verify(/ja Parquet showcases/)
  cpSync(
    'dist/data/ja/export/showcases.parquet',
    join(root, 'dist/data/ja/export/showcases.parquet'),
  )
  const faq = join(root, 'dist/ja/faq/index.html')
  const id = readFileSync('dist/data/ja/refs/heads/main', 'utf8').trim()
  writeFileSync(faq, readFileSync(faq, 'utf8').replaceAll(id, 'stale'))
  verify(/ja\/faq\/index.html: expected FDL/)
  console.log('Catalog verification rejected all six invalid builds')
} finally {
  rmSync(root, { recursive: true, force: true })
}
