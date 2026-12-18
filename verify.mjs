import { Miniflare } from 'miniflare'
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import assert from 'node:assert/strict'
import http from 'node:http'
import serve from 'serve-handler'
import { once } from 'node:events'

for (const name of ['cli', 'edge'])
  await build({
    entryPoints: [`examples/${name}.mjs`],
    bundle: true,
    format: 'esm',
    outfile: `dist/${name}.mjs`,
    platform: name === 'cli' ? 'node' : 'browser',
  })
const server = http.createServer((req, res) =>
  serve(req, res, { public: 'dist', directoryListing: false }),
)
server.listen(0, '127.0.0.1')
await once(server, 'listening')
try {
  for (const lang of ['en', 'ja']) {
    const html = readFileSync(
      lang === 'ja' ? 'dist/ja/fdl/index.html' : 'dist/fdl/index.html',
      'utf8',
    )
    const id = html.match(/id="demo" data-id="([^"]+)"/)[1]
    const root = `http://127.0.0.1:${server.address().port}/data/${lang}/`
    const cli = JSON.parse(
      (await promisify(execFile)(process.execPath, ['dist/cli.mjs', root, id]))
        .stdout,
    )
    const mf = new Miniflare({
      workers: [
        {
          name: 'demo',
          modules: true,
          scriptPath: 'dist/edge.mjs',
          compatibilityDate: '2026-01-01',
          bindings: { DATA_ROOT: root, SNAPSHOT: id },
          outboundService: async (request) => {
            if (!request.url.startsWith(root))
              throw Error('Unexpected data source')
            return fetch(request.url, {
              headers: request.headers,
              method: request.method,
            })
          },
        },
      ],
    })
    try {
      const response = await mf.dispatchFetch('http://local.test/')
      const edge = await response.json()
      assert.deepEqual(edge, cli)
      assert(cli.CDN > 0 && cli.Python > 0 && cli.SQL > 0)
      console.log(lang, cli, edge)
      writeFileSync(
        `dist/data/${lang}/verified.json`,
        JSON.stringify({ id, cli, edge }),
      )
    } finally {
      await mf.dispose()
    }
  }
} finally {
  server.close()
}
