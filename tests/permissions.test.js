// 權限測試：用正式的 supabaseStore 程式碼，連到真的 PostgreSQL，確認訪客和其他帳號都改不了資料。
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createClient } from '@supabase/supabase-js'
import { createSupabaseStore } from '../src/store/supabaseStore.js'
import { startServer } from './local-server.js'

const PORT = 54329
const connect = () => createClient(`http://localhost:${PORT}`, 'sb_publishable_test', { auth: { persistSession: false } })
let server, visitor, visitorClient, owner, strangerClient
const ids = {}

before(async () => {
  server = await startServer({ port: PORT, database: process.env.TEST_DB ?? 'app' })
  await server.pool.query(`
    delete from public.reports; delete from public.kpis; delete from public.journal_entries; delete from public.link_groups; delete from auth.users;
    insert into auth.users (email, password) values ('owner@test.dev', 'right'), ('stranger@test.dev', 'right');
    select private.set_owner('OWNER@test.dev');`)
  visitorClient = connect()
  visitor = createSupabaseStore(visitorClient)
  owner = createSupabaseStore(connect())
  await owner.signIn('owner@test.dev', 'right')
  strangerClient = connect()
  await strangerClient.auth.signInWithPassword({ email: 'stranger@test.dev', password: 'right' })

  const [links] = await owner.list('projects', { match: { kind: 'links' } })
  ids.project = links.id
  const [open, hidden] = await owner.insert('link_groups', [
    { project_id: links.id, title: '公開分類', is_public: true }, { project_id: links.id, title: '私人分類', is_public: false }])
  ids.open = open.id
  await owner.insert('links', [
    { group_id: open.id, name: '看得到', url: 'https://a.test', is_public: true },
    { group_id: open.id, name: '私人連結', url: 'https://b.test', is_public: false },
    { group_id: hidden.id, name: '私人分類裡的公開連結', url: 'https://c.test', is_public: true }])
  await owner.insert('journal_entries', [{ entry_date: '2026-01-05', content: '機密內容' }])
  const [draft, published] = await owner.insert('reports', [{ title: '草稿', is_public: false }, { title: '已公開', is_public: true }])
  Object.assign(ids, { draft: draft.id, published: published.id })
  await owner.insert('kpis', [{ name: '私人 KPI' }])
})
after(() => server.close())

test('訪客只讀得到公開資料', async () => {
  assert.deepEqual((await visitor.list('links')).map((l) => l.name), ['看得到'])
  assert.deepEqual((await visitor.list('link_groups')).map((g) => g.title), ['公開分類'])
  assert.deepEqual((await visitor.list('reports')).map((r) => r.title), ['已公開'])
  for (const table of ['journal_entries', 'kpis', 'skills']) assert.equal((await visitor.list(table)).length, 0, table)
})

test('把作品設為不公開，裡面的內容也會一起隱藏', async () => {
  const [journal] = await owner.list('projects', { match: { kind: 'journal' } })
  await owner.update('projects', journal.id, { is_public: false })
  await owner.update('projects', ids.project, { is_public: false })
  assert.equal((await visitor.list('reports')).length, 0)
  assert.equal((await visitor.list('links')).length, 0)
  await owner.update('projects', journal.id, { is_public: true })
  await owner.update('projects', ids.project, { is_public: true })
})

for (const [who, client] of [['訪客', () => visitorClient], ['登入但不是擁有者的人', () => strangerClient]]) {
  test(`${who}不能新增、修改、刪除`, async () => {
    const c = client()
    const inserts = {
      projects: { slug: 'x', name: 'x', kind: 'page' }, link_groups: { project_id: ids.project, title: 'x' }, links: { group_id: ids.open, name: 'x', url: 'https://x.test' },
      journal_entries: { entry_date: '2026-02-01', content: 'x' }, kpis: { name: 'x' }, skills: { name: 'x', instructions: 'x' }, reports: { title: 'x' }, site_settings: { title: 'x' },
      site_pulse: { topic: 'x' }, site_owner: { user_id: '00000000-0000-0000-0000-000000000000' },
    }
    for (const [table, row] of Object.entries(inserts)) assert.ok((await c.from(table).insert(row)).error, `insert ${table}`)
    const update = await c.from('reports').update({ title: '被改了' }).eq('id', ids.published).select()
    const remove = await c.from('reports').delete().eq('id', ids.published).select()
    assert.ok(update.error || update.data.length === 0)
    assert.ok(remove.error || remove.data.length === 0)
    assert.equal((await owner.list('reports', { match: { id: ids.published } }))[0].title, '已公開')
    assert.ok((await c.from('site_owner').select()).error, '讀不到擁有者名單')
    assert.deepEqual((await c.from('journal_entries').select()).data, [])
  })
}

test('不是擁有者的帳號，網站會拒絕登入', async () => {
  await assert.rejects(createSupabaseStore(connect()).signIn('stranger@test.dev', 'right'), /不是網站擁有者/)
  await assert.rejects(createSupabaseStore(connect()).signIn('owner@test.dev', 'wrong'), /密碼不正確/)
})

test('擋下 javascript: 網址', async () => {
  await assert.rejects(owner.insert('links', [{ group_id: ids.open, name: 'x', url: 'javascript:alert(1)' }]), /格式/)
})

test('資料變動時會更新同步通知，但不透露日誌的變動', async () => {
  const read = async (c) => Object.fromEntries((await c.from('site_pulse').select()).data.map((r) => [r.topic, r.changed_at]))
  const old = await read(visitorClient)
  assert.ok(!('journal_entries' in old) && !('skills' in old))
  await owner.update('reports', ids.published, { content: '新內容' })
  assert.notEqual((await read(visitorClient)).reports, old.reports)
})
