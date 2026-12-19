export interface Snapshot<T> {
  readonly version: string
  read(key: string): Promise<T>
  stats(): { loads: number; hits: number; shared: number; failures: number; entries: number }
}
export function createSnapshot<T>(
  version: string,
  load: (version: string, key: string) => T | PromiseLike<T>,
  options?: { maxEntries?: number },
): Snapshot<T>

type Column<Row, Value> = {
  [K in keyof Row]-?: Row[K] extends Value ? K : never
}[keyof Row] & string

export function checkRows<Row extends object>(
  expected: readonly Row[],
  actual: readonly NoInfer<Row>[],
  options: { key: readonly Column<Row, string | number>[] },
): void

export interface SearchRow { id: string; values: string[] }
export function buildSearch<Row extends object>(
  rows: readonly Row[],
  options: { id: Column<Row, string>; fields: readonly Column<Row, string>[] },
): SearchRow[]
export function searchIds(index: readonly SearchRow[], query: string): string[]

export interface SearchHit { id: string; excerpt?: string }
export function openSearch(
  source: URL | readonly SearchRow[],
  options: { entries: readonly { id: string; text: string }[] },
): {
  find(query: string, options?: { excerpt?: { before: number; after: number } }): Promise<SearchHit[]>
  match(text: string, query: string): [number, number] | undefined
}

export function matchRows<Row>(
  rows: readonly Row[], query: string, text: (row: Row) => string,
): Row[]
