import { existsSync, readFileSync, readdirSync } from 'node:fs'

const categories = [
  'format',
  'storage',
  'engine',
  'reader',
  'search',
  'runtime',
  'publishing',
]
const kinds = ['article', 'demo', 'project']

function text(value, field) {
  if (typeof value !== 'string' || !value.trim() || value.includes('\0'))
    throw Error(`Missing or invalid ${field}`)
  return value.trim()
}

function translated(value, field, lang) {
  for (const language of ['en', 'ja'])
    text(value?.[language], field + '.' + language)
  return value[lang].trim()
}

function url(value) {
  const parsed = new URL(text(value, 'URL'))
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password)
    throw Error('Expected a public HTTPS URL')
  return value.trim()
}

function records(folder, convert) {
  const dir = 'data/' + folder
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => {
      const path = dir + '/' + name
      try {
        const row = JSON.parse(readFileSync(path, 'utf8'))
        if (
          !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(row.id) ||
          row.id !== name.slice(0, -5)
        )
          throw Error(
            'Expected a lowercase kebab-case id matching the filename',
          )
        return convert(row)
      } catch (error) {
        throw Error(path + ': ' + error.message, { cause: error })
      }
    })
}

export function loadCatalog(lang) {
  if (!['ja', 'en'].includes(lang)) throw Error('Unknown language')
  const technologies = records('technologies', (row) => {
    if (!categories.includes(row.category)) throw Error('Unknown category')
    const logo = row.logo ?? ''
    if (
      logo !== '' &&
      (typeof logo !== 'string' ||
        !/^\/logos\/[\w.-]+\.(png|svg|jpg|jpeg|webp)$/.test(logo) ||
        !existsSync('public' + logo))
    )
      throw Error('Invalid or missing logo')
    return {
      id: row.id,
      name: text(row.name, 'name'),
      category: row.category,
      url: url(row.url),
      logo,
      wasm: row.wasm == null ? '' : url(row.wasm),
      description: translated(row.description, 'description', lang),
    }
  })
  const ids = new Set(technologies.map((t) => t.id))
  const showcase_technologies = []
  const showcases = records('showcases', (row) => {
    if (!kinds.includes(row.kind)) throw Error('Unknown showcase kind')
    if (
      !Array.isArray(row.technologies) ||
      !row.technologies.length ||
      new Set(row.technologies).size !== row.technologies.length
    )
      throw Error('Expected one or more distinct technology ids')
    for (const id of row.technologies) {
      if (!ids.has(id)) throw Error('Unknown technology: ' + id)
      showcase_technologies.push({ showcase_id: row.id, technology_id: id })
    }
    return {
      id: row.id,
      title: translated(row.title, 'title', lang),
      description: translated(row.description, 'description', lang),
      url:
        row.url === '/fdl/'
          ? lang === 'ja'
            ? '/ja/fdl/'
            : '/fdl/'
          : url(row.url),
      publisher: text(row.publisher, 'publisher'),
      kind: row.kind,
    }
  })
  return { technologies, showcases, showcase_technologies }
}
