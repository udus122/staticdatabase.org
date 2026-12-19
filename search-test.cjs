const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const paper = require('./data/showcases/duckdb-wasm-vldb.json')

async function test(browser, lang) {
  const page = await browser.newPage()
  page.setDefaultTimeout(6000)
  const home = lang === 'ja' ? '/ja/' : '/'
  const base = 'http://127.0.0.1:' + (process.env.PORT || 8788) + home
  await page.goto(base + 'resources/')
  await page.locator('#cards li').first().waitFor()

  // Simulate a failed guide read after the directory has already loaded.
  const reads = []
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname
    if (path.endsWith('.parquet')) reads.push(path)
  })
  const guide = '**/sections/*.parquet'
  await page.route(guide, (route) => route.abort())
  const { failed, headings } = await page
    .locator('#site-data')
    .evaluate((el) => JSON.parse(el.textContent))
  // Guide sections include both homepage anchors and answers on the FAQ page.
  const sectionPaths = new Set(headings.map(([, path]) => path))
  await page.fill('#site-query', 'Parquet')
  await page
    .locator('#site-results [role=status]')
    .getByText(failed, { exact: true })
    .waitFor()
  await page.unroute(guide)

  // The retry must reuse the directory tables and keep the same order as the demo.
  async function search(input, panel, query) {
    await page.fill(input, query)
    const links = page.locator(panel + ' .hits a')
    await links.first().waitFor()
    return links.evaluateAll((items) =>
      items.map((a) => a.getAttribute('href')),
    )
  }
  const results = await search('#site-query', '#site-results', 'pArQuEt')
  assert(
    reads.length &&
      reads.every((path) =>
        path.startsWith('/data/' + lang + '/tables/main/sections/'),
      ),
  )
  const groups = results.map((href) => {
    const path = href.slice(home.length)
    if (path.startsWith('resources/?q=')) return 'resources'
    if (path.startsWith('ecosystem/?tech=')) return 'technologies'
    if (sectionPaths.has(path)) return 'sections'
    return 'pages'
  })
  assert(results.some((href) => href.startsWith(home + 'faq/#question-')))
  assert.deepEqual(
    groups.filter((g, i) => g !== groups[i - 1]),
    ['pages', 'sections', 'technologies', 'resources'],
  )

  const loaded = reads.length
  const publisher = await search(
    '#site-query',
    '#site-results',
    paper.publisher,
  )
  assert(
    publisher.includes(
      home + 'resources/?q=' + encodeURIComponent(paper.title[lang]),
    ),
  )
  assert.equal(reads.length, loaded)

  await page.goto(base + 'fdl/')
  assert.deepEqual(await search('#demo input', '#demo', 'Parquet'), results)
  await page.close()
  console.log(lang, results.length, 'search results verified')
}

;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
  })
  try {
    for (const lang of ['ja', 'en']) await test(browser, lang)
  } finally {
    await browser.close()
  }
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
