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
import { SetPassword } from './SetPassword'
import { ShareBookingModal } from './ShareBookingModal'
import { SettingsView } from './SettingsView'
import type { AdminProfile, AdminSection, AdminTeamMember, BusinessSettings } from './types'

export function AdminApp() {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<AdminProfile | null>(null)
  const [authLoading, setAuthLoading] = useState(Boolean(supabase))
  const [profileError, setProfileError] = useState(supabase ? '' : 'No se encontró la configuración de Supabase.')
  const [section, setSection] = useState<AdminSection>('agenda')
  const [appointments, setAppointments] = useState(initialAppointments)
  const [schedules, setSchedules] = useState(initialSchedules)
  const [exceptions, setExceptions] = useState(initialExceptions)
  const [members, setMembers] = useState<AdminTeamMember[]>([])
  const [membersLoading, setMembersLoading] = useState(false)
  const [settings, setSettings] = useState<BusinessSettings>({ name: 'Berlin Barber', whatsapp: '', address: '', logoUrl: '' })
  const [notice, setNotice] = useState<ToastNotice | null>(null)
  const [showShare, setShowShare] = useState(false)
  const noticeTimeout = useRef<number | null>(null)

  const showNotice = (message: string, tone: ToastNotice['tone'] = 'info') => {
    setNotice({ message, tone })
    if (noticeTimeout.current) window.clearTimeout(noticeTimeout.current)
    noticeTimeout.current = window.setTimeout(() => setNotice(null), 3200)
  }

  const loadMembers = useCallback(async (businessId: string) => {
    if (!supabase) return
    setMembersLoading(true)
    const [{ data: barbers, error: barbersError }, { data: profiles, error: profilesError }] = await Promise.all([
      supabase.from('barbers').select('id, profile_user_id, display_name, initials, active').eq('business_id', businessId).order('created_at'),
      supabase.from('profiles').select('user_id, full_name, email, role, active, invite_status').eq('business_id', businessId),
    ])

    if (barbersError || profilesError) {
      showNotice(barbersError?.message ?? profilesError?.message ?? 'No pudimos cargar el equipo.', 'error')
      setMembersLoading(false)
      return
    }

    const profileByUser = new Map((profiles ?? []).map((item) => [item.user_id, item]))
    setMembers((barbers ?? []).map((barber) => {
      const memberProfile = profileByUser.get(barber.profile_user_id)
      return {
        id: barber.id,
        profileUserId: barber.profile_user_id,
        name: memberProfile?.full_name ?? barber.display_name,
        initials: barber.initials,
        email: memberProfile?.email ?? '',
        role: memberProfile?.role === 'owner' ? 'Dueño' : 'Barbero',
        active: Boolean(barber.active && memberProfile?.active !== false),
        inviteStatus: memberProfile?.invite_status === 'pending' ? 'pending' : 'active',
      }
    }))
    setMembersLoading(false)
  }, [])

  const loadProfile = useCallback(async (userId: string) => {
    if (!supabase) return
    setProfileError('')
    const { data, error } = await supabase.from('profiles').select('user_id, business_id, full_name, role, active').eq('user_id', userId).maybeSingle()
    if (error) {
      setProfileError(error.message)
      setProfile(null)
      return
    }
    if (!data) {
      setProfile(null)
      return
    }
    if (!data.active) {
      setProfileError('Tu acceso fue desactivado por el dueño de la barbería.')
      setProfile(null)
      return
    }
    if (data.role !== 'owner' && data.role !== 'barber') {
      setProfileError('El perfil no tiene un rol válido.')
      return
    }
    setProfile({ userId: data.user_id, businessId: data.business_id, fullName: data.full_name, role: data.role })
    void loadMembers(data.business_id)

    const { data: business } = await supabase.from('businesses').select('name, whatsapp, address, logo_url').eq('id', data.business_id).single()
    if (business) setSettings({ name: business.name, whatsapp: business.whatsapp, address: business.address, logoUrl: business.logo_url ?? '' })
  }, [loadMembers])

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

  if (session.user.user_metadata.must_set_password === true) return <><SetPassword userId={session.user.id} onComplete={async () => { if (!supabase) return; const { data } = await supabase.auth.refreshSession(); if (data.session) setSession(data.session); await loadProfile(session.user.id); showNotice('Tu contraseña quedó configurada.', 'success') }} onLogout={logout} /><AppToast notice={notice} /></>

  const role = profile.role
  let content
  if (section === 'cash' && role === 'owner') content = <CashView appointments={appointments} />
  else if (section === 'schedule') content = <ScheduleView role={role} schedules={schedules} exceptions={exceptions} onSchedulesChange={setSchedules} onExceptionsChange={setExceptions} onNotice={showNotice} />
  else if (section === 'barbers' && role === 'owner') content = <BarbersView members={members} loading={membersLoading} onMembersChange={setMembers} onRefresh={() => loadMembers(profile.businessId)} onNotice={showNotice} />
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
