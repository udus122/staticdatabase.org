// One language and one immutable FDL version per page. Keep the reader lazy.
export const config = JSON.parse(document.querySelector('#site-data').textContent)
let connection
async function connect() {
  const { httpStore, openDatabase } = await import('@queria-io/fdl')
  const root = new URL('/data/' + document.documentElement.lang + '/', location.origin)
  return openDatabase(
    httpStore(root.href, {
      fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(8000) }),
    }),
    config.id,
  )
}

export async function tables(...names) {
  connection ??= connect().catch((error) => {
    connection = undefined
    throw error
  })
  const db = await connection
  return db.tables(names)
}
