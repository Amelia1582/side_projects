import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { store } from './store/index.js'

// 全站共用的狀態：是不是擁有者、資料版本、提示訊息、確認視窗

const SiteContext = createContext(null)
export const useSite = () => useContext(SiteContext)

export function SiteProvider({ children }) {
  const [isOwner, setIsOwner] = useState(null) // null = 還在確認
  const [versions, setVersions] = useState({}) // 每個資料表的版本號，數字變大就重新讀取
  const [toast, setToast] = useState(null)
  const [question, setQuestion] = useState(null)
  const timer = useRef()

  const refresh = useCallback((topic) => {
    setVersions((v) => ({ ...v, [topic]: (v[topic] ?? 0) + 1 }))
  }, [])

  useEffect(() => store.onOwnerChange(setIsOwner), [])

  // 登入狀態確定後才訂閱，資料庫才知道要推送哪些通知
  useEffect(() => (isOwner === null ? undefined : store.subscribe(refresh)), [isOwner, refresh])

  // 公司網路如果擋住即時連線，切回分頁時仍會更新
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && refresh('*')
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  const notify = useCallback((text, isError = false) => {
    clearTimeout(timer.current)
    setToast({ text, isError })
    timer.current = setTimeout(() => setToast(null), isError ? 7000 : 3000)
  }, [])

  // 執行會修改資料的動作：成功後重新讀取並顯示訊息，失敗時顯示原因並回傳 null
  const run = useCallback(
    async (action, { done, tables = [] } = {}) => {
      try {
        const result = await action(store)
        tables.forEach(refresh)
        if (done) notify(done)
        return result ?? true
      } catch (error) {
        notify(error.message, true)
        return null
      }
    },
    [notify, refresh],
  )

  // 用法：if (await confirm({ title, body, action })) { ... }
  const confirm = useCallback((options) => new Promise((resolve) => setQuestion({ ...options, resolve })), [])
  const answer = useCallback(
    (value) => {
      question?.resolve(value)
      setQuestion(null)
    },
    [question],
  )

  const value = useMemo(
    () => ({ store, isOwner: isOwner === true, ready: isOwner !== null, versions, run, notify, confirm, toast, question, answer }),
    [isOwner, versions, run, notify, confirm, toast, question, answer],
  )
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>
}

// 讀取資料表。資料變動時會自動重新讀取。
// rows 在第一次讀完之前是 undefined。
export function useTable(table, options = {}, enabled = true) {
  const { versions, isOwner, ready } = useSite()
  const key = JSON.stringify([table, options, isOwner])
  const [state, setState] = useState({ key: null, rows: undefined, error: null })
  const version = `${versions[table] ?? 0}/${versions['*'] ?? 0}`

  useEffect(() => {
    if (!ready || !enabled) return undefined
    let stale = false
    store
      .list(table, JSON.parse(key)[1])
      .then((rows) => !stale && setState({ key, rows, error: null }))
      .catch((error) => !stale && setState((s) => ({ key, rows: s.key === key ? s.rows : undefined, error: error.message })))
    return () => {
      stale = true
    }
  }, [table, key, version, ready, enabled])

  // 條件改變時，舊條件的資料不可以繼續顯示
  return state.key === key ? { rows: state.rows, error: state.error } : { rows: undefined, error: null }
}
