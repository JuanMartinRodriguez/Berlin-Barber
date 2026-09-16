import { Banknote, CalendarDays, Clock3, LogOut, Scissors, Settings, Users } from 'lucide-react'
import { businessConfig } from '../config'
import type { AdminRole, AdminSection } from './types'

interface AdminShellProps {
  role: AdminRole
  userName: string
  businessName: string
  businessLogo: string
  section: AdminSection
  children: React.ReactNode
  onSectionChange: (section: AdminSection) => void
  onLogout: () => void
}

const ownerItems = [
  { id: 'agenda' as const, label: 'Agenda', icon: CalendarDays },
  { id: 'cash' as const, label: 'Caja', icon: Banknote },
  { id: 'schedule' as const, label: 'Horarios', icon: Clock3 },
  { id: 'services' as const, label: 'Servicios', icon: Scissors },
  { id: 'barbers' as const, label: 'Equipo', icon: Users },
  { id: 'settings' as const, label: 'Ajustes', icon: Settings },
]

const barberItems = [
  { id: 'agenda' as const, label: 'Mi agenda', icon: CalendarDays },
  { id: 'schedule' as const, label: 'Disponibilidad', icon: Clock3 },
]

function initialsFromName(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
}

export function AdminShell({ role, userName, businessName, businessLogo, section, children, onSectionChange, onLogout }: AdminShellProps) {
  const items = role === 'owner' ? ownerItems : barberItems
  const logo = businessLogo || businessConfig.logoPath

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand"><img src={logo} alt="" /><div><strong>{businessName}</strong><span>Panel de gestión</span></div></div>
        <nav aria-label="Navegación administrativa">
          {items.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className={section === id ? 'is-active' : ''} onClick={() => onSectionChange(id)}><Icon size={19} /><span>{label}</span></button>
          ))}
        </nav>
        <div className="admin-profile">
          <span className="admin-avatar">{initialsFromName(userName)}</span>
          <div><strong>{userName}</strong><small>{role === 'owner' ? 'Dueño' : 'Barbero'}</small></div>
          <button type="button" onClick={onLogout} aria-label="Cerrar sesión"><LogOut size={17} /></button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-mobile-header"><div className="admin-brand"><img src={logo} alt="" /><strong>{businessName}</strong></div><span>{role === 'owner' ? 'Dueño' : 'Barbero'}</span></header>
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
