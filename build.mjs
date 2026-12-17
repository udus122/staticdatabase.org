import { illustrate } from './benefits.mjs'
import { mkdirSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
import { marked } from 'marked'
mkdirSync('dist', { recursive: true })
for (const file of ['app.js', 'style.css'])
  copyFileSync('public/' + file, 'dist/' + file)
await build({
  entryPoints: ['public/worker.js'],
  bundle: true,
  minify: true,
  outfile: 'dist/worker.js',
  platform: 'browser',
})
for (const file of ['sql-wasm.js', 'sql-wasm.wasm'])
  copyFileSync('node_modules/sql.js/dist/' + file, 'dist/' + file)
copyFileSync('node_modules/sql.js/LICENSE', 'dist/LICENSE-sql.txt')
const read = (path) => readFileSync(path, 'utf8')
const licenses = ['@queria-io/fdl', 'hyparquet', 'fzstd'].map(
  (pkg) => pkg + '\n' + read('node_modules/' + pkg + '/LICENSE'),
)
writeFileSync('dist/LICENSE-reader.txt', licenses.join('\n'))
const template = read('index.html')
const original = JSON.parse(read('ui.en.json'))
for (const lang of ['en', 'ja']) {
  const dir = lang === 'en' ? 'dist' : 'dist/ja'
  mkdirSync(dir, { recursive: true })
  const ui = JSON.parse(read('ui.' + lang + '.json'))
  for (const key of Object.keys(original)) {
    if (!ui[key]) throw Error('Missing translation: ' + lang + '.' + key)
  }
  const source = read(lang === 'en' ? 'concept.md' : 'concept.ja.md')
  const sections = []
  let category, section
  for (const token of marked.lexer(source)) {
    if (token.type === 'heading' && token.depth === 2) {
      category = token.text === ui.why ? ui.principles : token.text
      section = null
    }
    if (token.type === 'heading' && token.depth === 3) {
      section = { title: token.text, category, body: '' }
      sections.push(section)
    }
    if (token.type === 'paragraph' && section) section.body += token.text + '\n'
  }
  for (const name of [ui.principles, ui.uses]) {
    if (!sections.some((s) => s.category === name))
      throw Error('Missing guide category: ' + name)
  }
  const vars = {
    ...ui,
    lang,
    messages: JSON.stringify(ui).replaceAll('<', '\\u003c'),
  }
  let headingIndex = 0
  let html = template
    .replaceAll(/{{(\w+)}}/g, (_, key) => vars[key])
    .replace('<!--guide-->', () =>
      illustrate(
        marked
          .parse(source)
          .replaceAll('<h3>', () => '<h3 id="section-' + ++headingIndex + '">')
          .replace(
            '<h2>' + ui.uses + '</h2>',
            '<h2 id="uses">' + ui.uses + '</h2>',
          ),
      ),
    )
  // The sample baseline omits the third benefit in both languages.
  const added = sections.filter((s) => s.category === ui.principles)[2]
  if (!added) throw Error('The version demo requires three benefits')
  const snapshots = {
    '1.0': sections.filter((s) => s !== added),
    1.1: sections,
  }
  const ids = JSON.parse(
    execFileSync('.venv/bin/python', ['build_data.py', lang], {
      input: JSON.stringify(snapshots),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'inherit'],
    }),
  )
  for (const [version, id] of Object.entries(ids)) {
    const counts = [ui.principles, ui.uses, ui.limits].map(
      (category) =>
        snapshots[version].filter((row) => row.category === category).length,
    )
    html = html.replace(
      'data-id="HASH-' + version + '"',
      'data-id="' + id + '" data-counts="' + counts.join(',') + '"',
    )
  }
  writeFileSync(dir + '/index.html', html)
}
