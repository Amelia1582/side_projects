import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'

export function Dialog({ title, onClose, children }) {
  const ref = useRef()
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <div className="dialog-head">
        <h2 id={id}>{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="關閉"><X /></button>
      </div>
      {children}
    </dialog>
  )
}

export function ConfirmDialog({ question, answer }) {
  return (
    <Dialog title={question.title} onClose={() => answer(false)}>
      <p>{question.body}</p>
      <div className="actions">
        <button type="button" className="btn danger" onClick={() => answer(true)}>{question.action}</button>
        <button type="button" className="btn" onClick={() => answer(false)}>取消</button>
      </div>
    </Dialog>
  )
}
