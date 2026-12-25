import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSite } from '../SiteContext.jsx'
import { Field } from '../components/Fields.jsx'

export function Login() {
  const { isOwner, run } = useSite()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (isOwner) navigate('/', { replace: true })
  }, [isOwner, navigate])

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    await run((store) => store.signIn(email.trim(), password), { done: '已登入' })
    setBusy(false)
  }

  return (
    <div className="page narrow">
      <h1>擁有者登入</h1>
      <p>登入後才能新增和修改。一般訪客不需要登入。</p>
      <form onSubmit={submit}>
        <Field label="Email">{(id) => <input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />}</Field>
        <Field label="密碼">{(id) => <input id={id} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />}</Field>
        <button className="btn primary" disabled={busy}>{busy ? '登入中…' : '登入'}</button>
      </form>
    </div>
  )
}
