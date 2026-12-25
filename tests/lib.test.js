import assert from 'node:assert/strict'
import { test } from 'node:test'
import { monthGrid, addDays } from '../src/lib/dates.js'
import { looksInternal, normalizeUrl, parseLinkLines } from '../src/lib/links.js'
import { buildCreatePrompt, composeBasic } from '../src/lib/organize.js'

test('網址處理', () => {
  assert.equal(normalizeUrl('github.com'), 'https://github.com/')
  assert.equal(normalizeUrl('localhost:5173/a'), 'http://localhost:5173/a')
  assert.equal(normalizeUrl('javascript:alert(1)'), null)
  assert.equal(normalizeUrl(' '), null)
  for (const url of ['http://10.3.10.1/', 'http://192.168.1.2:80/', 'http://gitlab/', 'http://a.corp/']) assert.ok(looksInternal(url), url)
  for (const url of ['https://github.com/', 'https://172.217.1.1/', '']) assert.ok(!looksInternal(url), url)
})

test('批次貼上連結', () => {
  const { links, skipped } = parseLinkLines('GitHub https://github.com\n我的 報表,https://a.test/x?y=1\nhttps://react.dev/learn\n這行沒有網址 喔\n')
  assert.deepEqual(links.map((l) => l.name), ['GitHub', '我的 報表', 'react.dev'])
  assert.equal(skipped.length, 1)
})

test('日期', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  const grid = monthGrid(2026, 1)
  assert.equal(grid.filter(Boolean).length, 28)
  assert.equal(grid.indexOf('2026-02-01'), 6) // 2026/2/1 是週日
})

test('整理', () => {
  const entries = [{ entry_date: '2026-01-05', content: '- 做 A\n做 B' }]
  const kpis = [{ name: 'a|b', target: 6, current: 4, unit: ' 份' }]
  const basic = composeBasic({ entries, kpis })
  assert.match(basic, /a\\\|b \| 6 份 \| 4 份 \| 67%/)
  assert.match(basic, /- 做 A\n- 做 B/)
  const prompt = buildCreatePrompt({ skill: { name: 'S', instructions: '規則' }, instruction: '短一點', entries, kpis, start: '2026-01-05', end: '2026-01-11' })
  for (const part of ['規則', '短一點', '做 B', '67%', '2026/01/05']) assert.ok(prompt.includes(part), part)
})
