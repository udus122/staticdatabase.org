import { tables } from './database.js'

const $ = (selector) => document.querySelector(selector)
const { home, page } = $('main').dataset
const labels = JSON.parse($('#labels').textContent)
const lang = document.documentElement.lang
const tools = page === 'ecosystem'
const status = $('#count')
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
async function run() {
  status.textContent = labels.loading
  try {
    directory(await tables('main.technologies', 'main.showcases', 'main.showcase_technologies'))
  } catch {
    status.textContent = labels.loadError + ' '
    const retry = node('button', labels.retry)
    retry.onclick = run
    status.append(retry)
  }
}
function count(n) {
  return lang === 'ja' ? n + ' 件' : n + (n === 1 ? ' result' : ' results')
}
function directory({
  'main.technologies': technologies,
  'main.showcases': showcases,
  'main.showcase_technologies': joins,
}) {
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
  technology.add(new Option(labels.allToolsFilter, ''))
  for (const t of technologies)
    if (tools || related.get(t.id).length)
      technology.add(new Option(t.name, t.id))
  const radios = Array.from(category.querySelectorAll('input'))
  function setCategory(value) {
    const selected = radios.find((radio) => radio.value === value) || radios[0]
    selected.checked = true
  }
  let emptyOption
  function restore() {
    const query = new URLSearchParams(location.search)
    if (tools && query.get('category') === 'search') query.set('category', 'engine')
    search.value = query.get('q') || ''
    const requested = query.get('tech') || ''
    // A saved filter can outlive the last resource linked to this technology.
    if (!tools && related.get(requested)?.length === 0) {
      emptyOption = new Option(techs.get(requested).name, requested)
      technology.add(emptyOption)
    }
    technology.value = requested
    if (technology.selectedIndex < 0) technology.selectedIndex = 0
    setCategory(query.get('category') || '')
    render(location.hash)
    const story = !tools && document.getElementById(location.hash.slice(1))
    if (story) {
      story.classList.add('featured-story')
      story.scrollIntoView({ block: 'center' })
    }
  }
  function card(r) {
    const item = node('li')
    if (!tools) item.id = r.id
    const heading = node(tools ? 'h3' : 'h2')
    const title = link(r.name || r.title, r.url)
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
    if (!tools) {
      const top = node('div')
      top.append(node('span', names[group(r)]), node('span', r.publisher))
      item.append(top)
    }
    const links = node('div')
    links.className = 'related'
    if (tools) {
      if (r.wasm) links.append(link('DuckDB-Wasm', r.wasm))
      const n = related.get(r.id).length
      if (n)
        links.append(
          link(
            labels.stories + ' (' + n + ') →',
            home + 'resources/?tech=' + r.id,
          ),
        )
    } else
      for (const t of cases.get(r.id))
        links.append(link(t.name, home + 'ecosystem/?tech=' + t.id))
    item.append(heading, node('p', r.description))
    if (links.childElementCount) item.append(links)
    return item
  }
  function render(fragment = '') {
    if (emptyOption && !emptyOption.selected) {
      emptyOption.remove()
      emptyOption = undefined
    }
    const selected = category.querySelector('input:checked').value
    const term = search.value.trim().toLowerCase()
    const query = new URLSearchParams()
    if (term) query.set('q', search.value)
    if (selected) query.set('category', selected)
    if (technology.value) query.set('tech', technology.value)
    const suffix = query.size ? '?' + query : ''
    const hash = !tools && cases.has(fragment.slice(1)) ? fragment : ''
    history.replaceState(null, '', location.pathname + suffix + hash)
    $('.language').search = suffix
    $('.language').hash = hash
    technology.hidden = tools && !technology.value
    $('#reset').hidden = !query.size
    const visible = records.filter((r) => {
      if (selected && group(r) !== selected) return false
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
        tools ? labels.categoryAliases?.[r.category] : '',
        ...associated.map((t) => t.name),
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
    status.textContent = visible.length
      ? count(visible.length)
      : labels.noResults
    const cards = $('#cards')
    if (!tools) {
      const list = node('ul')
      list.append(...visible.map(card))
      cards.replaceChildren(list)
      return
    }
    const sections = []
    for (const [key, label] of Object.entries(names)) {
      const rows = visible.filter((r) => group(r) === key)
      if (!rows.length) continue
      const section = node('section')
      const heading = node('h2', label)
      heading.lang = 'en'
      heading.append(node('span', rows.length))
      const list = node('ul')
      list.append(...rows.map(card))
      section.append(heading, list)
      sections.push(section)
    }
    cards.replaceChildren(...sections)
  }
  $('#reset').onclick = () => {
    search.value = technology.value = ''
    setCategory('')
    render()
    search.focus()
  }
  search.oninput = category.onchange = technology.onchange = () => render()
  restore()
}
run()
