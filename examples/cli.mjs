import { query } from './query.mjs'
const [, , root, id] = process.argv
console.log(JSON.stringify(await query(root, id)))
