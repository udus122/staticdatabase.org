import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const groups = [
  ['parquet', 'iceberg', 'ducklake', 'delta-lake'],
  ['amazon-s3', 'cloudflare-r2', 'google-cloud-storage', 'azure-blob-storage'],
  ['duckdb', 'datafusion', 'hyparquet', 'icebird'],
]
// The guide owns the layout. Product metadata comes from the catalog.
export function featured(intro, catalog) {
  let n = 0
  const result = intro.replace(
    /<li><strong>.*?<\/strong> .*?(?=<\/li>)/g,
    (heading) => {
      const links = groups[n++].map((id) => {
        const product = catalog.technologies.find((t) => t.id === id)
        if (!product?.logo) throw Error('Missing featured logo for ' + id)
        const { logo, name, url, wasm } = product
        const escape = (value) =>
          value
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
        const link = `<li><a href="${escape(url)}"><img src="${escape(logo)}" alt=""> ${escape(name)}</a>`
        return (
          link +
          (wasm
            ? ` <a href="${escape(wasm)}" title="DuckDB-Wasm">(Wasm)</a>`
            : '') +
          '</li>'
        )
      })
      return heading + '<ul>' + links.join('') + '</ul>'
    },
  )
  if (n !== groups.length) throw Error('Expected three component groups')
  return result
}

export function buildDirectory(dir, vars, id) {
  const template = readFileSync('directory.html', 'utf8')
  const ja = vars.lang === 'ja'
  const labels = JSON.parse(
    readFileSync('directory.' + vars.lang + '.json', 'utf8'),
  )
  for (const page of ['ecosystem', 'showcase', 'explore']) {
    const context = {
      ...vars,
      ...labels,
      id,
      page,
      title: labels[page],
      lead: labels[page + 'Lead'],
      labels: JSON.stringify({
        ...labels,
        loading: vars.loading,
        retry: vars.retry,
        select: vars.select,
        limit: vars.limit,
      }).replaceAll('<', '\\u003c'),
      browseHidden: page === 'explore' ? 'hidden' : '',
      sqlHidden: page === 'explore' ? '' : 'hidden',
      placeholder: page === 'ecosystem' ? labels.findTool : labels.findStory,
      otherPath: (ja ? '/' : '/ja/') + page + '/',
    }
    mkdirSync(dir + '/' + page, { recursive: true })
    writeFileSync(
      dir + '/' + page + '/index.html',
      template.replaceAll(/{{(\w+)}}/g, (_, key) => {
        if (!(key in context)) throw Error('Unknown label ' + key)
        return context[key]
      }),
    )
  }
}
