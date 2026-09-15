import { useRef, useState } from 'react'
import { AppToast } from '../components/AppToast'
import type { ToastNotice } from '../types'
import { AdminLogin } from './AdminLogin'
import { AdminShell } from './AdminShell'
import { AgendaView } from './AgendaView'
import { BarbersView } from './BarbersView'
import { CashView } from './CashView'
import { initialAppointments, initialExceptions, initialSchedules } from './mockData'
import { ScheduleView } from './ScheduleView'
import { ShareBookingModal } from './ShareBookingModal'
import { SettingsView } from './SettingsView'
import type { AdminRole, AdminSection, AdminTeamMember, BusinessSettings } from './types'

const initialMembers: AdminTeamMember[] = [
  { id: 'pedro', name: 'Pedro Ali', initials: 'PA', email: 'pedro@berlinbarber.com', role: 'Dueño', active: true, inviteStatus: 'active' },
  { id: 'gonzalo', name: 'Gonzalo Antonietti', initials: 'GA', email: 'gonzalo@berlinbarber.com', role: 'Barbero', active: true, inviteStatus: 'active' },
]

export function AdminApp() {
  const [role, setRole] = useState<AdminRole | null>(null)
  const [section, setSection] = useState<AdminSection>('agenda')
  const [appointments, setAppointments] = useState(initialAppointments)
  const [schedules, setSchedules] = useState(initialSchedules)
  const [exceptions, setExceptions] = useState(initialExceptions)
  const [members, setMembers] = useState(initialMembers)
  const [settings, setSettings] = useState<BusinessSettings>({ name: 'Berlin Barber', whatsapp: '', address: '' })
  const [notice, setNotice] = useState<ToastNotice | null>(null)
  const [showShare, setShowShare] = useState(false)
  const noticeTimeout = useRef<number | null>(null)

  const showNotice = (message: string, tone: ToastNotice['tone'] = 'info') => {
    setNotice({ message, tone })
    if (noticeTimeout.current) window.clearTimeout(noticeTimeout.current)
    noticeTimeout.current = window.setTimeout(() => setNotice(null), 2600)
  }

  if (!role) return <AdminLogin onLogin={(nextRole) => { setRole(nextRole); setSection('agenda') }} />

  let content
  if (section === 'cash' && role === 'owner') content = <CashView appointments={appointments} />
  else if (section === 'schedule') content = <ScheduleView role={role} schedules={schedules} exceptions={exceptions} onSchedulesChange={setSchedules} onExceptionsChange={setExceptions} onNotice={showNotice} />
  else if (section === 'barbers' && role === 'owner') content = <BarbersView members={members} onMembersChange={setMembers} onNotice={showNotice} />
  else if (section === 'settings' && role === 'owner') content = <SettingsView settings={settings} onSettingsChange={setSettings} onNotice={showNotice} onOpenShare={() => setShowShare(true)} />
  else content = <AgendaView role={role} appointments={appointments} schedules={schedules} exceptions={exceptions} onAppointmentsChange={setAppointments} onNotice={showNotice} onOpenShare={() => setShowShare(true)} />

  return (
    <>
      <AdminShell role={role} section={section} onSectionChange={setSection} onLogout={() => setRole(null)}>{content}</AdminShell>
      {showShare && <ShareBookingModal businessName={settings.name} onClose={() => setShowShare(false)} onNotice={showNotice} />}
      <AppToast notice={notice} />
    </>
  )
}
