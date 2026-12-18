function revealSection() {
  if (location.hash === '#demo') return location.replace('fdl/')
  const target = document.getElementById(location.hash.slice(1))
  const detail = target?.closest('details')
  if (detail) {
    detail.open = true
    target.scrollIntoView()
  }
}
window.addEventListener('hashchange', revealSection)
revealSection()
