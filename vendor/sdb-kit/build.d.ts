import type { buildSearch } from "./index.js"

export function writeSearch<Row extends object>(
  rows: readonly Row[],
  options: Parameters<typeof buildSearch<Row>>[1] & { dir: string },
): Promise<{ path: string }>
