import { httpStore, open, readTable } from '@queria-io/fdl'

export async function query(root, id) {
  const store = httpStore(root)
  const snapshot = await open(store, id)
  const rows = await readTable(store, snapshot, 'main.sections')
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
