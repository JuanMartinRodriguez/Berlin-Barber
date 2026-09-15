import type { Session } from '@supabase/supabase-js'
import { LoaderCircle, ShieldAlert } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AppToast } from '../components/AppToast'
import { supabase } from '../lib/supabase'
import type { ToastNotice } from '../types'
import { AdminLogin } from './AdminLogin'
import { AdminShell } from './AdminShell'
import { AgendaView } from './AgendaView'
import { BarbersView } from './BarbersView'
import { CashView } from './CashView'
import { initialAppointments, initialExceptions, initialSchedules } from './mockData'
import { OwnerSetup } from './OwnerSetup'
import { ScheduleView } from './ScheduleView'
import { ShareBookingModal } from './ShareBookingModal'
import { SettingsView } from './SettingsView'
import type { AdminProfile, AdminSection, AdminTeamMember, BusinessSettings } from './types'

const initialMembers: AdminTeamMember[] = [
  { id: 'pedro', name: 'Pedro Ali', initials: 'PA', email: 'pedro@berlinbarber.com', role: 'Dueño', active: true, inviteStatus: 'active' },
  { id: 'gonzalo', name: 'Gonzalo Antonietti', initials: 'GA', email: 'gonzalo@berlinbarber.com', role: 'Barbero', active: true, inviteStatus: 'active' },
]

export function AdminApp() {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<AdminProfile | null>(null)
  const [authLoading, setAuthLoading] = useState(Boolean(supabase))
  const [profileError, setProfileError] = useState(supabase ? '' : 'No se encontró la configuración de Supabase.')
  const [section, setSection] = useState<AdminSection>('agenda')
  const [appointments, setAppointments] = useState(initialAppointments)
  const [schedules, setSchedules] = useState(initialSchedules)
  const [exceptions, setExceptions] = useState(initialExceptions)
  const [members, setMembers] = useState(initialMembers)
  const [settings, setSettings] = useState<BusinessSettings>({ name: 'Berlin Barber', whatsapp: '', address: '', logoUrl: '' })
  const [notice, setNotice] = useState<ToastNotice | null>(null)
  const [showShare, setShowShare] = useState(false)
  const noticeTimeout = useRef<number | null>(null)

  const showNotice = (message: string, tone: ToastNotice['tone'] = 'info') => {
    setNotice({ message, tone })
    if (noticeTimeout.current) window.clearTimeout(noticeTimeout.current)
    noticeTimeout.current = window.setTimeout(() => setNotice(null), 3200)
  }

  const loadProfile = useCallback(async (userId: string) => {
    if (!supabase) return
    setProfileError('')
    const { data, error } = await supabase.from('profiles').select('user_id, business_id, full_name, role').eq('user_id', userId).maybeSingle()
    if (error) {
      setProfileError(error.message)
      setProfile(null)
      return
    }
    if (!data) {
      setProfile(null)
      return
    }
    if (data.role !== 'owner' && data.role !== 'barber') {
      setProfileError('El perfil no tiene un rol válido.')
      return
    }
    setProfile({ userId: data.user_id, businessId: data.business_id, fullName: data.full_name, role: data.role })

    const { data: business } = await supabase.from('businesses').select('name, whatsapp, address, logo_url').eq('id', data.business_id).single()
    if (business) setSettings({ name: business.name, whatsapp: business.whatsapp, address: business.address, logoUrl: business.logo_url ?? '' })
  }, [])

  useEffect(() => {
    if (!supabase) return
    let active = true
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      setSession(data.session)
      if (data.session) await loadProfile(data.session.user.id)
      if (active) setAuthLoading(false)
    })

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setSection('agenda')
      if (!nextSession) {
        setProfile(null)
        setAuthLoading(false)
      } else {
        setAuthLoading(true)
        window.setTimeout(() => {
          void loadProfile(nextSession.user.id).finally(() => active && setAuthLoading(false))
        }, 0)
      }
    })

    return () => {
      active = false
      authListener.subscription.unsubscribe()
      if (noticeTimeout.current) window.clearTimeout(noticeTimeout.current)
    }
  }, [loadProfile])

  const logout = async () => {
    if (supabase) await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
    setSection('agenda')
  }

  if (authLoading) return <main className="admin-auth-state"><LoaderCircle className="admin-auth-state__spinner" /><strong>Preparando tu panel</strong><span>Verificando la sesión segura…</span></main>

  if (!session) return <><AdminLogin onNotice={showNotice} /><AppToast notice={notice} /></>

  if (profileError) return <main className="admin-auth-state"><ShieldAlert /><strong>No pudimos cargar tu perfil</strong><span>{profileError}</span><button className="admin-secondary admin-secondary--fit" type="button" onClick={() => { setAuthLoading(true); void loadProfile(session.user.id).finally(() => setAuthLoading(false)) }}>Reintentar</button><button className="owner-setup__logout" type="button" onClick={() => void logout()}>Cerrar sesión</button></main>

  if (!profile) return <><OwnerSetup email={session.user.email ?? ''} suggestedName={String(session.user.user_metadata.full_name ?? '')} onComplete={async () => { await loadProfile(session.user.id); showNotice('Berlin Barber quedó configurado.', 'success') }} onLogout={logout} /><AppToast notice={notice} /></>

  const role = profile.role
  let content
  if (section === 'cash' && role === 'owner') content = <CashView appointments={appointments} />
  else if (section === 'schedule') content = <ScheduleView role={role} schedules={schedules} exceptions={exceptions} onSchedulesChange={setSchedules} onExceptionsChange={setExceptions} onNotice={showNotice} />
  else if (section === 'barbers' && role === 'owner') content = <BarbersView members={members} onMembersChange={setMembers} onNotice={showNotice} />
  else if (section === 'settings' && role === 'owner') content = <SettingsView businessId={profile.businessId} settings={settings} onSettingsChange={setSettings} onNotice={showNotice} onOpenShare={() => setShowShare(true)} />
  else content = <AgendaView role={role} appointments={appointments} schedules={schedules} exceptions={exceptions} onAppointmentsChange={setAppointments} onNotice={showNotice} onOpenShare={() => setShowShare(true)} />

  return (
    <>
      <AdminShell role={role} userName={profile.fullName} businessName={settings.name} businessLogo={settings.logoUrl} section={section} onSectionChange={setSection} onLogout={() => void logout()}>{content}</AdminShell>
      {showShare && <ShareBookingModal businessName={settings.name} onClose={() => setShowShare(false)} onNotice={showNotice} />}
      <AppToast notice={notice} />
    </>
  )
}
