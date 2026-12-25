import { createClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from '../config.js'

// 正式模式：資料存在 Supabase（PostgreSQL）。
// 這個檔案和 demoStore.js 提供完全相同的函式，畫面不需要知道資料存在哪裡。

const PAGE = 1000 // Supabase 一次最多回傳 1000 筆

function explain(error) {
  if (error.code === '42501' || error.code === 'PGRST116') return '沒有權限，或這筆資料已經被刪除。請確認登入狀態後再試。'
  if (error.code === '23505') return '已經有相同的資料，請重新整理後再修改。'
  if (error.code === '23514') return '內容不符合格式，請檢查是否太長或網址有誤。'
  if (/fetch|network/i.test(error.message ?? '')) return '連不上伺服器，請檢查網路後再試。'
  return error.message || '發生未知的錯誤，請稍後再試。'
}

function unwrap({ data, error }) {
  if (error) throw Object.assign(new Error(explain(error)), { code: error.code })
  return data
}

export function createSupabaseStore(client = createClient(SUPABASE_URL, SUPABASE_KEY)) {
  function buildQuery(table, { match = {}, gte = {}, lte = {}, contains = {}, order = [] }) {
    let query = client.from(table).select('*')
    for (const [column, value] of Object.entries(match)) query = query.eq(column, value)
    for (const [column, value] of Object.entries(gte)) query = query.gte(column, value)
    for (const [column, value] of Object.entries(lte)) query = query.lte(column, value)
    for (const [column, value] of Object.entries(contains)) {
      query = query.ilike(column, `%${value.replace(/[\\%_]/g, '\\$&')}%`)
    }
    // 欄位名稱前面加「-」代表由大到小
    for (const column of order) {
      query = query.order(column.replace(/^-/, ''), { ascending: !column.startsWith('-') })
    }
    return query
  }

  return {
    mode: 'live',

    async list(table, options = {}) {
      if (options.limit) return unwrap(await buildQuery(table, options).range(0, options.limit - 1))
      const rows = []
      for (let from = 0; ; from += PAGE) {
        const page = unwrap(await buildQuery(table, options).range(from, from + PAGE - 1))
        rows.push(...page)
        if (page.length < PAGE) return rows
      }
    },

    async insert(table, rows) {
      return unwrap(await client.from(table).insert(rows).select())
    },

    async update(table, id, patch) {
      return unwrap(await client.from(table).update(patch).eq('id', id).select().single())
    },

    async remove(table, id) {
      const deleted = unwrap(await client.from(table).delete().eq('id', id).select('id'))
      if (deleted.length === 0) throw new Error('沒有刪除任何資料，請確認登入狀態。')
    },

    // ---- 登入 ----
    async signIn(email, password) {
      const { error } = await client.auth.signInWithPassword({ email, password })
      if (error) {
        throw new Error(error.code === 'invalid_credentials' ? 'Email 或密碼不正確。' : explain(error))
      }
      const isOwner = unwrap(await client.rpc('is_owner'))
      if (!isOwner) {
        await client.auth.signOut({ scope: 'local' })
        throw new Error('這個帳號不是網站擁有者，無法修改內容。')
      }
    },

    async signOut() {
      await client.auth.signOut({ scope: 'local' })
    },

    // 登入狀態改變時呼叫 callback(isOwner)
    onOwnerChange(callback) {
      const { data } = client.auth.onAuthStateChange((event, session) => {
        if (event === 'TOKEN_REFRESHED') return
        // Supabase 規定不能在這個 callback 裡直接呼叫 API，所以延後到下一輪執行
        setTimeout(async () => {
          if (!session) return callback(false)
          const { data: isOwner } = await client.rpc('is_owner')
          callback(isOwner === true)
        }, 0)
      })
      return () => data.subscription.unsubscribe()
    },

    // ---- 即時同步 ----
    // 有資料變動時呼叫 callback(資料表名稱)；斷線後重新連上時呼叫 callback('*') 全部重讀
    subscribe(callback) {
      let connectedBefore = false
      const channel = client
        .channel('site-pulse')
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'site_pulse' }, (payload) =>
          callback(payload.new.topic),
        )
        .subscribe((status) => {
          if (status !== 'SUBSCRIBED') return
          if (connectedBefore) callback('*')
          connectedBefore = true
        })
      return () => client.removeChannel(channel)
    },

    // ---- AI 整理 ----
    async organize({ system, prompt }) {
      const { data, error } = await client.functions.invoke('organize', { body: { system, prompt } })
      if (!error) return data
      const detail = await error.context?.json?.().catch(() => null)
      throw new Error(detail?.error ?? 'AI 整理函式沒有回應，請確認已經部署。')
    },
  }
}
