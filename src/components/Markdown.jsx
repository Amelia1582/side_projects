import { useMemo } from 'react'
import { renderMarkdown } from '../lib/markdown.js'

export function Markdown({ source }) {
  const html = useMemo(() => renderMarkdown(source), [source])
  return <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
}
