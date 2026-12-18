import { defineCollection } from 'astro:content'
import { existsSync } from 'node:fs'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
const text = z
  .string()
  .trim()
  .min(1)
  .refine((value) => !value.includes('\0'))
const translated = z.object({ en: text, ja: text })
const https = text.refine((value) => {
  if (!URL.canParse(value)) return false
  const url = new URL(value)
  return url.protocol === 'https:' && !url.username && !url.password
}, 'Expected a public HTTPS URL')

function entries(folder: string) {
  return glob({
    base: `./data/${folder}`,
    pattern: '*.json',
    generateId({ entry, data }) {
      if (typeof data.id !== 'string' || entry !== `${data.id}.json`) {
        throw Error(`${folder}/${entry}: expected filename to match id`)
      }
      return entry.slice(0, -5)
    },
  })
}

const technologies = defineCollection({
  loader: entries('technologies'),
  schema: z.object({
    id,
    name: text,
    category: z.enum([
      'format',
      'storage',
      'engine',
      'reader',
      'runtime',
      'publishing',
    ]),
    url: https,
    logo: z
      .string()
      .regex(/^\/logos\/[\w.-]+\.(png|svg|jpg|jpeg|webp)$/)
      .refine((path) => existsSync(`static${path}`), 'Missing logo')
      .or(z.literal(''))
      .nullish(),
    wasm: https.nullish(),
    description: translated,
  }),
})

const showcases = defineCollection({
  loader: entries('showcases'),
  schema: z.object({
    id,
    title: translated,
    description: translated,
    url: z.union([z.literal('/fdl/'), https]),
    publisher: text,
    kind: z.enum(['article', 'demo', 'project', 'paper', 'slides', 'video']),
    technologies: z
      .array(id)
      .min(1)
      .refine(
        (ids) => new Set(ids).size === ids.length,
        'Duplicate technology',
      ),
  }),
})

const guides = defineCollection({
  loader: glob({
    base: '.',
    pattern: 'concept{,.ja}.md',
    generateId: ({ entry }) => (entry === 'concept.md' ? 'en' : 'ja'),
  }),
})

export const collections = { technologies, showcases, guides }
