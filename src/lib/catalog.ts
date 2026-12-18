import { getCollection } from 'astro:content'

// Keep the original JSON filenames' order for stable FDL snapshots.
function byFile(a: { id: string }, b: { id: string }) {
  return `${a.id}.json` < `${b.id}.json` ? -1 : a.id === b.id ? 0 : 1
}

export async function loadCatalog(lang: 'en' | 'ja') {
  const [tools, stories] = await Promise.all([
    getCollection('technologies'),
    getCollection('showcases'),
  ])
  const technologies = tools.sort(byFile).map(({ id, data }) => ({
    id,
    name: data.name,
    category: data.category,
    url: data.url,
    logo: data.logo ?? '',
    wasm: data.wasm ?? '',
    description: data.description[lang],
  }))
  const ids = new Set(technologies.map((tool) => tool.id))
  const showcase_technologies = stories.sort(byFile).flatMap(({ id, data }) =>
    data.technologies.map((technology_id) => {
      if (!ids.has(technology_id))
        throw Error(`${id}: unknown technology ${technology_id}`)
      return { showcase_id: id, technology_id }
    }),
  )
  const showcases = stories.map(({ id, data }) => ({
    id,
    title: data.title[lang],
    description: data.description[lang],
    url: lang === 'ja' && data.url === '/fdl/' ? '/ja/fdl/' : data.url,
    publisher: data.publisher,
    kind: data.kind,
  }))
  return { technologies, showcases, showcase_technologies }
}
