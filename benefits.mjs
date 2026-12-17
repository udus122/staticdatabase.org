// Each sketch illustrates a benefit in the order of the guide.
const sketches = [
  '<path d="M23 30H36V10H52M36 30H52M36 30V50H52"/><rect class="fill" x="4" y="21" width="19" height="18" rx="4"/><rect x="52" y="3" width="21" height="14" rx="3"/><rect x="52" y="23" width="21" height="14" rx="3"/><rect x="52" y="43" width="21" height="14" rx="3"/>',
  '<path d="M7 6V53H73"/><path class="fill" d="M16 15H26V47H16ZM36 27H46V47H36ZM56 39H66V47H56Z"/><path d="M35 6L66 27M66 16V27H55"/>',
  '<rect x="5" y="10" width="50" height="39" rx="5"/><path d="M6 20H55M13 15h2m5 0h2M15 30H32M15 38H26"/><circle class="fill" cx="53" cy="37" r="17"/><path d="m45 37 6 6 11-13"/>',
  '<rect x="4" y="23" width="27" height="28" rx="4" class="fill"/><rect x="47" y="23" width="27" height="28" rx="4"/><path d="m11 36 5 5 9-10M56 32l9 9m0-9-9 9M61 17C57 2 23 2 17 17M16 7v11h11"/>',
  '<path d="M12 39a11 11 0 0 1 3-21 15 15 0 0 1 29 1 10 10 0 0 1 1 20"/><path d="M30 31v17h18m-7-7 7 7-7 7"/><rect class="fill" x="54" y="21" width="21" height="33" rx="4"/><path d="M54 32H75M54 43H75M60 27h2m-2 11h2m-2 10h2"/>',
  '<rect class="fill" x="24" y="12" width="30" height="36" rx="4"/><path d="M25 24H53M25 36H53M39 13V47M15 22 6 30 15 38M63 22 72 30 63 38"/>',
  '<circle cx="37" cy="30" r="23" class="fill"/><path d="M37 15V30L49 36M9 20V7m0 13h13M9 20A31 31 0 0 1 64 15"/>',
  '<rect x="11" y="8" width="56" height="38" rx="4"/><path d="M4 51h70M23 36V26m10 10V17m10 19V24m10 12v-6"/><path class="fill" d="M4 51h70l-6 5H10Z"/>',
]
export function illustrate(html) {
  let index = 0
  return html.replace(
    /(<h3 id="section-\d+">[^<]+<\/h3>)\s*(<p>.*?<\/p>)/gs,
    (pair, heading, body) => {
      if (index >= sketches.length) return pair
      const icon =
        '<svg viewBox="0 0 80 60" aria-hidden="true">' +
        sketches[index++] +
        '</svg>'
      return (
        (index === 1 ? '<div class="benefits">' : '') +
        '<details><summary>' +
        icon +
        heading +
        '</summary>' +
        body +
        '</details>' +
        (index === sketches.length ? '</div>' : '')
      )
    },
  )
}
