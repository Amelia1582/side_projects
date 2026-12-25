import { formatDay, formatPeriod } from './dates.js'

// 所有 Skill 共用的規則。想改變 AI 的整體行為就改這裡。
export const SYSTEM_PROMPT = `你是專業的工作報告編輯，協助使用者把每日工作日誌整理成給主管看的成果。
規則：
- 使用繁體中文，專有名詞與系統名稱保留原文。
- 只根據提供的日誌與 KPI 撰寫。不可捏造數字、成果、人名或日期；缺少的資訊寫「待補」。
- 語氣正式、精簡，先寫結果再寫過程。不使用 emoji。
- 直接輸出 Markdown 內容，不要加開場白、結語，也不要用程式碼區塊包起來。
- 標題從 ## 開始，不要輸出報告大標題。`

const kpiRate = (kpi) => Math.round((Number(kpi.current) / Number(kpi.target)) * 100)

function kpiLines(kpis) {
  return kpis
    .map((k) => {
      const due = k.due_date ? `，期限 ${k.due_date}` : ''
      const note = k.note ? `，備註：${k.note}` : ''
      return `- ${k.name}：目標 ${k.target}${k.unit}，目前 ${k.current}${k.unit}（${kpiRate(k)}%）${due}${note}`
    })
    .join('\n')
}

// 產生新報告用的提示詞
export function buildCreatePrompt({ skill, instruction, entries, kpis, start, end }) {
  return [
    skill && `# 格式要求（${skill.name}）\n${skill.instructions}`,
    instruction?.trim() && `# 這次的額外指令（與格式要求衝突時，以這裡為準）\n${instruction.trim()}`,
    `# 期間\n${formatPeriod(start, end)}`,
    kpis.length > 0 && `# KPI\n${kpiLines(kpis)}`,
    `# 工作日誌\n${entries.map((e) => `## ${e.entry_date}\n${e.content}`).join('\n\n')}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}

// 修改既有報告用的提示詞
export function buildRevisePrompt({ content, instruction }) {
  return `# 目前的報告\n${content}\n\n# 修改要求\n${instruction.trim()}\n\n請依修改要求調整報告，沒有提到的部分保持原樣，輸出完整的新版報告。`
}

// 不用 AI 的基本整理：KPI 表格 + 依日期列出日誌
export function composeBasic({ entries, kpis }) {
  const parts = []
  if (kpis.length > 0) {
    const cell = (v) => String(v ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ')
    parts.push(
      '## KPI 進度\n\n| 項目 | 目標 | 目前 | 達成率 |\n| --- | --- | --- | --- |\n' +
        kpis.map((k) => `| ${cell(k.name)} | ${k.target}${cell(k.unit)} | ${k.current}${cell(k.unit)} | ${kpiRate(k)}% |`).join('\n'),
    )
  }
  const days = entries.map((e) => {
    const lines = e.content.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim())
    const body = lines.map((l) => (/^\s*([-*+]|\d+\.)\s/.test(l) ? l : `- ${l.trim()}`)).join('\n')
    return `### ${formatDay(e.entry_date)}\n\n${body}`
  })
  parts.push(`## 工作紀錄\n\n${days.join('\n\n')}`)
  return parts.join('\n\n')
}
