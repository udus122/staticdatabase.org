import { query } from './query.mjs'
export default {
  async fetch(request, env) {
    return Response.json(await query(env.DATA_ROOT, env.SNAPSHOT))
  },
}
