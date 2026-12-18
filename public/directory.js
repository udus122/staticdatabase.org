const $ = (selector) => document.querySelector(selector)
const { id, home, page } = $('main').dataset
const labels = JSON.parse($('#labels').textContent)
const lang = document.documentElement.lang
const root = new URL('/data/' + lang + '/', location.origin).href
const sqlPage = page === 'explore'
const tools = page === 'ecosystem'
const status = $(sqlPage ? '#sql-status' : '#count')
function node(tag, text) {
  const el = document.createElement(tag)
  if (text != null) el.textContent = text
  return el
}
function link(text, url) {
  const el = node('a', text)
  el.href = url
  return el
}
$('nav a[href="' + home + page + '/"]')?.setAttribute('aria-current', 'page')
let worker,
  timeout,
  seq = 0
function failed() {
  clearTimeout(timeout)
  worker?.terminate()
  worker = null
  $('#run').disabled = false
  status.textContent = labels.loadError + ' '
  const retry = node('button', labels.retry)
  retry.onclick = run
  status.append(retry)
}
function run() {
  if (!worker) worker = new Worker('/worker.js')
  clearTimeout(timeout)
  status.textContent = labels.loading
  $('#run').disabled = true
  $('#sql-results').replaceChildren()
  timeout = setTimeout(failed, 15000)
  worker.onerror = failed
  worker.onmessage = ({ data }) => {
    if (data.seq !== seq) return
    clearTimeout(timeout)
    $('#run').disabled = false
    if (data.error) {
      if (!sqlPage) return failed()
      status.textContent = labels[data.error] || labels.sqlError
      return
    }
    if (sqlPage) renderSQL(data)
    else directory(data.tables)
  }
  worker.postMessage({
    id,
    root,
    seq: ++seq,
    mode: sqlPage ? 'explore' : 'catalog',
    sql: $('textarea').value,
  })
}
function count(n) {
  return lang === 'ja' ? n + ' 件' : n + (n === 1 ? ' result' : ' results')
}
function directory({ technologies, showcases, showcase_technologies: joins }) {
  const search = $('#filter'),
    category = $('#category'),
    technology = $('#technology')
  const names = tools ? labels.categories : labels.kinds
  const techs = new Map(technologies.map((t) => [t.id, t]))
  const related = new Map(technologies.map((t) => [t.id, []]))
  const cases = new Map(showcases.map((s) => [s.id, []]))
  for (const pair of joins) {
    related.get(pair.technology_id).push(pair.showcase_id)
    cases.get(pair.showcase_id).push(techs.get(pair.technology_id))
  }
  const records = tools ? technologies : showcases
  const group = (row) => (tools ? row.category : row.kind)
  category.add(new Option(labels.all, ''))
  for (const [key, text] of Object.entries(names))
    if (records.some((r) => group(r) === key))
      category.add(new Option(text, key))
  technology.add(new Option(labels.allToolsFilter, ''))
  for (const t of technologies)
    if (tools || related.get(t.id).length)
      technology.add(new Option(t.name, t.id))
  function restore() {
    const query = new URLSearchParams(location.search)
    search.value = query.get('q') || ''
    for (const [key, control] of [
      ['tech', technology],
      ['category', category],
    ]) {
      control.value = query.get(key) || ''
      if (control.selectedIndex < 0) control.selectedIndex = 0
    }
    render()
  }
  function card(r) {
    const item = node('li')
    const top = node('div')
    const heading = node('h2')
    const title = link((r.name || r.title) + ' ↗', r.url)
    if (tools) {
      const icon = node('span')
      icon.className = 'mark'
      icon.setAttribute('aria-hidden', 'true')
      if (r.logo) {
        const img = node('img')
        img.src = r.logo
        img.alt = ''
        icon.append(img)
      } else icon.textContent = r.name.split(' ').at(-1)[0]
      heading.append(icon)
    }
    heading.append(title)
    top.append(node('span', names[group(r)]))
    if (!tools) top.append(node('span', r.publisher))
    const links = node('div')
    links.className = 'related'
    if (tools) {
      if (r.wasm) links.append(link('DuckDB-Wasm ↗', r.wasm))
      const n = related.get(r.id).length
      if (n)
        links.append(
          link(
            labels.stories + ' (' + n + ') →',
            home + 'showcase/?tech=' + r.id,
          ),
        )
    } else
      for (const t of cases.get(r.id))
        links.append(link(t.name, home + 'ecosystem/?tech=' + t.id))
    item.append(top, heading, node('p', r.description))
    if (links.childElementCount) item.append(links)
    return item
  }
  function render() {
    const term = search.value.trim().toLowerCase()
    const query = new URLSearchParams()
    if (term) query.set('q', search.value)
    if (category.value) query.set('category', category.value)
    if (technology.value) query.set('tech', technology.value)
    const suffix = query.size ? '?' + query : ''
    history.replaceState(null, '', location.pathname + suffix)
    $('.language').search = suffix
    technology.hidden = tools && !technology.value
    $('#reset').hidden = !query.size
    const visible = records.filter((r) => {
      if (category.value && group(r) !== category.value) return false
      const associated = tools ? [r] : cases.get(r.id)
      if (
        technology.value &&
        !associated.some((t) => t.id === technology.value)
      )
        return false
      return [
        r.title,
        r.publisher,
        r.description,
        names[group(r)],
        ...associated.map((t) => t.name),
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
    status.textContent = visible.length
      ? count(visible.length)
      : labels.noResults
    $('#cards').replaceChildren(...visible.map(card))
  }
  $('#reset').onclick = () => {
    search.value = category.value = technology.value = ''
    render()
    search.focus()
  }
  search.oninput = category.onchange = technology.onchange = render
  restore()
}
function renderSQL({ columns, values }) {
  status.textContent = count(values.length)
  const table = node('table')
  for (const [index, record] of [columns, ...values].entries()) {
    const tr = table.insertRow()
    for (const v of record) tr.append(node(index ? 'td' : 'th', v ?? 'NULL'))
  }
  $('#sql-results').replaceChildren(table)
}
if (sqlPage) {
  const examples = {
    links: `SELECT t.name, s.title, s.publisher
FROM technologies t
JOIN showcase_technologies st ON st.technology_id = t.id
JOIN showcases s ON s.id = st.showcase_id
ORDER BY t.name, s.title`,
    tools: `SELECT category, COUNT(*) AS total
FROM technologies
GROUP BY category
ORDER BY total DESC`,
    guide: `SELECT category, title
FROM sections
ORDER BY category, title`,
  }
  const buttons = document.querySelectorAll('[data-example]')
  const sample = $('#duck-sql')
  const copy = $('#copy-duck')
  const attach = `ATTACH 'ducklake:${root}versions/${id}/metadata.db' AS static_site (
  DATA_PATH '${root}tables/',
  OVERRIDE_DATA_PATH true, READ_ONLY
);`
  $('#local-only').hidden = !['localhost', '127.0.0.1', '[::1]'].includes(
    location.hostname,
  )
  let reset
  function selectExample(button) {
    for (const b of buttons)
      b.setAttribute('aria-pressed', String(b === button))
    const example = examples[button.dataset.example]
    $('textarea').value = example
    $('#duck-sample').textContent = button.textContent
    // Only adapt the built-in samples. Never copy arbitrary editor SQL into a local session.
    const query = example.replace(
      /(FROM|JOIN) (\w+)/g,
      '$1 static_site.main.$2',
    )
    sample.textContent = attach + '\n\n' + query + ';\n\nDETACH static_site;'
    copy.textContent = labels.copySQL
  }
  copy.onclick = async () => {
    clearTimeout(reset)
    try {
      await navigator.clipboard.writeText(sample.textContent)
      copy.textContent = labels.copiedSQL
    } catch {
      const range = document.createRange()
      range.selectNodeContents(sample)
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
      copy.textContent = labels.manualCopy
    }
    reset = setTimeout(() => {
      copy.textContent = labels.copySQL
    }, 2500)
  }
  for (const b of buttons)
    b.onclick = () => {
      selectExample(b)
      run()
    }
  selectExample(buttons[0])
  $('#run').onclick = run
}
run()
