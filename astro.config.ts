import { cpSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://staticdatabase.udus.dev',
  output: 'static',
  publicDir: './static',
  devToolbar: { enabled: false },
  vite: {
    plugins: [tailwindcss()],
    server: { watch: { ignored: ['**/static/data/**'] } },
  },
  integrations: [
    {
      name: 'fdl-snapshots',
      hooks: {
        // Astro may copy static/ before getStaticPaths generates the snapshots.
        'astro:build:done': ({ dir }) =>
          cpSync('static/data', new URL('data/', dir), { recursive: true }),
      },
    },
  ],
})
