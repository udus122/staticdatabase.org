import types from '../../types.json'

export type Lang = 'en' | 'ja'
type Localized<T> = T extends { en: string; ja: string }
  ? string
  : T extends readonly (infer U)[]
    ? Localized<U>[]
    : T extends object
      ? { [K in keyof T]: Localized<T[K]> }
      : T

function localize(value: unknown, lang: Lang): unknown {
  if (Array.isArray(value)) return value.map((item) => localize(item, lang))
  if (typeof value !== 'object' || value === null) return value
  if ('en' in value && 'ja' in value) return value[lang]
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, localize(item, lang)]),
  )
}

export type TypesGuide = Localized<typeof types>

export function loadTypes(lang: Lang) {
  return localize(types, lang) as TypesGuide
}

// Text shown on the page, without URLs and IDs, for site search.
export function searchText(guide: TypesGuide) {
  const { choose, mechanism, combine, versions } = guide
  const names = (items: { name: string }[]) => items.map(({ name }) => name)
  const examples = (items: { name: string; note: string }[]) =>
    items.flatMap(({ name, note }) => [name, note])
  return [
    guide.lead,
    guide.note,
    choose.title,
    guide.details,
    ...guide.types.flatMap((type) => [
      type.name,
      type.task,
      ...names(type.formats),
      ...names(type.readers),
      type.how,
      type.caution,
      ...examples([type.example]),
      ...names(type.datasets?.items ?? []),
    ]),
    mechanism.title,
    mechanism.intro,
    ...mechanism.steps.flatMap(({ title, body }) => [title, body]),
    ...mechanism.notes,
    combine.title,
    combine.intro,
    ...combine.patterns.flatMap(({ title, body, examples: items }) => [
      title,
      body,
      ...examples(items),
    ]),
    versions.title,
    versions.body,
    ...examples(versions.examples),
  ].join(' ')
}
