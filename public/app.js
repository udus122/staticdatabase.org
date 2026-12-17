const hashes = {
  "1.0.0": "e9979488b4a5377bba8b8e0704308d8154b7dfbe2e5211951fae3337e8d95a59",
  "1.0.1": "7c678a7e98eb89aa36034a1721fa185a14eafd3501925450f27811f265eee2c6"
};
const $ = selector => document.querySelector(selector)
const version = $('#version'), sql = $('textarea'), search = $('input'), output = $('output')
let worker, timeout, data
function clear() {
  clearTimeout(timeout)
  $('#rows').replaceChildren()
}
function show({columns, values, error}) {
  clear()
  output.textContent = error || values.length + ' 件'
  if (error) return
  const table = document.createElement('table')
  for (const [index, row] of [columns,...values].entries()) {
    const tr = table.insertRow()
    for (const value of row) {
      const cell = document.createElement(index ? 'td' : 'th')
      cell.textContent = value ?? 'NULL'
      tr.append(cell)
    }
  }
  $('#rows').append(table)
}
function run() {
  if (!data) return
  clear()
  output.textContent = '実行中…'
  timeout = setTimeout(() => { worker.terminate(); data=false; show({error:"実行時間を超えました"}) },4000)
  worker.postMessage({sql:sql.value, prefix:sql.hidden ? search.value : null})
}
function load() {
  worker?.terminate()
  clear()
  data = false
  $("#size").textContent = ""
  output.textContent = '読み込み中…'
  $('#file').href = $('#file').textContent = version.value+'.json'
  worker = new Worker('worker.js')
  worker.onerror = () => show({error:'読み込みに失敗しました'})
  worker.onmessage = event => {
    if (event.data.ready) {
      $("#size").textContent = "ブラウザで実行 · JSON " + event.data.bytes + " B"
      data = true
      run()
    } else show(event.data)
  }
  worker.postMessage({file:$('#file').textContent,hash:hashes[version.value]})
}
const tabs = document.querySelectorAll('.tabs button')
tabs.forEach((tab,i) => tab.onclick = () => {
  tabs.forEach(t => t.setAttribute('aria-pressed',String(t===tab)))
  sql.hidden = i===1
  search.hidden = !sql.hidden
  run()
})
version.onchange = load
$('#run').onclick = () => data ? run() : load()
search.oninput = run
sql.onkeydown = e => { if(e.key==='Enter' && (e.metaKey || e.ctrlKey)) run() }
load()
