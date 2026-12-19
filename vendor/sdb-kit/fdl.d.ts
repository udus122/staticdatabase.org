export function writeFdl(
  tables: Record<string, readonly Record<string, string>[]>,
  options: {
    root: string
    python: string
    author: string
    message: string
    exports?: readonly ("sqlite" | "parquet")[]
  },
): { id: string }
