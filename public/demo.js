const $ = (selector) => document.querySelector(selector)
const demo = $('#demo').dataset,
  sql = $('textarea'),
  search = $('#lookup input'),
  output = $('output')
const messages = JSON.parse($('#messages').textContent)
const ja = document.documentElement.lang === 'ja'
const headings = new Map(messages.headings)
function sectionLink(value) {
  const link = document.createElement('a')
  link.href = '../#' + headings.get(value)
  link.textContent = value
  return link
}
function show({ columns, values, error, matches, guideCount }) {
  if (matches && search.value === selectedTerm)
    $('#live').textContent = countLabel(guideCount)
  if (error && mode === 'search' && search.value === selectedTerm)
    $('#live').textContent = '—'
  if (matches) values = matches

  clearTimeout(timeout)
  $('#rows').replaceChildren()
  output.textContent =
    error ||
    values.length + (ja ? ' 件' : values.length === 1 ? ' row' : ' rows')
  if (error) return
  if (matches) {
    const term = search.value.trim()
    if (!matches.length)
      $('#rows').textContent = term ? messages.empty : messages.clear
    for (const { title, body, source, path } of matches) {
      const item = document.createElement('div')
      item.className = 'match'
      const excerpt = document.createElement('p')
      const index = body.toLowerCase().indexOf(term.toLowerCase())
      const start = Math.max(0, index - (ja ? 20 : 40))
      const end = Math.max(0, index) + term.length + (ja ? 43 : 80)
      if (start) excerpt.append('…')
      if (index >= 0) {
        const mark = document.createElement('mark')
        mark.textContent = body.slice(index, index + term.length)
        excerpt.append(
          body.slice(start, index),
          mark,
          body.slice(index + term.length, end),
        )
      } else excerpt.append(body.slice(0, end))
      if (end < body.trim().length) excerpt.append('…')
      const link = source ? document.createElement('a') : sectionLink(title)
      if (source) {
        link.href = path
        link.textContent = source + ' · ' + title
        item.dataset.source = source
      }
      item.append(link, excerpt)
      $('#rows').append(item)
    }
    return
  }
  const table = document.createElement('table')
  for (const [index, row] of [columns, ...values].entries()) {
    const tr = table.insertRow()
    for (const [column, value] of row.entries()) {
      const cell = document.createElement(index ? 'td' : 'th')
      if (index && columns[column] === 'title' && headings.has(value)) {
        cell.append(sectionLink(value))
      } else cell.textContent = value ?? 'NULL'
      tr.append(cell)
    }
  }
  $('#rows').append(table)
}
const tabs = document.querySelectorAll('.tabs button')
const root = new URL(
  '/data/' + document.documentElement.lang + '/',
  location.origin,
).href
let worker,
  timeout,
  seq = 0,
  mode = 'search'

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
  $('#run').hidden = mode !== 'sql'
  $('#run').textContent = '▶  ' + messages.run
  output.textContent = messages.running
  timeout = setTimeout(() => fail(messages.timeout), 12000)
  worker.postMessage({
    root,
    id: demo.id,
    mode,
    term: search.value,
    sql: sql.value,
    seq: ++seq,
  })
}
function load() {
  const id = demo.id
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
    if (total === previous && !data.error)
      $('#size').textContent = messages.reuse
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
  $('#comparison').hidden = mode !== 'search' || !selectedTerm
  tabs.forEach((tab) =>
    tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode)),
  )
  $('#lookup').hidden = mode !== 'search'
  sql.hidden = mode !== 'sql'

  $('#hint').textContent = {
    sql: messages.hint,

    search: messages.searchHint,
  }[mode]
  run()
}
tabs.forEach((tab) => (tab.onclick = () => switchMode(tab.dataset.mode)))
$('#run').onclick = run
const choices = document.querySelectorAll('.choices button')
let selectedTerm = 'CDN',
  recorded
const countLabel = (n) =>
  n == null ? '—' : n + (ja ? ' 件' : n === 1 ? ' match' : ' matches')
function displayRecorded() {
  for (const key of ['cli', 'edge'])
    $('#' + key).textContent = countLabel(recorded?.[key]?.[selectedTerm])
}
fetch(root + 'verified.json')
  .then((r) => r.json())
  .then((result) => {
    if (result.id === demo.id) recorded = result
    displayRecorded()
  })
  .catch(displayRecorded)
$('#command').textContent = 'node cli.mjs "' + root + '" ' + demo.id
function selectTerm(term) {
  if (term !== search.value) search.value = term
  selectedTerm = Array.from(choices).some(
    (button) => button.textContent === term,
  )
    ? term
    : null
  for (const button of choices)
    button.setAttribute('aria-pressed', String(button.textContent === term))
  displayRecorded()
  $('#live').textContent = '…'
  switchMode('search')
}
for (const button of choices)
  button.onclick = () => selectTerm(button.textContent)
const audience = $('#audience')
function updateScale() {
  const n = 10 ** Number(audience.value)
  $('#people').textContent = n.toLocaleString()
  audience.setAttribute('aria-valuetext', n.toLocaleString())
  $('#jobs').textContent = (5 * n).toLocaleString()
}
audience.oninput = updateScale
updateScale()
search.oninput = () => selectTerm(search.value)
search.onfocus = () => {
  if (selectedTerm) search.select()
}
sql.onkeydown = (e) => {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) run()
}
switchMode('search')
