import types from '../../patterns.json'
import sdb from '../../sdb.json'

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

export function loadSdb(lang: Lang) {
  return localize(sdb, lang) as Localized<typeof sdb>
}

export function sdbSearchText({
  lead,
  usage,
  features,
  support,
}: Localized<typeof sdb>) {
  return [
    lead,
    usage.title,
    ...usage.steps.flatMap(({ title, body }) => [title, body]),
    features.title,
    ...features.items.flatMap(({ title, body }) => [title, body]),
    support.title,
    ...support.rows.flatMap(({ call, body }) => [call, body]),
    support.note,
    support.hybrid,
  ].join(' ')
}

// Text shown on the page, without URLs and IDs, for site search.
export function searchText(guide: TypesGuide) {
  const { choose, mechanism, versions } = guide
  const names = (items: { name: string }[]) => items.map(({ name }) => name)
  const examples = (items: { name: string; note: string }[]) =>
    items.flatMap(({ name, note }) => [name, note])
  return [
    guide.lead,
    choose.title,
    guide.details,
    ...guide.types.flatMap((type) => [
      type.name,
      type.task,
      ...names(type.formats),
      ...names(type.readers),
      type.how,
      type.caution,
    ]),
    mechanism.title,
    mechanism.intro,
    ...mechanism.steps.flatMap(({ title, body }) => [title, body]),
    ...mechanism.notes,
    versions.title,
    versions.body,
    ...examples(versions.examples),
  ].join(' ')
}
