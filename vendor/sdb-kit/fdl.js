import { execFileSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const writer = fileURLToPath(new URL("./write_fdl.py", import.meta.url))

export function writeFdl(tables, { root, python, author, message, exports = [] }) {
  if (![root, python, author, message].every(value => typeof value === "string" && value.trim())) {
    throw new TypeError("Expected root, python, author and message")
  }
  if (!Array.isArray(exports) || exports.some(name => !["sqlite", "parquet"].includes(name))) {
    throw new TypeError("Expected sqlite or parquet exports")
  }
  const input = JSON.stringify(tables, (_, value) => {
    if (value === undefined) throw new TypeError("Undefined table value")
    return value
  })
  const result = execFileSync(python, [writer, root, author, message, ...exports], {
    input, encoding: "utf8", stdio: ["pipe", "pipe", "inherit"],
  })
  return JSON.parse(result)
}
