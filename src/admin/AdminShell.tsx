import { Banknote, CalendarDays, Clock3, LogOut, Settings, Users } from 'lucide-react'
import { businessConfig } from '../config'
import type { AdminRole, AdminSection } from './types'

interface AdminShellProps {
  role: AdminRole
  section: AdminSection
  children: React.ReactNode
  onSectionChange: (section: AdminSection) => void
  onLogout: () => void
}

const ownerItems = [
  { id: 'agenda' as const, label: 'Agenda', icon: CalendarDays },
  { id: 'cash' as const, label: 'Caja', icon: Banknote },
  { id: 'schedule' as const, label: 'Horarios', icon: Clock3 },
  { id: 'barbers' as const, label: 'Barberos', icon: Users },
  { id: 'settings' as const, label: 'Configuración', icon: Settings },
]

const barberItems = [
  { id: 'agenda' as const, label: 'Mi agenda', icon: CalendarDays },
  { id: 'schedule' as const, label: 'Disponibilidad', icon: Clock3 },
]

export function AdminShell({ role, section, children, onSectionChange, onLogout }: AdminShellProps) {
  const items = role === 'owner' ? ownerItems : barberItems

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand"><img src={businessConfig.logoPath} alt="" /><div><strong>Berlin Barber</strong><span>Panel de gestión</span></div></div>
        <nav aria-label="Navegación administrativa">
          {items.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className={section === id ? 'is-active' : ''} onClick={() => onSectionChange(id)}><Icon size={19} /><span>{label}</span></button>
          ))}
        </nav>
        <div className="admin-profile">
          <span className="admin-avatar">{role === 'owner' ? 'PA' : 'GA'}</span>
          <div><strong>{role === 'owner' ? 'Pedro Ali' : 'Gonzalo Antonietti'}</strong><small>{role === 'owner' ? 'Dueño' : 'Barbero'}</small></div>
          <button type="button" onClick={onLogout} aria-label="Cerrar sesión"><LogOut size={17} /></button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-mobile-header"><div className="admin-brand"><img src={businessConfig.logoPath} alt="" /><strong>Berlin Barber</strong></div><span>{role === 'owner' ? 'Dueño' : 'Barbero'}</span></header>
        {children}
      </div>

      <nav className="admin-bottom-nav" aria-label="Navegación administrativa móvil">
        {items.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={section === id ? 'is-active' : ''} onClick={() => onSectionChange(id)}><Icon size={19} /><span>{label}</span></button>
        ))}
        <button type="button" onClick={onLogout}><LogOut size={19} /><span>Salir</span></button>
      </nav>
    </div>
  )
}
