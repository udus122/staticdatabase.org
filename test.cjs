const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')

async function test(browser, lang) {
  const page = await browser.newPage({
    viewport: { width: 1013, height: 1100 },
  })
  page.setDefaultTimeout(4000)
  const requests = []
  page.on('response', (r) =>
    requests.push([new URL(r.url()).pathname, r.status()]),
  )
  page.on('pageerror', (err) => console.error(err))
  const ja = lang === 'ja'
  const url =
    'http://127.0.0.1:' + (process.env.PORT || 8788) + (ja ? '/ja/' : '/')
  await page.goto(url)
  try {
    const query = page.locator('#demo-query')
    const results = page.locator('#demo .hits a')
    assert.equal(
      await page.locator('.hero h1').innerText(),
      'No database server.\nQuery anywhere.',
    )
    assert.equal(
      await page
        .locator(
          '.hero + section#what + article > #uses:first-child + #guide + #limits',
        )
        .count(),
      1,
    )
    assert.equal(
      await page.locator('#what h2').innerText(),
      ja ? '静的データベースとは？' : 'What is a static database?',
    )
    assert.deepEqual(
      await page.locator('.components > ul > li > strong').allTextContents(),
      ['Open Data Formats', 'Object Storage', 'Embedded Engines & Readers'],
    )
    const engines = page.locator('.components > ul > li:last-child > ul > li')
    assert.deepEqual(
      await page
        .locator('.components > ul > li > ul')
        .evaluateAll((lists) => lists.map((list) => list.children.length)),
      [4, 4, 4],
    )
    assert.deepEqual(await engines.first().locator('a').allTextContents(), [
      ' DuckDB',
      '(Wasm)',
    ])
    assert.equal(await page.locator('#what > p').count(), 1)
    const marks = page.locator('#what li a[href^="https://"] img')
    assert.equal(await marks.count(), 12)
    assert(
      await marks.evaluateAll((images) =>
        images.every((img) => img.complete && img.naturalWidth > 0),
      ),
    )
    assert.match(
      await page.locator('.hero p').innerText(),
      ja
        ? /DB サーバーを運用せずに.*共有し、\n好きな環境でクエリを実行/
        : /Share a database without running a database server.*environment of your choice/,
    )
    assert.match(
      await page.locator('#what > p').innerText(),
      ja
        ? /データや検索インデックスを静的ファイルとして公開し、組み込み型クエリエンジンから直接利用する/s
        : /data and optional search indexes as static files that embedded query engines read directly/s,
    )
    assert.equal(await page.locator('#uses > h2 + .cases').count(), 1)
    assert.equal(await page.locator('.hero .overview').count(), 1)
    assert.equal(await page.locator('#what > #architecture:last-child').count(), 1)
    for (const width of [320, 390, 474, 1033, 1295]) {
      await page.setViewportSize({ width, height: 900 })
      const header = page.locator('body > header')
      await header.evaluate((el) => {
        el.getBoundingClientRect()
        return Promise.all(el.getAnimations().map((animation) => animation.finished))
      })
      const initial = await header.boundingBox()
      if (width <= 1080) {
        assert.equal(initial.height, 68)
        await page.click('[aria-controls="site-menu"]')
      }
      await page.locator('header a[href="#uses"]').click()
      await page.waitForFunction((height) =>
        document.querySelector('header').offsetHeight === height - 16,
        Math.round(initial.height))
      const compact = await header.boundingBox()
      assert.equal(compact.y, 0)
      assert((await page.locator('#uses h2').boundingBox()).y >= compact.height)
      await page.locator('header .brand').click()
      await page.waitForFunction((height) =>
        scrollY === 0 && document.querySelector('header').offsetHeight === height,
        Math.round(initial.height))
    }
    for (const width of [320, 390, 521, 851, 981, 1033, 1071, 1257, 1295, 1013]) {
      await page.setViewportSize({ width, height: 1100 })
      const edges = await page.locator('body > header, main > .hero, #what, main > article')
        .evaluateAll((items) => items.map((el) => {
          const { left, right } = el.getBoundingClientRect()
          return [left, right]
        }))
      assert.equal(edges.length, 4)
      for (const pair of edges) assert.deepEqual(pair, edges[0], lang + ' alignment ' + width)
      assert.equal(
        await page
          .locator('.hero h1')
          .evaluate((el) =>
            Math.round(
              el.getBoundingClientRect().height /
                parseFloat(getComputedStyle(el).lineHeight),
            ),
          ),
        2,
        lang + ' hero ' + width,
      )
      const components = page.locator('.components')
      assert(await components.evaluate((el) => el.scrollWidth <= el.clientWidth))
      if (width > 800) {
        const examples = await components.locator('li ul > li:first-child')
          .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top))
        assert.equal(new Set(examples).size, 1)
      }
      const diagram = page.locator('#what > .components + .catalog-link + #architecture')
      assert.equal(await diagram.locator('.stage').count(), 3)
      assert.deepEqual(
        await diagram.locator('.query').evaluate((box) => [
          getComputedStyle(box).backgroundColor,
          getComputedStyle(box.querySelector('code')).color,
        ]),
        ['rgb(33, 25, 55)', 'rgb(255, 255, 255)'],
      )
      assert.match(
        await diagram.locator('.pipeline').innerText(),
        /PUT[\s\S]*GET[\s\S]*Range: bytes=[\s\S]*206[\s\S]*SELECT title/,
      )

      assert.match(
        await diagram.locator('.storage').innerText(),
        /Iceberg.*DuckLake[\s\S]*Parquet/,
      )
      assert(
        await diagram.evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth &&
            Array.from(
              el.querySelectorAll('.stage, .layer, .file-stack'),
            ).every((node) => node.scrollWidth <= node.clientWidth),
        ),
        lang + ' architecture ' + width,
      )
    }
    assert.match(await page.locator('.storage .indexes').innerText(), ja ? /全文・ベクトル・地理空間/ : /Full-text · Vector · Spatial/)
    assert.equal(
      await page
        .locator('#implementations, a[href="#implementations"]')
        .count(),
      0,
    )
    assert.equal(await page.locator('#demo').count(), 0)
    const cases = page.locator('#uses .cases > div')
    assert.equal(await cases.count(), 4)
    assert.equal(await cases.locator('svg + h3 + p').count(), 4)
    assert.deepEqual(
      await cases.locator('h3').allTextContents(),
      ja
        ? [
            'データベースの公開・配布',
            'データのバージョン管理・再現性',
            '検索サーバー不要の検索機能',
            'サーバーレスな検索・分析 API',
          ]
        : [
            'Database publishing and distribution',
            'Data versioning and reproducibility',
            'Search without a dedicated server',
            'Serverless search and analytics APIs',
          ],
    )
    assert.equal(
      await page.locator('nav a[href="#uses"] + a[href="#guide"]').count(),
      1,
    )
    assert(!requests.some(([p]) => p.endsWith('.parquet')))
    await page.goto(url + 'fdl/')
    await page.waitForURL('**/fdl/')
    assert.equal(await page.locator('#samples details').count(), 1)
    const code = await page.locator('#samples code').first().textContent()
    assert(code.includes(await page.locator('#demo').getAttribute('data-id')))
    assert(await query.isVisible())
    assert.equal(await results.count(), 0)
    await query.fill('CDN')
    const first = results.locator('strong').first()
    await first.waitFor()
    const expected = await results.locator('strong').allTextContents()
    await first.click()
    await page.waitForURL('**/#section-*')
    assert.equal(await page.locator('h3:target').textContent(), expected[0])
    assert.equal(await page.locator('article h3').count(), 27)
    const limits = page.locator('#guide + #limits h3')
    assert.equal(await limits.count(), 5)
    assert(
      (await limits.allTextContents()).includes(
        ja
          ? '動的できめ細かなアクセス制御'
          : 'Dynamic, fine-grained access control',
      ),
    )
    assert.equal(await page.locator('#limits + #faq details').count(), 12)
    assert.match(
      await page.locator('#faq summary').first().innerText(),
      ja ? /どんな構成なら/ : /What makes a database static/,
    )
    assert.match(
      await page.locator('#faq details').nth(1).textContent(),
      /Parquet.*Amazon S3.*DuckDB-Wasm/,
    )
    assert.equal(await page.locator('.benefits h3').count(), 6)
    assert.equal(await page.locator('html').getAttribute('lang'), lang)
    assert(requests.some(([p, s]) => p.endsWith('.parquet') && s === 206))
    assert(
      !requests.some(([p]) => p.includes('sql-wasm') || p.includes('guide-')),
    )
    await page.goto(url + 'fdl/')
    await query.fill('Parquet')
    await results.first().waitFor()
    const status = page.locator('#demo-status')
    assert.match(await status.innerText(), /[1-9][0-9,]+ B/)
    const requestsBefore = requests.length
    await page.context().setOffline(true)
    await query.fill('Python')
    await page.locator('#demo .hits mark').first().waitFor()
    assert.match(await status.innerText(), /0 B/)
    await query.fill('SQL')
    await results.first().waitFor()
    assert.equal(requests.length, requestsBefore)
    await page.context().setOffline(false)
    await query.fill('FDL')
    await page.locator('#demo a[href*="ecosystem/?tech=fdl"]').waitFor()
    await page.locator('#demo a[href*="showcase/?q="]').first().waitFor()
    await query.fill('zzzzzz')
    await status.getByText(ja ? '該当する項目がありません' : 'No matches').waitFor()
    await query.fill('')
    assert.equal(await results.count(), 0)
    assert(!requests.some(([p]) => p.includes('sql-wasm')))
    await query.fill('SQL')
    await results.first().waitFor()
    for (const width of [320, 390, 768, 1013, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        lang + ' ' + width,
      )
    }
    await page.click('.language')
    await query.waitFor()
    assert.equal(
      await page.locator('html').getAttribute('lang'),
      ja ? 'en' : 'ja',
    )
  } catch (e) {
    console.error(
      page.url(),
      await page
        .locator('body')
        .innerText()
        .then((t) => t.slice(0, 550)),
      requests.slice(-6),
    )
    throw e
  } finally {
    await page.close()
  }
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
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
