import { getEntry } from 'astro:content'
import { execFileSync } from 'node:child_process'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { toString as nodeText } from 'mdast-util-to-string'
import en from '../../ui.en.json'
import ja from '../../ui.ja.json'
import { loadCatalog } from './catalog'

function parseGuide(markdown: string, ui: typeof en) {
  const sections: {
    title: string
    category: string
    body: string
    anchor: string
  }[] = []
  const groups: { title: string; description: string }[] = []
  const intro: string[] = []
  let heading = '',
    category = '',
    limitsIntro = ''
  let current: (typeof sections)[number] | undefined
  for (const node of fromMarkdown(markdown).children) {
    if (node.type === 'heading') {
      const title = nodeText(node)
      if (node.depth === 2) {
        category = title === ui.why ? ui.principles : title
        current = undefined
      } else if (node.depth === 3 && category) {
        current = {
          title,
          category,
          body: '',
          anchor: `section-${sections.length + 1}`,
        }
        sections.push(current)
      } else if (node.depth === 3) heading = title
    } else if (node.type === 'paragraph') {
      if (current) current.body += `${nodeText(node)}\n`
      else if (category === ui.limits) limitsIntro = nodeText(node)
      else if (!category) {
        intro.push(
          node.children
            .map((child) => (child.type === 'break' ? '\n' : nodeText(child)))
            .join(''),
        )
      }
    } else if (node.type === 'list' && !category) {
      for (const item of node.children) {
        const paragraph = item.children[0]
        if (
          paragraph?.type !== 'paragraph' ||
          paragraph.children[0]?.type !== 'strong'
        )
          throw Error('Expected a bold component name')
        groups.push({
          title: nodeText(paragraph.children[0]),
          description: nodeText(paragraph.children.slice(1)).trim(),
        })
      }
    }
  }
  for (const name of [ui.principles, ui.uses, ui.faq, ui.limits]) {
    if (!sections.some((s) => s.category === name))
      throw Error(`Missing guide category: ${name}`)
  }
  return {
    intro: intro.join('\n').split('\n'),
    heading,
    groups,
    sections,
    limitsIntro,
  }
}

export async function loadSite(lang: 'en' | 'ja') {
  const ui = lang === 'ja' ? ja : en
  const home = lang === 'ja' ? '/ja/' : '/'
  for (const key of Object.keys(en) as (keyof typeof en)[]) {
    if (!ui[key]) throw Error(`Missing translation: ${lang}.${key}`)
  }
  const entry = await getEntry('guides', lang)
  if (!entry?.body) throw Error(`Missing guide: ${lang}`)
  const guide = parseGuide(entry.body, ui)
  const catalog = await loadCatalog(lang)
  const sections = guide.sections.map(({ title, category, body }) => ({
    title,
    category,
    body,
  }))
  const id: string = JSON.parse(
    execFileSync('.venv/bin/python', ['build_data.py', lang], {
      input: JSON.stringify({ sections, ...catalog }),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'inherit'],
    }),
  )
  const searchData = {
    id,
    home,
    architecture: {
      title: guide.heading,
      body: [
        guide.intro[0],
        ui.archIntro,
        ...ui.archSteps,
        ui.archFlow,
        ui.archPreview + ui.archPreviewText,
        ...guide.groups.map((g) => g.title),
        ...ui.archChoices,
      ].join(' '),
      url: 'architecture/',
    },
    demoTitle: ui.query,
    demoText: [
      ui.pitch,
      ui.stackTitle,
      ui.buildOverview,
      ...Object.entries(ui.stack).map(([name, role]) => `${role} — ${name}`),
      ui.stepsTitle,
      ui.searchBody,
    ].join(' '),
    loading: ui.loading,
    empty: ui.empty,
    failed: ui.failed,
    headings: guide.sections.map((s) => [s.title, s.anchor]),
    definition: ui.definition,
    intro: guide.intro.join('\n'),
  }
  return {
    lang,
    home,
    ui,
    id,
    searchData,
    guide,
    technologies: catalog.technologies,
  }
}

export type Site = Awaited<ReturnType<typeof loadSite>>
