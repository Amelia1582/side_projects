import { marked } from 'marked'
import DOMPurify from 'dompurify'

marked.setOptions({ gfm: true, breaks: true })

// 連結一律開新分頁
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A' && node.getAttribute('href')) {
    node.setAttribute('target', '_blank')
    node.setAttribute('rel', 'noopener noreferrer')
  }
})

// Markdown 轉 HTML。一定要經過 DOMPurify，避免內容裡夾帶惡意程式碼（XSS）
export function renderMarkdown(source) {
  const html = DOMPurify.sanitize(marked.parse(source ?? ''), { FORBID_TAGS: ['style', 'form', 'input'] })
  // 寬表格在手機上可以左右滑，不會撐破版面
  return html.replaceAll('<table>', '<div class="table-scroll"><table>').replaceAll('</table>', '</table></div>')
}
