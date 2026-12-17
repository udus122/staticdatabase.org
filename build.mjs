import {copyFileSync,readFileSync,writeFileSync} from 'node:fs'
import {marked} from 'marked'
for (const file of ['sql-wasm.js','sql-wasm.wasm']) copyFileSync('node_modules/sql.js/dist/'+file,'public/'+file)
copyFileSync('node_modules/sql.js/LICENSE','public/LICENSE-sql.txt')
const read = path => readFileSync(path,'utf8')
writeFileSync('public/index.html', read('index.html').replace('<!--guide-->',()=>marked.parse(read('concept.md')).replace('<h2>どんな','<h2 id="uses">どんな')))
