import { httpStore, openDatabase } from '@queria-io/fdl'

export async function query(root, id) {
  const db = await openDatabase(httpStore(root), id)
  const rows = await db.table('main.sections')
  return Object.fromEntries(
    ['CDN', 'Python', 'SQL'].map((term) => [
      term,
      rows.filter((row) =>
        (row.title + '\n' + row.body)
          .toLowerCase()
          .includes(term.toLowerCase()),
      ).length,
    ]),
  )
}
