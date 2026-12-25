// 補上 https://，並擋掉 javascript: 這類有風險的網址。不合法時回傳 null。
export function normalizeUrl(input) {
  let text = input.trim()
  if (!text) return null
  if (!/^[a-z][a-z0-9+.-]*:/i.test(text) || /^[^/:]+:\d+(\/|$)/.test(text)) {
    // 內網主機多半沒有 https，其他網站一律用 https
    text = looksInternal(`http://${text}`) ? `http://${text}` : `https://${text}`
  }
  try {
    const url = new URL(text)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

// 判斷是不是公司內網網址（內網 IP、沒有點的主機名稱、常見內部網域）
export function looksInternal(href) {
  try {
    const host = new URL(href).hostname
    return (
      !host.includes('.') ||
      /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) ||
      /\.(local|internal|corp|intra|intranet|lan)$/i.test(host)
    )
  } catch {
    return false
  }
}

export function hostOf(href) {
  try {
    return new URL(href).host.replace(/^www\./, '')
  } catch {
    return href
  }
}

// 批次貼上：每行「名稱 網址」或只有網址
export function parseLinkLines(text) {
  const links = []
  const skipped = []
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const found = line.match(/^(.*?)[\s,，|\t]*((?:https?:\/\/)\S+)$/i)
    const url = normalizeUrl(found ? found[2] : line.includes(' ') ? '' : line)
    if (url) links.push({ name: (found?.[1].trim() || hostOf(url)).slice(0, 120), url })
    else skipped.push(line)
  }
  return { links, skipped }
}
