import type { APIRoute } from 'astro'

export const GET: APIRoute = ({ site }) => {
  const urls = ['/', '/ja/'].flatMap((base) =>
    [
      '',
      'architecture/',
      'architecture/types/',
      'sdb/',
      'faq/',
      'ecosystem/',
      'resources/',
      'fdl/',
    ].map((path) => `<url><loc>${new URL(base + path, site)}</loc></url>`),
  )
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  )
}
