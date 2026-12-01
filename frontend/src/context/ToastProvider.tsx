import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CheckCircle2, X } from 'lucide-react'
import { ToastContext } from './ToastContext'

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<{ id: number; message: string }[]>([])
  const counter = useRef(0)
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>())
  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    setMessages(previous => previous.filter(item => item.id !== id))
  }, [])
  const notify = useCallback((message: string) => {
    const id = ++counter.current
    setMessages(previous => [...previous.slice(-2), { id, message }])
    timers.current.set(id, setTimeout(() => dismiss(id), 7000))
  }, [dismiss])
  useEffect(() => {
    const active = timers.current
    return () => { active.forEach(timer => clearTimeout(timer)); active.clear() }
  }, [])
  return <ToastContext.Provider value={notify}>
    {children}
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" aria-live="polite" aria-atomic="false">
      {messages.map(item => <div key={item.id} className="pointer-events-auto flex items-start gap-3 rounded-xl border border-success/30 bg-surface p-4 text-foreground shadow-lg">
        <CheckCircle2 className="shrink-0 text-success" size={21} aria-hidden="true" />
        <p className="flex-1 text-sm font-medium">{item.message}</p>
        <button type="button" aria-label="Cerrar aviso" onClick={() => dismiss(item.id)} className="rounded p-1 text-muted"><X size={18}/></button>
      </div>)}
    </div>
  </ToastContext.Provider>
}
