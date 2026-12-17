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
  const rows = async (count) => {
    await page.waitForFunction(
      (n) => document.querySelectorAll('#rows tr').length === n + 1,
      count,
    )
    return page.locator('#rows td:first-child').allTextContents()
  }
  try {
    const expected = await rows(8)
    const first = page.locator('#rows a').first()
    await first.click()
    assert.equal(await page.locator('h3:target').textContent(), expected[0])
    assert.equal(await page.locator('article h3').count(), 12)
    assert.equal(await page.locator('.benefits details[open]').count(), 1)
    assert.equal(await page.locator('.benefits summary').count(), 8)
    assert.equal(await page.locator('html').getAttribute('lang'), lang)
    assert(requests.some(([p, s]) => p.endsWith('.parquet') && s === 206))
    assert(
      !requests.some(([p]) => p.includes('sql-wasm') || p.includes('guide-')),
    )
    console.log(lang, expected, await page.locator('#metrics').textContent())
    await page.selectOption('#category', { index: 1 })
    await rows(3)
    await page.selectOption('#category', { index: 0 })
    await rows(8)
    await page.selectOption('#version', '1.0')
    await rows(7)
    await page.selectOption('#version', '1.1')
    assert.deepEqual(await rows(8), expected)
    await page.click('[data-mode=search]')
    await page.fill(
      'input',
      ja ? '更新前の数字を再現する' : 'Reproduce past results',
    )
    await rows(1)
    await page.fill('input', 'zzzzzz')
    await rows(0)
    await page.fill('input', '')
    await rows(12)
    assert(!requests.some(([p]) => p.includes('sql-wasm')))
    await page.click('[data-mode=sql]')
    assert.deepEqual(await rows(8), expected)
    assert(requests.some(([p]) => p.endsWith('.wasm')))
    await page.fill('textarea', 'SELECT count(*) FROM sections')
    await page.click('#run')
    assert.deepEqual(await rows(1), ['12'])
    assert.match(await page.locator('#size').textContent(), / 0 B$/)
    await page.selectOption('#version', '1.0')
    await page.waitForFunction(
      () => document.querySelector('#rows td')?.textContent === '11',
    )
    await page.fill('textarea', 'DELETE FROM sections')
    await page.click('#run')
    await page.waitForFunction(() =>
      document.querySelector('output').textContent.includes('SELECT'),
    )
    await page.click('[data-view="sql"]')
    await rows(3)
    assert.deepEqual(
      await page.locator('#rows td:last-child').allTextContents(),
      ['7', '3', '1'],
    )
    await page.click('[data-view="search"]')
    assert.equal(await page.inputValue('input'), 'SQL')
    await page.waitForFunction(() => document.querySelector('#rows a'))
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
    await rows(8)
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
