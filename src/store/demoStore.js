import { demoData } from './demoData.js'

// 示範模式：資料只存在這個瀏覽器。函式和 supabaseStore.js 相同。

const KEY = 'side-projects-demo-v1'

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    if (saved) return saved
  } catch {
    // 瀏覽器不允許存取時，只存在記憶體
  }
  return demoData()
}

export function createDemoStore() {
  let db = load()
  let owner = true
  const listeners = new Set()

  const persist = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(db))
    } catch {
      // 同上
    }
  }

  // 模擬資料庫的權限規則
  const groupVisible = (id) => {
    const group = db.link_groups.find((g) => g.id === id)
    return group?.is_public && db.projects.find((p) => p.id === group.project_id)?.is_public
  }
  const visible = {
    site_settings: () => true,
    projects: (row) => row.is_public,
    link_groups: (row) => groupVisible(row.id),
    links: (row) => row.is_public && groupVisible(row.group_id),
    skills: () => false,
  }
  const journalRule = (row) => row.is_public && db.projects.find((p) => p.kind === 'journal')?.is_public
  const canRead = (table, row) => owner || (visible[table] ?? journalRule)(row)
  const mustOwn = () => {
    if (!owner) throw new Error('訪客不能修改內容。')
  }

  return {
    mode: 'demo',

    async list(table, { match = {}, gte = {}, lte = {}, contains = {}, order = [], limit } = {}) {
      const rows = db[table].filter(
        (row) =>
          canRead(table, row) &&
          Object.entries(match).every(([c, v]) => row[c] === v) &&
          Object.entries(gte).every(([c, v]) => row[c] >= v) &&
          Object.entries(lte).every(([c, v]) => row[c] <= v) &&
          Object.entries(contains).every(([c, v]) => row[c].toLowerCase().includes(v.toLowerCase())),
      )
      rows.sort((a, b) => {
        for (const column of order) {
          const key = column.replace(/^-/, '')
          if (a[key] === b[key]) continue
          return (a[key] < b[key] ? -1 : 1) * (column.startsWith('-') ? -1 : 1)
        }
        return 0
      })
      return structuredClone(limit ? rows.slice(0, limit) : rows)
    },

    async insert(table, input) {
      mustOwn()
      const now = new Date().toISOString()
      const defaults = { journal_entries: { is_public: false }, kpis: { is_public: false }, reports: { is_public: false, prev_content: null } }
      const rows = [input].flat().map((row) => ({
        id: crypto.randomUUID(),
        ...(defaults[table] ?? { is_public: true }),
        ...row,
        created_at: now,
        updated_at: now,
      }))
      db[table].push(...rows)
      persist()
      return structuredClone(rows)
    },

    async update(table, id, patch) {
      mustOwn()
      const row = db[table].find((r) => r.id === id)
      if (!row) throw new Error('這筆資料已經被刪除。')
      Object.assign(row, patch, { updated_at: new Date().toISOString() })
      persist()
      return structuredClone(row)
    },

    async remove(table, id) {
      mustOwn()
      db[table] = db[table].filter((r) => r.id !== id)
      if (table === 'projects') db.link_groups = db.link_groups.filter((g) => g.project_id !== id)
      db.links = db.links.filter((l) => db.link_groups.some((g) => g.id === l.group_id))
      persist()
    },

    async signIn() {
      owner = true
      listeners.forEach((fn) => fn(true))
    },
    async signOut() {
      owner = false
      listeners.forEach((fn) => fn(false))
    },
    onOwnerChange(callback) {
      listeners.add(callback)
      callback(owner)
      return () => listeners.delete(callback)
    },

    subscribe: () => () => {},

    async organize() {
      throw new Error('示範模式沒有連接 AI。請改用「基本整理」，或「複製提示詞」貼到其他 AI。')
    },

    reset() {
      db = demoData()
      persist()
    },
  }
}
