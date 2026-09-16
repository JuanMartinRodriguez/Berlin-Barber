import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import App from './App'
import { AdminApp } from './admin/AdminApp'
import { DemoAdminApp } from './admin/DemoAdminApp'
import { CancellationPage } from './components/CancellationPage'
import { isDemoMode } from './lib/supabase'
import './styles.css'
import './admin/admin.css'

if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js')
  })
}

const isAdminArea = window.location.pathname.startsWith('/admin') || window.location.pathname === '/login'
const cancellationToken = window.location.pathname.match(/^\/cancelar\/([0-9a-f-]+)$/i)?.[1]

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isAdminArea ? (isDemoMode ? <DemoAdminApp /> : <AdminApp />) : cancellationToken ? <CancellationPage token={cancellationToken} /> : <App />}
  </StrictMode>,
)
