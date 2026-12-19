function revealSection() {
  if (location.hash === '#demo') return location.replace('fdl/')
  if (document.getElementById('what')) {
    if (location.hash === '#section-5') return location.replace('architecture/#flexibility')
    if (/^#feature-[123]$/.test(location.hash)) return location.replace('architecture/' + location.hash)
  }
  // Route old home-page FAQ links to the closest surviving answer or guide section.
  const old = location.hash.match(/^#section-(1[3-9]|2[0-9]|3[0-2])$/)
  if (old && document.getElementById('what')) {
    const routes = [1, 5, 1, 2, 6, 8, 6, 7, 'architecture/#benefits', 3,
      'fdl/', 3, '#guide', 'ecosystem/', 7, '#section-2', '#section-4',
      'architecture/#feature-1', 5, 4]
    const route = routes[Number(old[1]) - 13]
    return location.replace(typeof route === 'number' ? 'faq/#question-' + route : route)
  }
  const target = document.getElementById(location.hash.slice(1))
  const detail = target?.closest('details')
  if (detail) {
    detail.open = true
    target.scrollIntoView()
  }
}
window.addEventListener('hashchange', revealSection)
revealSection()
