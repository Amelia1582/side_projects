import { useCallback, useState } from 'react'

const PREFIX = 'side-projects-draft:'

function read(key) {
  try {
    return localStorage.getItem(PREFIX + key)
  } catch {
    return null
  }
}

function write(key, text) {
  try {
    if (text === null) localStorage.removeItem(PREFIX + key)
    else localStorage.setItem(PREFIX + key, text)
  } catch {
    // 無法存取時，草稿只留在畫面上
  }
}

// 還沒按儲存的文字會先放在瀏覽器，切換頁面或不小心關掉都不會遺失。
export function useDraft(key, saved = '') {
  const [state, setState] = useState(() => ({ key, text: read(key) }))
  const text = state.key === key ? state.text : read(key)
  if (state.key !== key) setState({ key, text })

  const setValue = useCallback(
    (next) => {
      const draft = next === saved ? null : next
      write(key, draft)
      setState({ key, text: draft })
    },
    [key, saved],
  )
  const clear = useCallback(() => {
    write(key, null)
    setState({ key, text: null })
  }, [key])

  return { value: text ?? saved, setValue, clear, dirty: text !== null && text !== saved }
}

export function clearAllDrafts() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => localStorage.removeItem(k))
  } catch {
    // 無法存取就沒有東西要清
  }
}
