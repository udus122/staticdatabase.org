import { getEntry } from 'astro:content'
import { execFileSync } from 'node:child_process'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { toString as nodeText } from 'mdast-util-to-string'
import en from '../../ui.en.json'
import ja from '../../ui.ja.json'
import { loadCatalog } from './catalog'

function parseGuide(markdown: string, ui: typeof en | typeof ja) {
  const sections: {
    title: string
    category: string
    body: string
    anchor: string
    topic?: string
    story?: { label: string; url: string }
  }[] = []
  const groups: { title: string; description: string }[] = []
  const intro: string[] = []
  let heading = '',
    category = '',
    limitsIntro = ''
  // Keep existing numbered links when features move out of the benefits list.
  let sectionNumber = 0
  let questionNumber = 0
  let topic = ''
  const topics: string[] = []
  let current: (typeof sections)[number] | undefined
  for (const node of fromMarkdown(markdown).children) {
    if (node.type === 'heading') {
      const title = nodeText(node)
      if (node.depth === 2) {
        category = title === ui.why ? ui.principles : title
        if (category === ui.uses) sectionNumber = 6
        // The original 20 questions occupied section-13 through section-32.
        if (category === ui.limits) sectionNumber = 32
        current = undefined
      } else if (category === ui.faq && node.depth === 3) {
        topic = title
        topics.push(topic)
        current = undefined
      } else if (category && node.depth === (category === ui.faq ? 4 : 3)) {
        current = {
          title,
          category,
          body: '',
          topic: category === ui.faq ? topic : undefined,
          anchor:
            category === ui.faq
              ? `question-${++questionNumber}`
              : category === ui.features
                ? `feature-${sections.length + 1}`
                : `section-${++sectionNumber}`,
        }
        sections.push(current)
      } else if (node.depth === 3) heading = title
    } else if (node.type === 'paragraph') {
      const first = node.children[0]
      if (
        current?.category === ui.uses &&
        first?.type === 'link' &&
        node.children.length === 1
      ) {
        current.story = { label: nodeText(first), url: first.url }
      } else if (current) current.body += `${nodeText(node)}\n`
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
  for (const name of [ui.features, ui.principles, ui.uses, ui.faq, ui.limits]) {
    if (!sections.some((s) => s.category === name))
      throw Error(`Missing guide category: ${name}`)
  }
  return {
    intro: intro.join('\n').split('\n'),
    heading,
    groups,
    sections,
    limitsIntro,
    topics,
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
  const details = new Map(Object.entries(ui.archDetails))
  const withDetails = (category: string) =>
    guide.sections
      .filter((s) => s.category === category)
      .map((section) => {
        const detail = details.get(section.title)
        if (!detail)
          throw Error(`Missing architecture detail for ${section.title}`)
        return { ...section, detail }
      })
  const features = guide.sections.filter((s) => s.category === ui.features)
  const benefits = withDetails(ui.principles)
  const limits = withDetails(ui.limits)
  const catalog = await loadCatalog(lang)
  const links = new Set(
    catalog.showcases.map((s) => `${home}resources/#${s.id}`),
  )
  for (const section of guide.sections) {
    if (section.category === ui.uses && !links.has(section.story?.url ?? ''))
      throw Error(`Missing resource for ${section.title}`)
  }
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
  const aspects = [
    'Source',
    'Workload',
    'Layout',
    'Engine',
    'Storage / Delivery',
    'Runtime',
  ]
  const design = aspects.map((name, i) => {
    const [question, answer] = ui.designQuestions[i]
    return { name, question, answer }
  })
  const searchData = {
    id,
    home,
    architecture: {
      title: guide.heading,
      body: [
        guide.intro[0],
        ui.comparison.title,
        ui.comparison.client,
        ...ui.comparison.runtimes,
        ...ui.comparison.rows.flat(),
        ...ui.limitHeaders,
        ...ui.archSteps,
        ui.archFlow,
        ui.archSelection,
        ui.features,
        ui.why,
        ui.archLimits,
        ...guide.groups.map((g) => g.title),
        ...ui.archChoices.flat(),
        ...features.map(({ title, body }) => `${title} ${body}`),
        ...[...benefits, ...limits].map(({ title, detail }) =>
          [title, 'reason' in detail ? detail.reason : '', detail.body].join(
            ' ',
          ),
        ),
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
      ui.designTitle,
      ...design.flatMap(({ name, question, answer }) => [
        name,
        question,
        answer,
      ]),
    ].join(' '),
    loading: ui.loading,
    empty: ui.empty,
    failed: ui.failed,
    headings: guide.sections.map((s) => [
      s.title,
      s.category === ui.features
        ? `architecture/#${s.anchor}`
        : s.category === ui.faq
          ? `faq/#${s.anchor}`
          : `#${s.anchor}`,
    ]),
    definition: ui.definition,
    intro: guide.intro.join('\n'),
  }
  return {
    lang,
    home,
    ui,
    id,
    design,
    searchData,
    guide,
    features,
    benefits,
    limits,
    technologies: catalog.technologies,
  }
}

export type Site = Awaited<ReturnType<typeof loadSite>>
