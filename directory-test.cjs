const assert = require('node:assert/strict')
const { readdirSync } = require('node:fs')
const { chromium } = require('playwright-core')

const count = (folder) =>
  readdirSync('data/' + folder).filter((f) => f.endsWith('.json')).length
const technologies = count('technologies')
const showcases = count('showcases')
const linked = new Set(readdirSync('data/showcases')
  .filter(file => file.endsWith('.json'))
  .flatMap(file => require('./data/showcases/' + file).technologies))
const unlinked = readdirSync('data/technologies')
  .filter(file => file.endsWith('.json'))
  .map(file => require('./data/technologies/' + file).id)
  .find(id => !linked.has(id))
const origin = 'http://127.0.0.1:' + (process.env.PORT || 8788)

async function test(browser, lang) {
  const base = origin + (lang === 'ja' ? '/ja/' : '/')
  const page = await browser.newPage()
  page.setDefaultTimeout(6000)
  const parquet = []
  const reads = []
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname
    if (path.endsWith('.parquet')) {
      parquet.push(response.status())
      reads.push(path)
    }
  })
  const cards = page.locator('#cards li')
  const waitCount = (n) =>
    page.waitForFunction(
      (expected) =>
        document.querySelectorAll('#cards li').length === expected,
      n,
    )
  async function layout() {
    assert.equal(await page.locator('html').getAttribute('lang'), lang)
    for (const width of [320, 1162]) {
      await page.setViewportSize({ width, height: 900 })
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        page.url() + ' at width ' + width,
      )
    }
  }

  try {
    for (const [route, total] of [
      ['resources', showcases],
      ['ecosystem', technologies],
    ]) {
      const before = parquet.length
      await page.goto(base + route + '/')
      await waitCount(total)
      const copy = require(`./directory.${lang}.json`)
      const sharing = page.locator('.contribute a[href*="/discussions/"]')
      assert.equal(await sharing.count(), route === 'resources' ? 1 : 0)
      if (route === 'resources') {
        assert.deepEqual(
          await page.locator('#category label span').allTextContents(),
          [copy.allKinds, ...Object.values(copy.kinds)],
        )
        for (const [kind, label] of Object.entries(copy.kinds)) {
          await page.locator(`#category input[value="${kind}"]`).check()
          assert.equal(new URL(page.url()).searchParams.get('category'), kind)
          const types = await page.locator('#cards li > div:first-child span:first-child').allTextContents()
          assert.ok(types.length && types.every(type => type === label))
        }
        await page.locator('#category input[value=""]').check()
        await waitCount(total)
        assert.equal(await sharing.getAttribute('href'), 'https://github.com/udus122/staticdatabase.org/discussions/categories/show-and-tell')
        assert.equal(await sharing.innerText(), copy.shareProject)
      }
      const invite = page.locator(route === 'resources' ? '.contribute' : '.lead')
      const contribution = invite.locator('a[href$="/CONTRIBUTING.md"]')
      assert.equal(await contribution.getAttribute('href'), 'https://github.com/udus122/staticdatabase.org/blob/main/CONTRIBUTING.md')
      assert.equal(await contribution.innerText(), copy.instructions)
      assert.ok((await invite.innerText()).includes(copy.invite))
      if (route === 'ecosystem') {
        const labels = require('./directory.en.json')
        const groups = page.locator('#cards section')
        const titles = await groups.locator('h2').evaluateAll(nodes =>
          nodes.map(node => node.firstChild.textContent))
        assert.deepEqual(titles, Object.values(labels.categories))
        assert.deepEqual(await page.locator('#category label span').allTextContents().then(items => items.slice(1)), titles)
        if (lang === 'ja') {
          await page.fill('#filter', 'オープンデータ形式')
          assert.equal(await groups.count(), 1)
          assert.match(await groups.innerText(), /Open Data Formats/)
          await page.fill('#filter', '')
        }
        await page.locator('#category input[value="engine"]').check()
        for (const name of ['DuckDB', 'DataFusion', 'LanceDB', 'Rangefind', 'Pagefind', 'SQLite'])
          assert.equal(await cards.filter({ hasText: name }).count(), 1)
        await page.fill('#filter', lang === 'ja' ? 'ベクトル検索' : 'vector')
        for (const name of ['LanceDB', 'Rangefind'])
          assert.equal(await cards.filter({ hasText: name }).count(), 1)
        await page.click('#reset')
        await waitCount(total)
        const icons = page.locator('#cards .mark img')
        await icons.evaluateAll((images) =>
          Promise.all(images.map((img) => img.decode())),
        )
        console.log(lang, 'decoded icons', await icons.count())
      }
      await layout()
      const loaded = parquet.length
      assert(loaded > before && parquet.slice(before).includes(206), page.url())
      await page.fill('#filter', 'zzzznotfound')
      await waitCount(0)
      assert.equal(await page.locator('#cards section').count(), 0)
      await page.fill('#filter', '')
      await waitCount(total)
      await page.locator('#category label').nth(1).click()
      await page.waitForFunction((n) => {
        const size = document.querySelectorAll('#cards li').length
        return size > 0 && size < n
      }, total)
      if (route === 'ecosystem') {
        assert.equal(await page.locator('#cards section').count(), 1)
        assert.match(await page.locator('#cards').innerText(), /Parquet/)
      }
      if (route === 'resources') {
        await page.click('#reset')
        assert.ok(await page.locator('#category input[value=""]').isChecked())
      } else await page.locator('#category label').first().click()
      await waitCount(total)
      assert.equal(parquet.length, loaded)
      // The directory already read technologies and showcases. Only the guide is missing.
      await page.fill('#site-query', 'FDL')
      await page.locator('#site-results a[href*="ecosystem/?tech=fdl"]').waitFor()
      const added = reads.slice(loaded)
      assert(added.length && added.every(path => path.includes('/sections/')), added.join(', '))
      await page.keyboard.press('Escape')
    }
    // A failed initial read must not poison the next attempt.
    const versionFile = '**/versions/*/version.json'
    await page.route(versionFile, route => route.abort())
    await page.reload()
    const retry = page.locator('#count button')
    await retry.waitFor()
    await page.unroute(versionFile)
    await retry.click()
    await waitCount(technologies)
    await page.fill('#filter', 'LanceDB')
    const product = cards.filter({ hasText: 'LanceDB' }).first()
    await product.locator('a[href*="resources/?tech=lancedb"]').first().click()
    await page.waitForURL(base + 'resources/?tech=lancedb*')
    await cards.first().waitFor()
    const related = page.locator('#cards a[href*="ecosystem/?tech=lancedb"]')
    assert.equal(await related.count(), await cards.count())
    await related.first().click()
    await page.waitForURL(base + 'ecosystem/?tech=lancedb*')
    await waitCount(1)
    assert.match(await cards.innerText(), /LanceDB/)

    await page.goto(base + 'architecture/')
    const definition = await page.locator('main h1 + p').innerText()
    const intro = await page.locator('#site-data').evaluate(el => JSON.parse(el.textContent).intro)
    assert.equal(definition, intro.split('\n')[0])
    assert.equal(await page.locator('main h1 + p + #architecture').count(), 1)
    await layout()
    assert.deepEqual(await page.locator('.stage strong').allTextContents(), ['Open Data Formats', 'Static File Hosting', 'Embedded Query Engines'])
    assert.deepEqual(await page.locator('.stage > a').allTextContents(), ['Parquet', 'Amazon S3', 'DuckDB'])
    assert.equal(await page.locator('#architecture + section > .architecture-tools').count(), 1)
    assert.doesNotMatch(await page.locator('main').innerText(), /横浜市|川崎市|Yokohama|Kawasaki/)
    assert.equal(await page.locator('.architecture-tools li a').count(), 12)
    assert.equal(await page.locator('.types-more').getAttribute('href'), new URL(base).pathname + 'architecture/types/')
    assert.equal(await page.locator('.catalog-link').getAttribute('href'), new URL(base).pathname + 'ecosystem/')
    assert.equal(await page.locator('#design').count(), 0)
    const routesDiagram = page.locator('.comparison .route')
    assert.equal(await routesDiagram.count(), 2)
    assert.equal(await routesDiagram.first().locator('.node:last-child .query-badge').count(), 1)
    const runtimes = routesDiagram.last().locator('.runtimes .line')
    assert.equal(await runtimes.locator('.query-badge').count(), 3)
    assert.deepEqual(await runtimes.locator('.label').allTextContents(),
      lang === 'ja' ? ['ブラウザ', 'エッジ', 'サーバー'] : ['Browser', 'Edge', 'Server'])
    assert.equal(await page.locator('#limits + table tbody tr').count(), 5)
    const reasons = page.locator('.reasons p')
    assert.equal(await reasons.count(), 4)
    for (const reason of await reasons.all()) assert(await reason.isVisible())
    await page.goto(base + 'architecture/types/')
    const { types } = require('./types.json')
    assert.deepEqual(await page.locator('.type h3').allInnerTexts(), types.map(type => type.name[lang]))
    assert.equal(await page.locator('#choose ~ table tbody tr').count(), types.length)
    for (const id of await page.locator('main a[href^="#"]').evaluateAll(links => links.map(a => a.hash)))
      assert.equal(await page.locator(id).count(), 1, id)
    await layout()
    const routes = ['', 'architecture/', 'ecosystem/', 'resources/', 'fdl/']
    for (const route of [...routes, 'faq/', 'architecture/types/', 'sdb/']) {
      await page.goto(base + route)
      const nav = page.locator('header nav')
      const labels = lang === 'ja' ? ['エコシステム', 'リソース'] : ['Ecosystem', 'Resources']
      for (const [i, path] of ['ecosystem/', 'resources/'].entries()) {
        assert.deepEqual(await page.locator('nav a:not(.language)[href$="/' + path + '"]').evaluateAll(links => links.map(link => link.textContent.trim())), [labels[i], labels[i]])
        if (route === path) assert.equal(await page.locator('h1').innerText(), labels[i])
      }
      assert.deepEqual(
        await nav.locator(':scope > a').evaluateAll(links => links.map(link => link.href)),
        routes.slice(1).map(path => base + path),
      )
      assert.equal(await page.locator('header .brand').getAttribute('href'), route ? new URL(base).pathname : '#')
      if (route === 'faq/') {
        assert.equal(await page.locator('footer a[href$="/faq/"]').count(), 1)
      } else if (route === 'architecture/types/') {
        assert.equal(await page.locator('header nav [aria-current="true"]').first().getAttribute('href'), new URL(base).pathname + 'architecture/')
      } else if (route === 'sdb/') {
        const { support, usage } = require('./sdb.json')
        assert.equal(await page.locator('#support ~ table tbody tr').count(), support.rows.length)
        assert.deepEqual(await page.locator('main pre').allTextContents(), usage.steps.map(step => step.code))
        await layout()
      } else {
        assert.equal(await page.locator('header [aria-current="page"]').getAttribute('href'), route ? new URL(base).pathname + route : '#')
      }
      assert.equal(await nav.locator('.language').evaluate(link => link.href), origin + (lang === 'ja' ? '/' : '/ja/') + route)
      const canonical = 'https://staticdatabase.org' + new URL(base).pathname + route
      assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), canonical)
      assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'), canonical)
      assert.equal(await page.locator('meta[property="og:image"]').getAttribute('content'), 'https://staticdatabase.org/og.png')
      assert.ok(await page.locator('meta[name=description]').getAttribute('content'))
      const footer = page.locator('body > footer')
      assert.equal(await footer.locator('.footer-intro a').count(), 1)
      assert.equal(await footer.locator('.footer-intro p').innerText(), require('./ui.' + lang + '.json').footerIntro)
      assert.equal(await footer.locator('nav a').count(), 11)
      assert.doesNotMatch(await footer.innerText(), /undefined|{{|FLOPS|Queria/i)
      assert.equal(await page.locator('a[download][href*="CONTRIBUTING"]').count(), 0)
      const credits = footer.locator('.footer-credits')
      assert.equal(await credits.locator(':scope > span').innerText(), 'Maintained by @udus122')
      const repo = 'https://github.com/udus122/staticdatabase.org'
      const community = footer.getByRole('navigation', { name: 'Community' })
      assert.equal(await credits.locator('a').getAttribute('href'), 'https://github.com/udus122')
      const guide = footer.locator('a[href*="contribut" i]')
      assert.equal(await guide.count(), 1)
      assert.equal(await guide.getAttribute('href'), repo + '/blob/main/CONTRIBUTING.md')
      assert(await guide.isVisible())
      for (const [name, href] of [
        ['#StaticDatabase', 'https://x.com/hashtag/StaticDatabase'],
        ['GitHub', repo],
        ['Discussions', repo + '/discussions'],
        ['Contribute', repo + '/blob/main/CONTRIBUTING.md'],
      ]) {
        const link = community.getByRole('link', { name, exact: true })
        assert.equal(await link.getAttribute('href'), href)
        assert(await link.isVisible())
      }
      const icon = community.getByRole('link', { name: 'GitHub' }).locator('img')
      assert(await icon.evaluate((img) => img.alt === '' && img.naturalWidth === 16))
      assert.equal(await page.locator('a[href$="/explore/"]').count(), 0)
      const search = page.locator('#site-query')
      await page.setViewportSize({ width: 474, height: 676 })
      const toggle = page.locator('[aria-controls="search-box"]')
      await toggle.click()
      assert(await search.evaluate((el) => el === document.activeElement))
      await page.click('[aria-controls="site-menu"]')
      assert(await search.isHidden())
      const language = nav.locator('#language-picker')
      assert(await language.isVisible())
      assert(await nav.locator('.language').isHidden())
      await language.click()
      assert(await nav.locator('.language').isVisible())
      await language.press('Escape')
      assert(await nav.locator('#language-options').isHidden())
      for (const width of [474, 320, 800, 1080, 474]) {
        if (width !== page.viewportSize().width) {
          await page.keyboard.press('Escape')
          await page.setViewportSize({ width, height: 676 })
          await page.click('[aria-controls="site-menu"]')
        }
        await nav.waitFor()
        assert(await nav.evaluate(menu => {
          const right = menu.getBoundingClientRect().right - 12
          return [...menu.querySelectorAll(':scope > a')].every(link => {
            const rect = link.getBoundingClientRect()
            return rect.height >= 44 && link.contains(document.elementFromPoint(right, rect.top + rect.height / 2))
          })
        }), route + ' menu at ' + width)
      }
      await toggle.click()
      assert(await page.locator('header nav').isHidden())
      await search.press('Escape')
      assert(await search.isHidden())
      await toggle.click()
      await search.fill('FDL')
      const hits = page.locator('#site-results')
      await hits
        .locator('a[href="' + new URL(base).pathname + 'ecosystem/?tech=fdl"]')
        .waitFor()
      await hits.locator('a[href*="resources/?q="]').first().waitFor()
      for (const width of [320, 768, 1081, 1162]) {
        await page.setViewportSize({ width, height: 900 })
        assert(
          await hits.evaluate((el) => {
            const r = el.getBoundingClientRect()
            return (
              r.left >= -1 &&
              r.right <= innerWidth + 1 &&
              document.documentElement.scrollWidth <= innerWidth
            )
          }),
          lang + ' ' + route + ' ' + width,
        )
      }
      await search.press('ArrowDown')
      await page.keyboard.press('Escape')
      assert(await hits.isHidden())
      await search.fill('zzzzzz')
      await hits
        .getByText(lang === 'ja' ? '該当する項目がありません' : 'No matches')
        .waitFor()
      await search.fill(lang === 'ja' ? 'コスト効率' : 'Cost efficiency')
      await hits.locator('a[href*="#section-"]').first().click()
      await page.waitForURL(base + '#section-*')
      assert.equal(
        await page.locator('h3:target').innerText(),
        lang === 'ja' ? 'コスト効率' : 'Cost efficiency',
      )
    }
    await page.goto(base + '#feature-2')
    await page.waitForURL(base + 'architecture/#definition')
    assert.equal(await page.locator('p:target').innerText(), definition)
    await page.goto(base)
    assert.equal(await page.locator('.features').count(), 0)
    assert.equal(await page.locator('.benefit h3 a, #limits h3 a').count(), 0)
    for (const [section, id, title] of [
      ['guide', 'benefits', lang === 'ja' ? '運用上の利点' : 'Operational benefits'],
      ['limits', 'limits', lang === 'ja' ? '向かないケース' : 'Limitations'],
    ]) {
      const group = page.locator('#' + section)
      const items = await group.locator('h3').allTextContents()
      await group.locator('a.catalog-link').click()
      await page.waitForURL(base + 'architecture/#' + id)
      assert.equal(await page.locator('h2:target').innerText(), title)
      assert.deepEqual(await page.locator('.principles:has(h2:target) h3').allTextContents(), items)
      await page.goto(base)
    }
    const links = await page.locator('#uses .cases a').evaluateAll(nodes => nodes.map(a => a.href))
    for (const href of links) {
      await page.goto(href)
      const story = page.locator('#cards li.featured-story')
      await story.waitFor()
      assert.equal(await story.getAttribute('id'), new URL(href).hash.slice(1))
      assert.equal(new URL(await page.locator('.language').evaluate(a => a.href)).hash, new URL(href).hash)
      await page.goto(base)
    }
    // A saved link can outlive the last resource for a technology.
    if (unlinked) {
      const query = '?tech=' + unlinked
      await page.goto(base + 'resources/' + query)
      await page.locator('#technology').waitFor()
      assert.equal(await page.locator('#technology').inputValue(), unlinked)
      assert.equal(new URL(page.url()).search, query)
      assert.equal(new URL(await page.locator('.language').evaluate(a => a.href)).search, query)
      assert.equal(await cards.count(), 0)
      assert.equal(await page.locator('#count').innerText(), require('./directory.' + lang + '.json').noResults)
      await page.click('#reset')
      await waitCount(showcases)
      assert.equal(new URL(page.url()).search, '')
      assert.equal(await page.locator(`#technology option[value="${unlinked}"]`).count(), 0)
    }
    await page.goto(base + 'resources/?tech=unknown-id-for-test')
    await waitCount(showcases)
    assert.equal(new URL(page.url()).search, '')

    const suffix = '?category=article&tech=duckdb#duckdb-parquet'
    await page.goto(base + 'showcase/' + suffix)
    await page.waitForURL(base + 'resources/' + suffix)
    await page.locator('#duckdb-parquet.featured-story').waitFor()
    assert.equal(await page.locator('#category input:checked').inputValue(), 'article')
    assert.equal(await page.locator('#technology').inputValue(), 'duckdb')
    console.log(lang, { technologies, showcases, searchPages: routes.length })
  } catch (error) {
    console.error(page.url(), parquet.slice(-5))
    throw error
  } finally {
    await page.close()
  }
}

;(async () => {
  for (const path of [
    '/explore/',
    '/ja/explore/',
    '/sql-wasm.js',
    '/sql-wasm.wasm',
    '/LICENSE-sql.txt',
  ]) {
    const response = await fetch(origin + path, { method: 'HEAD' })
    assert.equal(response.status, 404, path)
  }
  const missing = await fetch(origin + '/ja/missing-page/')
  assert.equal(missing.status, 404)
  const html = await missing.text()
  assert.match(html, /Page not found/)
  assert.match(html, /ページが見つかりません/)
  const sitemap = await (await fetch(origin + '/sitemap.xml')).text()
  assert.equal(sitemap.split('<loc>https://staticdatabase.org/').length - 1, 16)
  assert.doesNotMatch(sitemap, /404/)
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
