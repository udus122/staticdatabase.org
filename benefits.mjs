// Each sketch illustrates a benefit in the order of the guide.
const sketches = [
  '<rect x="4" y="23" width="27" height="28" rx="4" class="fill"/><rect x="47" y="23" width="27" height="28" rx="4"/><path d="m11 36 5 5 9-10M56 32l9 9m0-9-9 9M61 17C57 2 23 2 17 17M16 7v11h11"/>',
  '<path d="M23 30H36V10H52M36 30H52M36 30V50H52"/><rect class="fill" x="4" y="21" width="19" height="18" rx="4"/><rect x="52" y="3" width="21" height="14" rx="3"/><rect x="52" y="23" width="21" height="14" rx="3"/><rect x="52" y="43" width="21" height="14" rx="3"/>',
  '<rect x="5" y="10" width="50" height="39" rx="5"/><path d="M6 20H55M13 15h2m5 0h2M15 30H32M15 38H26"/><circle class="fill" cx="53" cy="37" r="17"/><path d="m45 37 6 6 11-13"/>',
  '<path d="M7 6V53H73"/><path class="fill" d="M16 15H26V47H16ZM36 27H46V47H36ZM56 39H66V47H56Z"/><path d="M35 6L66 27M66 16V27H55"/>',
  '<rect x="4" y="6" width="49" height="34" rx="4"/><path d="M28 40v10M14 50h27M16 16l6 6-6 6m11 0h9"/><rect class="fill" x="46" y="18" width="26" height="38" rx="4"/><path d="M56 50h6"/>',
  '<path class="fill" d="M5 13l15-8 15 8v17l-15 8-15-8z"/><path d="M5 13l15 8 15-8M20 21v17M45 30l15-8 15 8v17l-15 8-15-8zM45 30l15 8 15-8M60 38v17M43 10h17l-6-6m6 6-6 6M37 50H20l6-6m-6 6 6 6"/>',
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
        '<div class="benefit">' +
        icon +
        heading +
        body +
        '</div>' +
        (index === sketches.length ? '</div>' : '')
      )
    },
  )
}
