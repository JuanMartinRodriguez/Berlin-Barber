import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import App from './App'
import { AdminApp } from './admin/AdminApp'
import './styles.css'
import './admin/admin.css'

const isAdminArea = window.location.pathname.startsWith('/admin')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isAdminArea ? <AdminApp /> : <App />}
  </StrictMode>,
)
