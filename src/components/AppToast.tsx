import { CheckCircle2, CircleAlert, Info } from 'lucide-react'
import type { ToastNotice } from '../types'

interface AppToastProps {
  notice: ToastNotice | null
}

export function AppToast({ notice }: AppToastProps) {
  const NoticeIcon = notice?.tone === 'success' ? CheckCircle2 : notice?.tone === 'error' ? CircleAlert : Info

  return (
    <div className={`toast toast--${notice?.tone ?? 'info'}${notice ? ' is-visible' : ''}`} role="status" aria-live="polite" aria-atomic="true">
      {notice && <><NoticeIcon size={17} aria-hidden="true" /><span>{notice.message}</span></>}
    </div>
  )
}
