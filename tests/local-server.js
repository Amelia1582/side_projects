// 測試用的迷你 Supabase：把 supabase-js 送出的請求轉成 SQL，丟給真的 PostgreSQL 執行。
// 每個請求都會切換成 anon 或 authenticated 角色，所以測到的是真正的資料庫權限規則。
import http from 'node:http'
import { randomUUID } from 'node:crypto'
import pg from 'pg'

const TABLES = ['site_owner', 'site_settings', 'projects', 'link_groups', 'links', 'journal_entries', 'kpis', 'skills', 'reports', 'site_pulse']
const OPS = { eq: '=', gte: '>=', lte: '<=', ilike: 'ilike' }
pg.types.setTypeParser(1082, (v) => v) // date 維持文字
pg.types.setTypeParser(1700, Number)

export function startServer({ port, database, functionUrl }) {
  const pool = new pg.Pool({ host: '/tmp/pg', port: 5433, user: 'postgres', database })
  const tokens = new Map()

  async function asRole(req, work) {
    const token = (req.headers.authorization ?? '').replace('Bearer ', '')
    const uid = tokens.get(token)
    const client = await pool.connect()
    try {
      await client.query('begin')
      await client.query(`set local role ${uid ? 'authenticated' : 'anon'}`)
      await client.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ''])
      const result = await work(client)
      await client.query('commit')
      return result
    } catch (error) {
      await client.query('rollback')
      throw error
    } finally {
      client.release()
    }
  }

  function whereOf(params, values) {
    const parts = []
    for (const [column, raw] of params) {
      if (['select', 'order', 'offset', 'limit', 'columns'].includes(column)) continue
      const [, op, value] = raw.match(/^(\w+)\.(.*)$/s)
      values.push(value)
      parts.push(`"${column}" ${OPS[op]} $${values.length}`)
    }
    return parts.length ? ` where ${parts.join(' and ')}` : ''
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x')
    const send = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' })
      res.end(body === undefined ? '' : JSON.stringify(body))
    }
    if (req.method === 'OPTIONS') return send(200)
    let text = ''
    for await (const chunk of req) text += chunk
    const body = text ? JSON.parse(text) : null

    try {
      if (url.pathname === '/auth/v1/token') {
        const { rows } = await pool.query('select id, email from auth.users where email = $1 and password = $2', [body.email, body.password])
        if (!rows[0]) return send(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
        const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
        const access_token = `${b64({ alg: 'HS256' })}.${b64({ sub: rows[0].id, exp: Math.floor(Date.now() / 1000) + 3600, n: randomUUID() })}.c2ln`
        tokens.set(access_token, rows[0].id)
        return send(200, { access_token, token_type: 'bearer', expires_in: 3600, refresh_token: randomUUID(), user: { id: rows[0].id, email: rows[0].email, aud: 'authenticated' } })
      }
      if (url.pathname === '/auth/v1/logout') return send(204)
      if (url.pathname === '/functions/v1/organize') {
        const r = await fetch(functionUrl, { method: 'POST', headers: { authorization: req.headers.authorization ?? '', apikey: req.headers.apikey ?? '', 'content-type': 'application/json' }, body: text })
        return send(r.status, await r.json())
      }
      if (url.pathname === '/rest/v1/rpc/is_owner') return send(200, await asRole(req, async (c) => (await c.query('select public.is_owner() as ok')).rows[0].ok))

      const table = url.pathname.replace('/rest/v1/', '')
      if (!TABLES.includes(table)) return send(404, { code: 'PGRST205', message: 'not found' })
      const values = []
      const quote = (keys) => keys.map((k) => `"${k}"`).join(', ')
      let sql
      if (req.method === 'GET') {
        const order = url.searchParams.get('order')?.split(',').map((o) => { const [c, d] = o.split('.'); return `"${c}" ${d}` }).join(', ')
        sql = `select * from public.${table}${whereOf(url.searchParams, values)}${order ? ` order by ${order}` : ''} limit ${Number(url.searchParams.get('limit') ?? 1000)} offset ${Number(url.searchParams.get('offset') ?? 0)}`
      } else if (req.method === 'POST') {
        const rows = [body].flat()
        const keys = Object.keys(rows[0])
        sql = `insert into public.${table} (${quote(keys)}) values ${rows.map((r) => `(${keys.map((k) => { values.push(r[k]); return `$${values.length}` }).join(', ')})`).join(', ')} returning *`
      } else if (req.method === 'PATCH') {
        const sets = Object.keys(body).map((k) => { values.push(body[k]); return `"${k}" = $${values.length}` }).join(', ')
        sql = `update public.${table} set ${sets}${whereOf(url.searchParams, values)} returning *`
      } else {
        sql = `delete from public.${table}${whereOf(url.searchParams, values)} returning *`
      }
      const { rows } = await asRole(req, (c) => c.query(sql, values))
      if (req.headers.accept?.includes('vnd.pgrst.object')) {
        return rows.length === 1 ? send(200, rows[0]) : send(406, { code: 'PGRST116', message: 'Cannot coerce the result to a single JSON object' })
      }
      return send(req.method === 'POST' ? 201 : 200, rows)
    } catch (error) {
      return send(error.code === '42501' ? 403 : 400, { code: error.code, message: error.message })
    }
  })
  return new Promise((resolve) => server.listen(port, () => resolve({ pool, close: async () => { server.closeAllConnections(); server.close(); await pool.end() } })))
}
