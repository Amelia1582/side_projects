import { addDays, today, toKey } from '../lib/dates.js'

// 示範模式的範例內容，全部是虛構的。
export function demoData() {
  const now = new Date().toISOString()
  const stamp = { created_at: now, updated_at: now }
  const day = today()

  // 取最近幾個工作日
  const workdays = []
  for (let i = 0; workdays.length < 6; i++) {
    const key = addDays(day, -i)
    if (![0, 6].includes(new Date(`${key}T12:00:00`).getDay())) workdays.push(key)
  }
  const logs = [
    '- 完成儀表板篩選功能，查詢時間從 8 秒降到 3 秒\n- 和 PM 確認下一版需求',
    '- 整理缺陷分類清單，補齊 120 張範例圖\n- 排查報表數字不一致，原因是時區換算',
    '- 部署測試區新版 API\n- 撰寫部署文件，讓其他同事可以自行更新',
    '- 參加模型評估會議，整理三項待辦\n- 修正匯出 Excel 欄位錯位',
    '- 重構資料匯入程式，錯誤時會自動重試\n- 協助新人設定開發環境',
    '- 完成報表權限調整\n- 研究 PostgreSQL 索引，整理成筆記',
  ]
  const quarterEnd = new Date(new Date().getFullYear(), Math.floor(new Date().getMonth() / 3) * 3 + 3, 0)
  const project = (row) => ({ url: null, content: '', is_public: true, ...stamp, ...row })
  const link = (id, group_id, position, name, url, note = '') => ({ id, group_id, position, name, url, note, is_public: true, ...stamp })

  return {
    site_settings: [{ id: 1, title: '我的 Side Projects', intro: '把工作上重複的事做成工具。點一格進去看，空的格子留給下一個作品。', ...stamp }],
    projects: [
      project({ id: 'p1', slug: 'links', name: '連結收藏', description: '常用網站集中在一頁，搜尋後按 Enter 就能開啟。', icon: 'lucide:Link', color: '#4b3fd1', kind: 'links', position: 1 }),
      project({ id: 'p2', slug: 'journal', name: '工作日誌與 KPI', description: '每天記錄工作內容，定期整理成可以給主管看的成果。', icon: 'lucide:NotebookPen', color: '#b3261e', kind: 'journal', position: 2 }),
    ],
    link_groups: [
      { id: 'g1', project_id: 'p1', title: '開發工具', position: 1, is_public: true, ...stamp },
      { id: 'g2', project_id: 'p1', title: '技術文件', position: 2, is_public: true, ...stamp },
    ],
    links: [
      link('l1', 'g1', 1, 'GitHub', 'https://github.com/', '程式碼'),
      link('l2', 'g1', 2, 'Supabase 後台', 'https://supabase.com/dashboard', '資料庫與登入'),
      link('l3', 'g1', 3, 'Excalidraw', 'https://excalidraw.com/', '畫架構圖'),
      link('l4', 'g2', 1, 'React 官方教學', 'https://react.dev/learn'),
      link('l5', 'g2', 2, 'FastAPI 文件', 'https://fastapi.tiangolo.com/'),
      link('l6', 'g2', 3, 'PostgreSQL 手冊', 'https://www.postgresql.org/docs/'),
    ],
    journal_entries: workdays.map((entry_date, i) => ({ id: `j${i}`, entry_date, content: logs[i], is_public: false, ...stamp })),
    kpis: [
      { id: 'k1', name: '自動化報表上線', unit: ' 份', target: 6, current: 4, due_date: toKey(quarterEnd), note: '每份需經使用單位驗收', position: 1, is_public: true, ...stamp },
      { id: 'k2', name: '平均查詢時間達標率', unit: '%', target: 95, current: 88, due_date: toKey(quarterEnd), note: '3 秒內完成視為達標', position: 2, is_public: true, ...stamp },
    ],
    skills: [
      { id: 's1', name: '主管一頁重點', description: '給主管快速看完的一頁摘要', position: 1, instructions: '讀者是直屬主管，閱讀時間約一分鐘。請依序輸出：\n1. 「本期重點」：最多三點，每點先寫結果，再用一句話寫影響。\n2. 「KPI 進度」：表格，欄位為 項目、目標、目前、達成率、說明。\n3. 「進行中」：表格，欄位為 項目、目前狀態、下一步。\n4. 「需要主管協助或決定」：條列。日誌沒有提到就寫「目前沒有」。', ...stamp },
      { id: 's2', name: '週報', description: '依專案分類的每週進度', position: 2, instructions: '依專案或主題分類，不要按日期流水帳排列。每個專案包含：\n- 本週完成\n- 遇到的問題與處理方式\n- 下週計畫（只寫日誌中提到的）', ...stamp },
    ],
    reports: [
      {
        id: 'r1', title: '範例：本期工作重點', skill_id: 's1', period_start: workdays.at(-1), period_end: workdays[0], is_public: true, prev_content: null, ...stamp,
        content: '## 本期重點\n\n- **儀表板查詢時間由 8 秒降至 3 秒**，使用者篩選資料時不需再等待。\n- **測試區新版 API 完成部署**，並附部署文件，其他同事可自行更新。\n- **報表數字不一致已排除**，原因為時區換算。\n\n## KPI 進度\n\n| 項目 | 目標 | 目前 | 達成率 |\n| --- | --- | --- | --- |\n| 自動化報表上線 | 6 份 | 4 份 | 67% |\n| 平均查詢時間達標率 | 95% | 88% | 93% |\n\n## 進行中\n\n| 項目 | 目前狀態 | 下一步 |\n| --- | --- | --- |\n| 模型評估 | 已整理三項待辦 | 待補 |\n| 資料匯入程式 | 已加入自動重試 | 待補 |\n\n## 需要主管協助或決定\n\n目前沒有',
      },
    ],
  }
}
