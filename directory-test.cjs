const assert = require('node:assert/strict')
const { readdirSync } = require('node:fs')
const { chromium } = require('playwright-core')

const count = (folder) =>
  readdirSync('data/' + folder).filter((f) => f.endsWith('.json')).length
const technologies = count('technologies')
const showcases = count('showcases')
const origin = 'http://127.0.0.1:' + (process.env.PORT || 8788)

async function test(browser, lang) {
  const base = origin + (lang === 'ja' ? '/ja/' : '/')
  const page = await browser.newPage()
  page.setDefaultTimeout(6000)
  const parquet = []
  page.on('response', (response) => {
    if (new URL(response.url()).pathname.endsWith('.parquet'))
      parquet.push(response.status())
  })
  const cards = page.locator('#cards > li')
  const waitCount = (n) =>
    page.waitForFunction(
      (expected) =>
        document.querySelectorAll('#cards > li').length === expected,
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
      ['showcase', showcases],
      ['ecosystem', technologies],
    ]) {
      const before = parquet.length
      await page.goto(base + route + '/')
      await waitCount(total)
      if (route === 'ecosystem') {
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
      await page.fill('#filter', '')
      await waitCount(total)
      await page.selectOption('#category', { index: 1 })
      await page.waitForFunction((n) => {
        const size = document.querySelectorAll('#cards > li').length
        return size > 0 && size < n
      }, total)
      await page.selectOption('#category', { index: 0 })
      await waitCount(total)
      assert.equal(parquet.length, loaded)
    }
    await page.fill('#filter', 'LanceDB')
    const product = cards.filter({ hasText: 'LanceDB' }).first()
    await product.locator('a[href*="showcase/?tech=lancedb"]').first().click()
    await page.waitForURL(base + 'showcase/?tech=lancedb*')
    await cards.first().waitFor()
    const related = page.locator('#cards a[href*="ecosystem/?tech=lancedb"]')
    assert.equal(await related.count(), await cards.count())
    await related.first().click()
    await page.waitForURL(base + 'ecosystem/?tech=lancedb*')
    await waitCount(1)
    assert.match(await cards.innerText(), /LanceDB/)

    await page.goto(base + 'explore/')
    await page.locator('#sql-results table td').first().waitFor()
    await layout()
    const version = await page.locator('main').getAttribute('data-id')
    for (const key of ['links', 'tools', 'guide']) {
      await page.click('[data-example="' + key + '"]')
      const sample = await page.locator('#duck-sql').textContent()
      assert(sample.includes('/versions/' + version + '/metadata.db'))
      assert(
        sample.includes(
          'FROM static_site.main.' +
            (key === 'guide' ? 'sections' : 'technologies'),
        ),
      )
      assert.equal(
        sample.includes('JOIN static_site.main.showcases'),
        key === 'links',
      )
      assert(sample.endsWith('DETACH static_site;'))
      if (process.env.TEST_DUCKDB === '1') {
        const browserSQL = await page.locator('textarea').inputValue()
        const result = require('node:child_process').execFileSync(
          '.venv/bin/python',
          [
            '-c',
            `
import duckdb, sqlite3, sys, json
from collections import Counter
sample, sql, lang = json.load(sys.stdin)
con = duckdb.connect()
commands = con.extract_statements(sample)
assert len(commands) == 3
con.execute(commands[0])
actual = con.execute(commands[1]).fetchall()
con.execute(commands[2])
source = sqlite3.connect('file:dist/data/'+lang+'/export/catalog.sqlite?mode=ro',uri=True)
assert Counter(actual) == Counter(source.execute(sql).fetchall())
print(len(actual))
`,
          ],
          {
            input: JSON.stringify([sample, browserSQL, lang]),
            encoding: 'utf8',
          },
        )
        console.log(lang, key, 'DuckDB rows', result.trim())
      }
    }
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            window.copiedSql = text
          },
        },
      }),
    )
    await page.click('#copy-duck')
    await page.waitForFunction(
      () =>
        window.copiedSql === document.querySelector('#duck-sql').textContent,
    )
    await page.fill('textarea', 'SELECT count(*) FROM technologies')
    await page.click('#run')
    await page.waitForFunction((n) => {
      const cells = document.querySelectorAll('#sql-results td')
      return cells.length === 1 && cells[0].textContent === String(n)
    }, technologies)
    await page.fill('textarea', 'DELETE FROM technologies')
    await page.click('#run')
    await page.waitForFunction(() =>
      /SELECT/i.test(document.querySelector('#sql-status').textContent),
    )
    for (const route of ['', 'ecosystem/', 'showcase/', 'explore/', 'fdl/']) {
      await page.goto(base + route)
      const footer = page.locator('body > footer')
      assert.equal(await footer.locator('nav a').count(), 7)
      assert.doesNotMatch(await footer.innerText(), /undefined|{{|FLOPS|Queria/i)
      assert.equal(await page.locator('a[download][href*="CONTRIBUTING"]').count(), 0)
      const credits = footer.locator('.footer-credits')
      assert.equal(await credits.locator(':scope > span').innerText(), 'Maintained by @udus122')
      const repo = 'https://github.com/udus122/staticdatabase.org'
      const guide = page.locator('a[href*="contribut" i]')
      assert.equal(await guide.count(), 1)
      assert.equal(await guide.getAttribute('href'), repo + '/blob/main/CONTRIBUTING.md')
      assert(await guide.isVisible())
      for (const [name, href] of [
        ['@udus122', 'https://github.com/udus122'],
        ['GitHub', repo],
      ]) {
        const link = credits.getByRole('link', { name, exact: true })
        assert.equal(await link.getAttribute('href'), href)
        assert(await link.isVisible())
      }
      const icon = credits.getByRole('link', { name: 'GitHub' }).locator('img')
      assert(await icon.evaluate((img) => img.alt === '' && img.naturalWidth === 16))
      assert.equal(await page.locator('header a:not(.language)[href$="/explore/"]').count(), 0)
      const search = page.locator('#site-query')
      await page.setViewportSize({ width: 474, height: 676 })
      const toggle = page.locator('[aria-controls="search-box"]')
      await toggle.click()
      assert(await search.evaluate((el) => el === document.activeElement))
      await page.click('[aria-controls="site-menu"]')
      assert(await search.isHidden())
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
      await hits.locator('a[href*="showcase/?q="]').first().waitFor()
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
    console.log(lang, { technologies, showcases, searchPages: 5 })
  } catch (error) {
    console.error(page.url(), parquet.slice(-5))
    throw error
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
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
