const header = document.querySelector('body > header')
function updateHeader() {
  header.classList.toggle('compact', window.scrollY > 16)
}
updateHeader()
window.addEventListener('scroll', updateHeader, { passive: true })
new ResizeObserver(() => {
  document.documentElement.style.setProperty(
    '--header-height',
    header.offsetHeight + 'px',
  )
}).observe(header)

const box = document.querySelector('.site-search')
const input = box.querySelector('input')
const config = JSON.parse(box.querySelector('#site-data').textContent)
const headings = new Map(config.headings)
const lang = document.documentElement.lang
const root = new URL('/data/' + lang + '/', location.origin).href
function mountSearch(container, inline) {
  const input = container.querySelector('input')
  const panel = inline ? container : container.querySelector('#site-results')
  const status = panel.querySelector('[role=status]')
  const hits = panel.querySelector('.hits')
  const hint = status.textContent
  let bytes = 0
  let worker,
    timer,
    seq = 0

  function close() {
    clearTimeout(timer)
    seq++
    if (inline) {
      hits.replaceChildren()
      status.textContent = hint
    } else panel.hidden = true
  }
  function fail() {
    worker?.terminate()
    bytes = 0
    worker = null
    status.textContent = config.failed
  }
  function show(matches, term, stats) {
    const key = term.toLowerCase()
    const pages = [
      { title: config.definition, body: config.intro, url: '#what' },
      {
        title: config.demoTitle,
        body: config.demoText,
        url: 'fdl/',
      },
    ]
    const results = [
      ...pages.filter((p) =>
        (p.title + ' ' + p.body).toLowerCase().includes(key),
      ),
      ...matches,
    ]
    status.textContent = results.length
      ? lang === 'ja'
        ? results.length + ' 件'
        : results.length + (results.length === 1 ? ' result' : ' results')
      : config.empty
    if (inline) {
      const total = stats.metadata + stats.parquet
      const amount = (total - bytes).toLocaleString() + ' B'
      const reused = bytes === total
      bytes = total
      const detail =
        lang === 'ja'
          ? reused
            ? '読み込んだデータを再利用しました（追加取得 0 B）。'
            : '検索用データを ' + amount + ' 読み込みました。'
          : reused
            ? 'Reused the data in your browser (0 B downloaded).'
            : 'Loaded ' + amount + ' of search data.'
      status.textContent += ' · ' + detail
    }
    for (const row of results) {
      const link = document.createElement('a')
      link.href =
        config.home +
        (row.url ?? row.path?.slice(3) ?? '#' + headings.get(row.title))
      const title = document.createElement('strong')
      title.textContent = row.title
      const source = document.createElement('span')
      source.textContent = row.source || row.category || 'Static Database'
      const snippet = document.createElement('div')
      const index = row.body.toLowerCase().indexOf(key)
      const start = Math.max(0, index - (lang === 'ja' ? 16 : 32))
      const end = start + (lang === 'ja' ? 66 : 120) + term.length
      if (start) snippet.append('…')
      if (index >= 0) {
        const mark = document.createElement('mark')
        mark.textContent = row.body.slice(index, index + term.length)
        snippet.append(
          row.body.slice(start, index),
          mark,
          row.body.slice(index + term.length, end),
        )
      } else snippet.append(row.body.slice(0, end))
      if (end < row.body.trim().length) snippet.append('…')
      link.append(source, title, snippet)
      hits.append(link)
    }
    if (!inline) panel.scrollTop = 0
  }
  function search() {
    close()
    const term = input.value.trim()
    if (!term) return
    hits.replaceChildren()
    status.textContent = config.loading
    panel.hidden = false
    timer = setTimeout(() => {
      worker ??= new Worker('/worker.js')
      worker.onerror = fail
      worker.onmessage = ({ data }) => {
        if (data.seq !== seq) return
        if (data.error) return fail()
        show(data.matches, term, data.stats)
      }
      worker.postMessage({ id: config.id, root, mode: 'search', term, seq })
    }, 100)
  }
  input.addEventListener('input', search)
  if (inline) return
  input.addEventListener('focus', () => {
    if (panel.hidden) search()
  })
  input.addEventListener('click', () => {
    if (panel.hidden) search()
  })
  box.addEventListener('keydown', (event) => {
    if (event.isComposing || panel.hidden) return
    if (event.key === 'Escape') {
      event.preventDefault()
      input.focus()
      close()
    } else if (event.key === 'Enter' && event.target === input) {
      hits.firstElementChild?.click()
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault()
      const items = [input, ...hits.children]
      const step = event.key === 'ArrowDown' ? 1 : -1
      items[
        (items.indexOf(event.target) + step + items.length) % items.length
      ].focus()
    }
  })
  document.addEventListener('pointerdown', (e) => {
    if (!box.contains(e.target)) close()
  })
  box.addEventListener('focusout', (e) => {
    if (!box.contains(e.relatedTarget)) close()
  })
  hits.addEventListener('click', close)
}
mountSearch(box, false)
const demo = document.querySelector('#demo')
if (demo) mountSearch(demo, true)

const navigation = header.querySelector('nav')
const menuButton = disclosure(
  navigation,
  'site-menu',
  lang === 'ja' ? 'メニュー' : 'Menu',
  '<path d="M3 5h18M3 12h18M3 19h18"/>',
)
const searchButton = disclosure(
  box,
  'search-box',
  input.placeholder,
  '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
)

function disclosure(target, id, label, icon) {
  const button = document.createElement('button')
  target.id = id
  button.className = 'header-toggle'
  button.setAttribute('aria-controls', id)
  button.setAttribute('aria-expanded', 'false')
  button.setAttribute('aria-label', label)
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`
  target.before(button)
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') === 'false'
    collapse()
    if (open) {
      button.setAttribute('aria-expanded', 'true')
      if (target === box) input.focus()
    }
  })
  return button
}
function collapse() {
  menuButton.setAttribute('aria-expanded', 'false')
  searchButton.setAttribute('aria-expanded', 'false')
}
header.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || event.isComposing) return
  const active = header.querySelector('.header-toggle[aria-expanded="true"]')
  if (active) {
    collapse()
    active.focus()
  }
})
header.addEventListener('click', (event) => {
  if (event.target.closest('a')) collapse()
})
document.addEventListener('pointerdown', (event) => {
  if (!header.contains(event.target)) collapse()
  else if (box.contains(event.target))
    menuButton.setAttribute('aria-expanded', 'false')
})
document.addEventListener('focusin', (event) => {
  if (!header.contains(event.target)) collapse()
})
for (const width of [620, 1080]) {
  matchMedia(`(max-width: ${width}px)`).addEventListener('change', collapse)
}
