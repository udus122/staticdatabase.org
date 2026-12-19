import { createHash, randomUUID } from "node:crypto"
import { mkdir, rename, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildSearch } from "./search.js"

export async function writeSearch(rows, { dir, id, fields }) {
  const data = JSON.stringify(buildSearch(rows, { id, fields }))
  const path = createHash("sha256").update(data).digest("hex") + ".json"
  await mkdir(dir, { recursive: true })
  const tmp = join(dir, randomUUID() + ".tmp")
  try {
    await writeFile(tmp, data)
    await rename(tmp, join(dir, path))
  } finally {
    await rm(tmp, { force: true })
  }
  return { path }
}
