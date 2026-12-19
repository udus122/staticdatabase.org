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
    const theme = page.locator('#theme-picker')
    const options = page.locator('#theme-options')
    const choose = async value => {
      await theme.click()
      await options.locator('button[value="' + value + '"]').click()
      assert(await options.isHidden())
    }
    const menu = page.locator('[aria-controls="site-menu"]')
    await menu.click()
    const pageColor = () => page.locator('html').evaluate(el => getComputedStyle(el).backgroundColor)
    await page.emulateMedia({ colorScheme: 'light' })
    const light = await pageColor()
    await page.emulateMedia({ colorScheme: 'dark' })
    const dark = await pageColor()
    assert.notEqual(light, dark)
    await choose('light')
    assert.equal(await pageColor(), light)
    await page.goto(url + 'architecture/')
    await menu.click()
    assert.equal(await pageColor(), light)
    assert.equal(await options.locator('[aria-pressed="true"]').getAttribute('value'), 'light')
    await theme.press('ArrowDown')
    await page.keyboard.press('Escape')
    assert(await options.isHidden())
    assert(await theme.isVisible())
    await choose('auto')
    assert.equal(await pageColor(), dark)
    await page.emulateMedia({ colorScheme: 'light' })
    await choose('dark')
    await page.goto(url)
    await menu.click()
    assert.equal(await pageColor(), dark)
    await choose('auto')
    assert.equal(await pageColor(), light)
    await menu.click()
    await page.setViewportSize({ width: 1280, height: 900 })
    await theme.click()
    assert(await options.isVisible())
    await page.locator('h1').click()
    assert(await options.isHidden())
    const picker = page.locator('#language-picker')
    const languages = page.locator('#language-options')
    assert(await languages.isHidden())
    assert.equal(await picker.innerText(), '')
    await picker.press('ArrowDown')
    assert(await page.locator('.language').evaluate(a => a === document.activeElement))
    assert.equal(await languages.locator('[aria-current]').getAttribute('lang'), lang)
    assert.deepEqual(await languages.locator(':scope > *').allInnerTexts(), ['English', '日本語'])
    await page.keyboard.press('Escape')
    assert(await languages.isHidden())
    await picker.click()
    await theme.click()
    assert(await languages.isHidden())
    await picker.click()
    assert(await options.isHidden())
    await page.locator('h1').click()
    assert(await languages.isHidden())
    await page.setViewportSize({ width: 1013, height: 1100 })
    const config = JSON.parse(await page.locator('#site-data').textContent())
    const homeHeadings = config.headings.filter(([, path]) => path.startsWith('#'))
    assert.equal(homeHeadings.length, await page.locator('article h3:not(#faq h3)').count())
    assert.deepEqual(
      await page.evaluate((headings) => headings.map(([, path]) =>
        document.querySelector(path)?.textContent.trim()), homeHeadings),
      homeHeadings.map(([title]) => title),
    )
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
      await page.locator('#architecture .stage > a').allTextContents(),
      ['Parquet', 'Amazon S3', 'DuckDB'],
    )
    assert.match(
      await page.locator('#architecture .stage:first-child > div').textContent(),
      ja ? /異なるツールでデータを共有する/ : /Share data across tools/,
    )
    assert.equal(await page.locator('#architecture + .catalog-link').getAttribute('href'), (ja ? '/ja/' : '/') + 'architecture/')
    assert.equal(await page.locator('#what > p').count(), 1)
    assert.equal(await page.locator('#what > p + #architecture').count(), 1)
    for (let i = 1; i <= 37; i++) if (i !== 5 && (i < 13 || i > 32)) assert.equal(await page.locator('#section-' + i).count(), 1)
    assert.equal(await page.locator('#uses h3').first().getAttribute('id'), 'section-7')
    const marks = page.locator('#architecture .stage a[href^="https://"] img')
    assert.equal(await marks.count(), 3)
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
        ? /データや検索インデックスを静的ファイルとして公開します。\n利用者はアプリに組み込まれたクエリエンジンで、検索条件や集計方法を自由に指定できます。/s
        : /data and optional search indexes as static files\. With the query engine built into the application, users can choose how to filter and aggregate the data/s,
    )
    assert.equal(await page.locator('#uses > h2 + .cases').count(), 1)
    assert.deepEqual(await page.locator('.hero .overview text').allTextContents(),
      ['Static Database', 'Browser', 'CLI', 'Edge', 'Serverless'])
    assert.equal(await page.locator('#what > #architecture + .catalog-link:last-child').count(), 1)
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
        await page.locator('header nav').waitFor()
        await page.keyboard.press('Escape')
      }
      await page.locator('main .hero a[href="#what"]').click()
      await page.waitForFunction((height) =>
        document.querySelector('header').offsetHeight === height - 16,
        Math.round(initial.height))
      const compact = await header.boundingBox()
      assert.equal(compact.y, 0)
      assert((await page.locator('#what h2').boundingBox()).y >= compact.height)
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
      const diagram = page.locator('#what > #architecture')
      assert(await diagram.evaluate((el) => el.scrollWidth <= el.clientWidth))
      if (width > 800) {
        const descriptions = await diagram.locator('.stage > div')
          .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top))
        assert.equal(new Set(descriptions).size, 1)
      }
      assert.equal(await diagram.locator('ul').count(), 0)
      assert.deepEqual(await diagram.locator('.stage strong').allTextContents(), ['Open Data Formats', 'Static File Hosting', 'Embedded Query Engines'])
      assert.equal(await diagram.locator('.stage').count(), 3)
      assert.deepEqual(
        await diagram.locator('.transfer span').allTextContents(),
        ['Publish', 'GET', ja ? 'ファイル' : 'Files'],
      )
      assert(
        await diagram.evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth &&
            Array.from(
              el.querySelectorAll('.stage, .transfer, .stage a'),
            ).every((node) => node.scrollWidth <= node.clientWidth),
        ),
        lang + ' architecture ' + width,
      )
    }
    assert.equal(
      await page
        .locator('#implementations, a[href="#implementations"]')
        .count(),
      0,
    )
    assert.equal(await page.locator('#demo').count(), 0)
    assert.equal(await page.locator('#uses > .catalog-link').getAttribute('href'), (ja ? '/ja/' : '/') + 'resources/')
    const cases = page.locator('#uses .cases > div')
    assert.equal(await cases.count(), 6)
    assert.equal(await cases.locator('a[href*="resources/#"]').count(), 6)
    assert.equal(await cases.locator('svg + h3 + p').count(), 6)
    assert.deepEqual(
      await cases.locator('h3').allTextContents(),
      ja
        ? [
            'ドキュメントの全文検索',
            'カタログの絞り込み',
            '乗車記録の集計',
            '地図上の店舗表示',
            '歩道の経路探索',
            '商圏の人口推計',
          ]
        : [
            'Full-text search for documentation',
            'Catalog filters',
            'Analyzing historical data',
            'Store locations on a map',
            'Walking routes',
            'Estimating population in a trade area',
          ],
    )
    assert.equal(
      await page.locator('footer nav a[href$="#uses"] + a[href$="#guide"]').count(),
      1,
    )
    assert(!requests.some(([p]) => p.endsWith('.parquet')))
    await page.goto(url + 'fdl/')
    await page.waitForURL('**/fdl/')
    assert.deepEqual(await page.locator('#design h3 span').allTextContents(), ['Source', 'Workload', 'Layout', 'Engine', 'Storage / Delivery', 'Runtime'])
    assert.equal(await page.locator('main pre').count(), 0)
    assert.deepEqual(await page.locator('.stack tbody th[scope="row"]').allTextContents(),
      ['Astro', 'SDB Kit', 'FDL', 'Parquet', 'FDL.js'])
    assert.equal(await page.locator('.stack a').getAttribute('href'),
      'https://github.com/udus122/staticdatabase.org')
    assert(await query.isVisible())
    assert.equal(await results.count(), 0)
    await query.fill('SDB Kit')
    await page.locator('#demo .hits a[href="' + (ja ? '/ja/' : '/') + 'fdl/"]').waitFor()
    await query.fill(ja ? '拡張性' : 'Scalability')
    await results.filter({ hasText: ja ? 'アーキテクチャ' : /architecture/i }).first().waitFor()
    const section = results.filter({
      has: page.locator('strong', { hasText: ja ? /^拡張性$/ : /^Scalability$/ }),
    })
    await section.click()
    await page.waitForURL('**/#section-*')
    assert.equal(await page.locator('h3:target').textContent(), ja ? '拡張性' : 'Scalability')
    assert.equal(await page.locator('article h3').count(), 18)
    const limits = page.locator('#guide + #limits h3')
    assert.equal(await limits.count(), 5)
    assert(
      (await limits.allTextContents()).includes(
        ja
          ? '動的できめ細かなアクセス制御'
          : 'Dynamic, fine-grained access control',
      ),
    )
    assert.equal(await page.locator('#limits + #faq details').count(), 3)
    const preview = await page.locator('#faq h3').allTextContents()
    await page.locator('#faq > .catalog-link').click()
    await page.waitForURL(url + 'faq/')
    assert.equal(await page.locator('#faq section').count(), 3)
    const questions = config.headings.filter(([, path]) => path.startsWith('faq/'))
    assert.equal(questions.length, 8)
    assert.deepEqual(await page.locator('#faq h3').allTextContents(), questions.map(([title]) => title))
    assert.deepEqual(preview, questions.slice(0, 3).map(([title]) => title))
    const ask = page.locator('#faq > .catalog-link:last-child')
    assert.equal(await ask.getAttribute('href'), 'https://github.com/udus122/staticdatabase.org/discussions/categories/q-a')
    assert.equal(await ask.innerText(), (ja ? 'GitHub Discussions で質問する' : 'Ask a question on GitHub Discussions'))
    await page.locator('#faq summary').filter({ hasText: /SQLite/ }).click()
    assert.equal(await page.locator('#faq details[open]').count(), 1)
    await page.goto(url + '#section-18')
    await page.waitForURL(url + 'faq/#question-8')
    await page.locator('details[open] h3:target').waitFor()
    await page.goto(url)
    assert.equal(await page.locator('.benefits h3').count(), 4)
    assert.equal(await page.locator('html').getAttribute('lang'), lang)
    assert(requests.some(([p, s]) => p.endsWith('.parquet') && s === 206))
    assert(
      !requests.some(([p]) => p.includes('sql-wasm') || p.includes('guide-')),
    )
    await page.goto(url + 'fdl/')
    assert.equal(await page.locator('.search-steps figure').count(), 1)
    const status = page.locator('#demo-status')
    assert.equal(await status.textContent(), '')
    await query.fill('Parquet')
    await results.first().waitFor()
    assert.match(await status.innerText(), ja ? /^\d+ 件$/ : /^\d+ results?$/)
    const requestsBefore = requests.length
    await page.context().setOffline(true)
    await page.fill('#site-query', 'FDL')
    await page.locator('#site-results a[href*="ecosystem/?tech=fdl"]').waitFor()
    await page.keyboard.press('Escape')
    await query.fill('Python')
    await page.locator('#demo .hits a[href$="faq/#question-5"]').waitFor()
    await page.locator('#demo .hits mark').first().waitFor()
    assert.match(await status.innerText(), ja ? /^\d+ 件$/ : /^\d+ results?$/)
    await query.fill('SQL')
    await results.first().waitFor()
    assert.equal(requests.length, requestsBefore)
    await page.context().setOffline(false)
    await query.fill('FDL')
    await page.locator('#demo a[href*="ecosystem/?tech=fdl"]').waitFor()
    await page.locator('#demo a[href*="resources/?q="]').first().waitFor()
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
    // Leave the search field and let the sticky header expand after resizing.
    await page.locator('main h1').click()
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForFunction(() => scrollY === 0 && document.querySelector('header').offsetHeight === 76)
    await picker.click()
    await languages.waitFor()
    await languages.locator('.language').click()
    await page.waitForURL(new URL(ja ? '/fdl/' : '/ja/fdl/', url).href)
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
