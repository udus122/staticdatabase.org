import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'

export function GET() {
  const reader = createRequire(import.meta.resolve('@queria-io/fdl'))
  const notices = ['@queria-io/fdl', 'hyparquet', 'fzstd'].map((pkg) => {
    const license = resolve(dirname(reader.resolve(pkg)), '../LICENSE')
    return `${pkg}\n${readFileSync(license, 'utf8')}`
  })
  return new Response(notices.join('\n'))
}
