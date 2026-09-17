import { useRef, useState } from 'react'
import { AppToast } from '../components/AppToast'
import { businessConfig } from '../config'
import type { ToastNotice } from '../types'
import { AdminShell } from './AdminShell'
import { AgendaView } from './AgendaView'
import { BarbersView } from './BarbersView'
import { CashView } from './CashView'
import { initialAppointments, initialExceptions, initialSchedules } from './mockData'
import { ScheduleView } from './ScheduleView'
import { ServicesView } from './ServicesView'
import { SettingsView } from './SettingsView'
import type { AdminAppointment, AdminSection, AdminService, AdminTeamMember, BusinessSettings, ScheduleException, ScheduleSettings } from './types'

const demoMembers: AdminTeamMember[] = [
  { id: 'pedro', profileUserId: 'demo-owner', name: 'Pedro Ali', initials: 'PA', email: 'dueno@demo.local', role: 'Dueño', active: true, inviteStatus: 'active' },
  { id: 'gonzalo', profileUserId: 'demo-barber', name: 'Gonzalo Antonietti', initials: 'GA', email: 'barbero@demo.local', role: 'Barbero', active: true, inviteStatus: 'active' },
]

const demoServices: AdminService[] = [
  { id: 'demo-cut', barberId: 'pedro', name: 'Corte clásico', price: 15000, durationMinutes: 30 },
  { id: 'demo-combo', barberId: 'pedro', name: 'Corte y barba', price: 21000, durationMinutes: 45 },
  { id: 'demo-beard', barberId: 'gonzalo', name: 'Barba', price: 10000, durationMinutes: 30 },
]

const serviceRows = demoServices.map((service, index) => ({ ...service, active: true, displayOrder: index + 1 }))

export function DemoAdminApp() {
  const [section, setSection] = useState<AdminSection>('agenda')
  const [appointments, setAppointments] = useState<AdminAppointment[]>(initialAppointments)
  const [members, setMembers] = useState<AdminTeamMember[]>(demoMembers)
  const [schedules, setSchedules] = useState<ScheduleSettings[]>(initialSchedules)
  const [exceptions, setExceptions] = useState<ScheduleException[]>(initialExceptions)
  const [settings, setSettings] = useState<BusinessSettings>({ name: 'Berlin Barber', whatsapp: '11 2345 6789', address: 'Av. Siempre Viva 123', logoUrl: businessConfig.logoPath })
  const [notice, setNotice] = useState<ToastNotice | null>(null)
  const noticeTimeout = useRef<number | null>(null)

  const showNotice = (message: string, tone: ToastNotice['tone'] = 'info') => {
    setNotice({ message, tone })
    if (noticeTimeout.current) window.clearTimeout(noticeTimeout.current)
    noticeTimeout.current = window.setTimeout(() => setNotice(null), 3000)
  }

  let view
  if (section === 'cash') view = <CashView appointments={appointments} members={members} loading={false} />
  else if (section === 'schedule') view = <ScheduleView businessId="demo-business" currentUserId="demo-owner" role="owner" members={members} loading={false} schedules={schedules} exceptions={exceptions} onSchedulesChange={setSchedules} onExceptionsChange={setExceptions} onNotice={showNotice} />
  else if (section === 'services') view = <ServicesView businessId="demo-business" currentUserId="demo-owner" role="owner" members={members} demoServices={serviceRows} onServicesChange={async () => undefined} onNotice={showNotice} />
  else if (section === 'barbers') view = <BarbersView members={members} loading={false} onMembersChange={setMembers} onRefresh={async () => undefined} onNotice={showNotice} />
  else if (section === 'settings') view = <SettingsView businessId="demo-business" settings={settings} onSettingsChange={setSettings} onNotice={showNotice} onOpenShare={() => showNotice('El enlace real se genera desde producción.', 'info')} />
  else view = <AgendaView businessId="demo-business" currentUserId="demo-owner" role="owner" members={members} services={demoServices} loading={false} appointments={appointments} schedules={schedules} exceptions={exceptions} onAppointmentsChange={setAppointments} onRefresh={async () => undefined} onNotice={showNotice} onOpenShare={() => showNotice('El enlace real se genera desde producción.', 'info')} />

  return (
    <>
      <AdminShell role="owner" userName="Cuenta de prueba" businessName={settings.name} businessLogo={settings.logoUrl} section={section} onSectionChange={setSection} onLogout={() => showNotice('Estás en una demostración local sin sesión real.', 'info')}>
        <div className="demo-mode-banner"><strong>Modo demostración local</strong><span>Usa datos ficticios y no modifica la barbería real.</span></div>
        {view}
      </AdminShell>
      <AppToast notice={notice} />
    </>
  )
}
