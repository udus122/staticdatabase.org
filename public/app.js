const $ = (selector) => document.querySelector(selector)
const version = $('#version'),
  sql = $('textarea'),
  search = $('input'),
  output = $('output')
const messages = JSON.parse($('#messages').textContent)
const ja = document.documentElement.lang === 'ja'
const headings = new Map(
  [...document.querySelectorAll('article h3')].map((h) => [
    h.textContent,
    h.id,
  ]),
)
function show({ columns, values, error }) {
  clearTimeout(timeout)
  $('#rows').replaceChildren()
  output.textContent =
    error ||
    values.length + (ja ? ' 件' : values.length === 1 ? ' row' : ' rows')
  if (error) return
  const table = document.createElement('table')
  for (const [index, row] of [columns, ...values].entries()) {
    const tr = table.insertRow()
    for (const [column, value] of row.entries()) {
      const cell = document.createElement(index ? 'td' : 'th')
      if (index && columns[column] === 'title' && headings.has(value)) {
        const link = document.createElement('a')
        link.href = '#' + headings.get(value)
        link.onclick = () => {
          const detail = document
            .getElementById(headings.get(value))
            .closest('details')
          if (detail) detail.open = true
        }
        link.textContent = value
        cell.append(link)
      } else cell.textContent = value ?? 'NULL'
      tr.append(cell)
    }
  }
  $('#rows').append(table)
}
const category = $('#category'),
  tabs = document.querySelectorAll('.tabs button')
const root = new URL(
  '/data/' + document.documentElement.lang + '/',
  location.origin,
).href
let worker,
  timeout,
  seq = 0,
  mode = 'filter'

function fail(error) {
  worker?.terminate()
  worker = null
  show({ error })
  $('#run').hidden = false
  $('#run').textContent = messages.retry
}
function run() {
  if (!worker) return load()
  clearTimeout(timeout)
  $('#rows').replaceChildren()
  $('#value').textContent = category.value
  $('#run').hidden = mode !== 'sql'
  $('#run').textContent = '▶  ' + messages.run
  output.textContent = messages.running
  timeout = setTimeout(() => fail(messages.timeout), 12000)
  worker.postMessage({
    root,
    id: version.selectedOptions[0].dataset.id,
    mode,
    category: category.value,
    term: search.value,
    sql: sql.value,
    seq: ++seq,
  })
}
function drawFlow() {
  const counts = version.selectedOptions[0].dataset.counts
    .split(',')
    .map(Number)
  $('#sourceVersion').textContent = 'v' + version.value
  $('.reply').textContent = messages.answer.replace('{n}', counts[0])
  $('#chart').replaceChildren(
    ...counts.map((n, i) => {
      const bar = document.createElement('span')
      bar.style.width = (n / Math.max(...counts)) * 81 + '%'
      bar.textContent = n
      bar.title = category.options[i].text + ' · ' + n
      return bar
    }),
  )
}
function load() {
  drawFlow()
  worker?.terminate()
  const id = version.selectedOptions[0].dataset.id
  $('#size').textContent = ''
  $('#metrics').textContent = ''
  $('#file').href = root + 'versions/' + id + '/tables.json'
  $('#file').textContent = 'tables.json ↗'
  $('#record').href = root + 'versions/' + id + '/version.json'
  $('#record').textContent = 'FDL · ' + id + ' ↗'
  let previous = null
  worker = new Worker('/worker.js')
  worker.onerror = () => fail(messages.failed)
  worker.onmessage = ({ data }) => {
    if (data.seq !== seq) return
    const { parquet, metadata, ranges, whole } = data.stats
    const total = parquet + metadata
    const label = previous === null ? messages.initial : messages.extra
    $('#size').textContent =
      label + ' ' + (total - (previous ?? 0)).toLocaleString() + ' B'
    previous = total
    $('#metrics').textContent =
      'Parquet ' +
      parquet +
      ' B · ' +
      messages.meta +
      ' ' +
      metadata +
      ' B · ' +
      messages.ranges +
      ' ' +
      ranges +
      ' · ' +
      messages.whole +
      ' ' +
      whole
    if (data.error && mode !== 'sql') return fail(messages.failed)
    if (data.error) return show({ error: messages[data.error] || data.error })
    show(data)
  }
  run()
}
function switchMode(next) {
  mode = next
  tabs.forEach((tab) =>
    tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode)),
  )
  $('#filters').hidden = mode !== 'filter'
  sql.hidden = mode !== 'sql'
  search.hidden = mode !== 'search'
  $('#hint').innerHTML = {
    sql: messages.hint,
    filter: messages.filtered,
    search: messages.searchHint,
  }[mode]
  run()
}
tabs.forEach((tab) => (tab.onclick = () => switchMode(tab.dataset.mode)))
$('#run').onclick = run
version.onchange = load
category.onchange = run
search.oninput = run
sql.onkeydown = (e) => {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) run()
}
$('.cta').onclick = () => switchMode('sql')
switchMode('filter')
for (const link of document.querySelectorAll('[data-view]')) {
  link.onclick = () => {
    if (link.dataset.view === 'sql')
      sql.value =
        'SELECT category, COUNT(*) AS total\nFROM sections GROUP BY category\nORDER BY total DESC;'
    else search.value = 'SQL'
    switchMode(link.dataset.view)
  }
}
