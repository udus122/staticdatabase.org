const header = document.querySelector('body > header')
function updateHeader() {
  header.classList.toggle('compact', window.scrollY > 16)
}
updateHeader()
window.addEventListener('scroll', updateHeader, { passive: true })
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--header-height', header.offsetHeight + 'px')
}).observe(header)

const box = document.querySelector('.site-search')
const input = box.querySelector('input')
const panel = box.querySelector('#site-results')
const status = panel.querySelector('[role=status]')
const hits = panel.querySelector('.hits')
const config = JSON.parse(box.querySelector('#site-data').textContent)
const headings = new Map(config.headings)
const lang = document.documentElement.lang
const root = new URL('/data/' + lang + '/', location.origin).href
let worker,
  timer,
  seq = 0

function close() {
  clearTimeout(timer)
  seq++
  panel.hidden = true
}
function fail() {
  worker?.terminate()
  worker = null
  status.textContent = config.failed
}
function show(matches, term) {
  const key = term.toLowerCase()
  const pages = [
    { title: config.definition, body: config.intro, url: '#what' },
    {
      title: 'FDL × FDL.js',
      body:
        lang === 'ja'
          ? 'サイト内検索と SQL のデモ'
          : 'Site search and SQL demo',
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
  panel.scrollTop = 0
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
      show(data.matches, term)
    }
    worker.postMessage({ id: config.id, root, mode: 'search', term, seq })
  }, 100)
}
input.addEventListener('input', search)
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
