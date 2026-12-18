import { loadCatalog } from './catalog.mjs'
import { buildDirectory, featured } from './directory.mjs'
import { illustrate } from './benefits.mjs'
import {
  cpSync,
  mkdirSync,
  copyFileSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
import { marked } from 'marked'
mkdirSync('dist', { recursive: true })
copyFileSync('CONTRIBUTING.md', 'dist/CONTRIBUTING.md')
cpSync('public/logos', 'dist/logos', { recursive: true })
for (const file of ['app.js', 'site-search.js', 'demo.js', 'style.css', 'directory.js', 'directory.css'])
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
const detailTemplate = read('fdl.html')
const original = JSON.parse(read('ui.en.json'))
for (const lang of ['en', 'ja']) {
  const dir = lang === 'en' ? 'dist' : 'dist/ja'
  mkdirSync(dir, { recursive: true })
  const ui = JSON.parse(read('ui.' + lang + '.json'))
  for (const key of Object.keys(original)) {
    if (!ui[key]) throw Error('Missing translation: ' + lang + '.' + key)
  }
  const guide = read(lang === 'en' ? 'concept.md' : 'concept.ja.md')
  const start = guide.search(/^## /m)
  if (start <= 0) throw Error('Missing definition or guide heading in ' + lang)
  const catalog = loadCatalog(lang)
  const intro = featured(marked.parse(guide.slice(0, start).trim()), catalog)
    .replace('<h3>', '<figure class="components" aria-labelledby="components-title"><h3 id="components-title">')
    .replace(/<li><strong>(.*?)<\/strong> (.*?)<ul>/g,
      '<li><strong>$1</strong><span>$2</span><ul>') + '</figure>'
  const source = guide.slice(start)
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
    if (token.type === 'paragraph' && section && !token.text.startsWith('['))
      section.body += token.text + '\n'
  }
  for (const name of [ui.principles, ui.uses, ui.faq, ui.limits]) {
    if (!sections.some((s) => s.category === name))
      throw Error('Missing guide category: ' + name)
  }
  const vars = {
    ...ui,
    intro,
    lang,
    home: lang === 'ja' ? '/ja/' : '/',
    messages: JSON.stringify({
      ...ui,
      headings: sections.map((s, i) => [s.title, 'section-' + (i + 1)]),
    }).replaceAll('<', '\\u003c'),
  }
  vars.siteFooter = read('footer.html').replaceAll(/{{(\w+)}}/g, (_, key) => vars[key])
  let headingIndex = 0
  const [beforeLimits, limits] = source.split('\n## ' + ui.limits + '\n')
  if (!limits) throw Error('Missing limitations')
  const [beforeFaq, questions] = beforeLimits.split('\n## ' + ui.faq + '\n')
  if (!questions) throw Error('Missing FAQ')
  const render = (markdown) =>
    marked
      .parse(markdown)
      .replaceAll('<h3>', () => '<h3 id="section-' + ++headingIndex + '">')
  const [why, uses] = beforeFaq.split('\n## ' + ui.uses + '\n')
  const icons = [
    '<path d="M12 15V3m-5 5 5-5 5 5M3 14v5a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/>',
    '<path d="M3 4v5h5M3 9a9 9 0 1 1 .5 7M12 7v5l3 2"/>',
    '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M6 6.5h.1M9 6.5h.1M14 16l3 3"/><circle cx="12" cy="14" r="3"/>',
    '<path d="M7 18H6a5 5 0 0 1-1-9.9A7 7 0 0 1 18.5 9a4.5 4.5 0 0 1-.5 9h-2M13 9l-4 6h5l-4 7"/>',
  ]
  let n = 0
  // Allocate heading IDs in Markdown order to preserve search result links.
  const benefits = illustrate(render(why))
  const guideHtml =
    '<section id="uses"><h2>' +
    ui.uses +
    '</h2>' +
    '<div class="cases">' +
    render(uses).replace(
      /(<h3 [^>]+>.*?<\/h3>)\s*(<p>.*?<\/p>)/gs,
      (_, heading, body) =>
        '<div><svg aria-hidden="true" viewBox="0 0 24 24">' +
        icons[n++] +
        '</svg>' +
        heading +
        body +
        '</div>',
    ) +
    '</div></section>' +
    '<section id="guide">' +
    benefits +
    '</section>'
  const samples = []
  const examples = read(
    lang === 'ja' ? 'examples/guide.ja.md' : 'examples/guide.md',
  )
  for (const part of examples.split(/^### /m).slice(1)) {
    const [title, ...body] = part.split('\n')
    const code = body.findIndex((line) => line.startsWith('```'))
    if (code < 0) continue
    samples.push(
      '<details><summary>' +
        title +
        '</summary>' +
        marked.parse(body.slice(code).join('\n')) +
        '</details>',
    )
  }
  if (samples.length !== 3) throw Error('Expected three code samples')
  const answers = render(questions).replace(
    /(<h3 [^>]+>.*?<\/h3>)\s*(<p>.*?<\/p>)/gs,
    '<details><summary>$1</summary>$2</details>',
  )
  const limitsHtml = render(limits).replace(
    /(<h3 [^>]+>.*?<\/h3>)\s*(<p>.*?<\/p>)/gs,
    '<div>$1$2</div>',
  )
  const renderHome = () => template
    .replaceAll(/{{(\w+)}}/g, (_, key) => vars[key])
    .replace('<!--guide-->', () => guideHtml)
    .replace(
      '<!--limits-->',
      () =>
        '<section id="limits"><h2>' +
        ui.limits +
        '</h2>' +
        limitsHtml +
        '</section>',
    )
    .replace(
      '<!--faq-->',
      () =>
        '<section id="faq"><h2>' + ui.faq + '</h2>' + answers + '</section>',
    )
  const id = JSON.parse(
    execFileSync('.venv/bin/python', ['build_data.py', lang], {
      input: JSON.stringify({sections, ...catalog}),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'inherit'],
    }),
  )
  const searchLabel = lang === 'ja' ? 'サイト内検索' : 'Search site'
  const searchData = JSON.stringify({
    id, home: vars.home, loading: ui.loading, empty: ui.empty, failed: ui.failed,
    headings: sections.map((s, i) => [s.title, 'section-' + (i + 1)]),
    definition: ui.definition, intro: guide.split('###')[0].replaceAll('\\', '').trim(),
  }).replaceAll('<', '\\u003c')
  vars.siteSearch = `<div class="site-search" role="search">
    <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
    <input id="site-query" type="search" autocomplete="off" aria-label="${searchLabel}" placeholder="${searchLabel}" aria-controls="site-results">
    <div id="site-results" hidden><div role="status"></div><div class="hits"></div></div>
    <script type="application/json" id="site-data">${searchData}</script>
    <script type="module" src="/site-search.js"></script>
  </div>`
  const html = renderHome()
  buildDirectory(dir, vars, id)
  mkdirSync(dir + '/fdl', { recursive: true })
  writeFileSync(
    dir + '/fdl/index.html',
    detailTemplate
      .replaceAll(/{{(\w+)}}/g, (_, key) => vars[key])
      .replace('<!--samples-->', () =>
        samples.join('').replace('SNAPSHOT_ID', id),
      )
      .replace('data-id="HASH"', `data-id="${id}"`),
  )
  writeFileSync(dir + '/index.html', html)
}
