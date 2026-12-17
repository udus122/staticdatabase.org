importScripts('sql-wasm.js')
let db
onmessage = async ({data:{file,hash,sql,prefix}}) => {
  try {
    if (file) {
      const response = await fetch(file,{signal:AbortSignal.timeout(8000)})
      if (!response.ok) throw Error('ファイルを取得できません')
      const bytes = await response.arrayBuffer()
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
      if (Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('') !== hash) throw Error('データが一致しません')
      const SQL = await initSqlJs()
      db = new SQL.Database()
      db.run('CREATE TABLE postal_codes(postal_code TEXT, town TEXT)')
      for(const row of JSON.parse(new TextDecoder().decode(bytes))) {
        db.run('INSERT INTO postal_codes VALUES (?,?)',[row.postal_code,row.town])
      }
      db.run('PRAGMA query_only=ON')
      return postMessage({ready:true,bytes:bytes.byteLength})
    }
    let params = []
    if (prefix !== null) {
      prefix = prefix.normalize('NFKC').replaceAll('-','').trim()
      if (!/^\d{0,7}$/.test(prefix)) throw Error('7桁以内の数字を入力してください')
      sql = 'SELECT * FROM postal_codes WHERE postal_code LIKE ?'
      params = [prefix+'%']
    }
    if (!/^\s*(select|with)\b/i.test(sql)) throw Error('SELECT 文を入力してください')
    const stmt = db.prepare(sql)
    try {
      stmt.bind(params)
      const columns = stmt.getColumnNames(), values = []
      while(stmt.step()) {
        if(values.length===500) throw Error('LIMIT 500 以内で実行してください')
        values.push(stmt.get())
      }
      postMessage({columns,values})
    } finally { stmt.free() }
  } catch(e) { postMessage({error:e.message}) }
}
