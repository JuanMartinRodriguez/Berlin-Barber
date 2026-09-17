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
import { OwnerSetup } from './OwnerSetup'
import { ScheduleView } from './ScheduleView'
import { SetPassword } from './SetPassword'
import { ShareBookingModal } from './ShareBookingModal'
import { SettingsView } from './SettingsView'
import { ServicesView } from './ServicesView'
import type { AdminAppointment, AdminProfile, AdminSection, AdminService, AdminTeamMember, BusinessSettings, ScheduleException, ScheduleSettings } from './types'

function shortTime(value: string | null | undefined, fallback: string): string {
  return value ? value.slice(0, 5) : fallback
}

export function AdminApp() {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<AdminProfile | null>(null)
  const [authLoading, setAuthLoading] = useState(Boolean(supabase))
  const [profileError, setProfileError] = useState(supabase ? '' : 'No se encontró la configuración de Supabase.')
  const [section, setSection] = useState<AdminSection>('agenda')
  const [appointments, setAppointments] = useState<AdminAppointment[]>([])
  const [appointmentsLoading, setAppointmentsLoading] = useState(false)
  const [services, setServices] = useState<AdminService[]>([])
  const [schedules, setSchedules] = useState<ScheduleSettings[]>([])
  const [exceptions, setExceptions] = useState<ScheduleException[]>([])
  const [availabilityLoading, setAvailabilityLoading] = useState(false)
  const [members, setMembers] = useState<AdminTeamMember[]>([])
  const [membersLoading, setMembersLoading] = useState(false)
  const [settings, setSettings] = useState<BusinessSettings>({ name: 'Berlin Barber', whatsapp: '', address: '', logoUrl: '' })
  const [notice, setNotice] = useState<ToastNotice | null>(null)
  const [showShare, setShowShare] = useState(false)
  const [passwordRecovery, setPasswordRecovery] = useState(new URLSearchParams(window.location.search).get('recovery') === '1')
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

  const loadAvailability = useCallback(async (businessId: string) => {
    if (!supabase) return
    setAvailabilityLoading(true)
    const [{ data: barbers, error: barbersError }, { data: weeklyRows, error: weeklyError }, { data: exceptionRows, error: exceptionsError }] = await Promise.all([
      supabase.from('barbers').select('id, slot_interval_minutes').eq('business_id', businessId).order('created_at'),
      supabase.from('weekly_schedules').select('barber_id, weekday, is_working, start_time, end_time, break_start, break_end').eq('business_id', businessId).order('weekday'),
      supabase.from('schedule_exceptions').select('id, barber_id, exception_date, is_closed, start_time, end_time, break_start, break_end').eq('business_id', businessId).order('exception_date'),
    ])

    if (barbersError || weeklyError || exceptionsError) {
      showNotice(barbersError?.message ?? weeklyError?.message ?? exceptionsError?.message ?? 'No pudimos cargar los horarios.', 'error')
      setAvailabilityLoading(false)
      return
    }

    setSchedules((barbers ?? []).map((barber) => {
      const rows = (weeklyRows ?? []).filter((row) => row.barber_id === barber.id)
      const reference = rows.find((row) => row.is_working && row.start_time && row.end_time)
      return {
        barberId: barber.id,
        interval: 30,
        workdays: rows.filter((row) => row.is_working).map((row) => row.weekday),
        start: shortTime(reference?.start_time, '09:00'),
        end: shortTime(reference?.end_time, '19:00'),
        breakStart: shortTime(reference?.break_start, '13:00'),
        breakEnd: shortTime(reference?.break_end, '14:00'),
      }
    }))
    setExceptions((exceptionRows ?? []).map((row) => ({
      id: row.id,
      barberId: row.barber_id,
      dateIso: row.exception_date,
      type: row.is_closed ? 'closed' : 'custom',
      ...(row.is_closed ? {} : {
        start: shortTime(row.start_time, '09:00'),
        end: shortTime(row.end_time, '19:00'),
        ...(row.break_start && row.break_end ? { breakStart: shortTime(row.break_start, ''), breakEnd: shortTime(row.break_end, '') } : {}),
      }),
    })))
    setAvailabilityLoading(false)
  }, [])

  const loadAppointments = useCallback(async (businessId: string) => {
    if (!supabase) return
    setAppointmentsLoading(true)
    const [{ data: appointmentRows, error: appointmentsError }, { data: serviceRows, error: servicesError }] = await Promise.all([
      supabase.from('appointments').select('id, barber_id, service_id, recurring_series_id, appointment_date, start_time, duration_minutes, customer_name, customer_phone, status, source, service_name, final_amount, payment_method').eq('business_id', businessId).order('appointment_date').order('start_time'),
      supabase.from('services').select('id, barber_id, name, price, duration_minutes').eq('business_id', businessId).eq('active', true).order('display_order'),
    ])
    if (appointmentsError || servicesError) {
      showNotice(appointmentsError?.message ?? servicesError?.message ?? 'No pudimos cargar la agenda.', 'error')
      setAppointmentsLoading(false)
      return
    }

    setAppointments((appointmentRows ?? []).map((row) => ({
      id: row.id,
      dateIso: row.appointment_date,
      time: shortTime(row.start_time, '00:00'),
      durationMinutes: row.duration_minutes,
      customer: row.customer_name,
      phone: row.customer_phone,
      barberId: row.barber_id,
      status: row.status === 'no_show' ? 'no-show' : row.status,
      source: row.source === 'online' ? 'Online' : 'Manual',
      service: row.service_name ?? undefined,
      serviceId: row.service_id ?? undefined,
      amount: row.final_amount === null ? undefined : Number(row.final_amount),
      paymentMethod: row.payment_method === 'cash' ? 'Efectivo' : row.payment_method === 'transfer' ? 'Transferencia' : row.payment_method === 'card' ? 'Tarjeta' : undefined,
      recurringSeriesId: row.recurring_series_id ?? undefined,
    })))
    setServices((serviceRows ?? []).map((row) => ({ id: row.id, barberId: row.barber_id, name: row.name, price: Number(row.price), durationMinutes: row.duration_minutes })))
    setAppointmentsLoading(false)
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
    void loadAvailability(data.business_id)
    void loadAppointments(data.business_id)

    const { data: business } = await supabase.from('businesses').select('name, whatsapp, address, logo_url').eq('id', data.business_id).single()
    if (business) setSettings({ name: business.name, whatsapp: business.whatsapp, address: business.address, logoUrl: business.logo_url ?? '' })
  }, [loadAppointments, loadAvailability, loadMembers])

  useEffect(() => {
    if (!supabase) return
    let active = true
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      setSession(data.session)
      if (data.session) await loadProfile(data.session.user.id)
      if (active) setAuthLoading(false)
    })

    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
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

  useEffect(() => {
    if (!supabase || !profile?.businessId) return
    const client = supabase
    let refreshTimer: number | null = null
    const refreshAgenda = () => {
      if (refreshTimer) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => void loadAppointments(profile.businessId), 250)
    }
    const channel = client
      .channel(`appointments-${profile.businessId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments', filter: `business_id=eq.${profile.businessId}` }, refreshAgenda)
      .subscribe()
    const polling = window.setInterval(refreshAgenda, 30000)
    const refreshWhenVisible = () => document.visibilityState === 'visible' && refreshAgenda()
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer)
      window.clearInterval(polling)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
      void client.removeChannel(channel)
    }
  }, [loadAppointments, profile?.businessId])

  useEffect(() => {
    if (authLoading) return
    const currentPath = `${window.location.pathname}${window.location.search}`
    if (!session && window.location.pathname.startsWith('/admin')) {
      window.sessionStorage.setItem('adminReturnTo', currentPath)
      window.history.replaceState(null, '', '/login')
    }
    if (session && window.location.pathname === '/login') {
      const returnTo = window.sessionStorage.getItem('adminReturnTo') || '/admin'
      window.sessionStorage.removeItem('adminReturnTo')
      window.history.replaceState(null, '', returnTo)
    }
  }, [authLoading, session])

  const logout = async () => {
    if (supabase) await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
    setSection('agenda')
  }

  if (authLoading) return <main className="admin-auth-state"><LoaderCircle className="admin-auth-state__spinner" /><strong>Preparando tu panel</strong><span>Verificando la sesión segura…</span></main>

  if (!session) return <><AdminLogin onNotice={showNotice} /><AppToast notice={notice} /></>

  if (passwordRecovery) return <><SetPassword userId={session.user.id} mode="recovery" onComplete={async () => { setPasswordRecovery(false); window.history.replaceState(null, '', '/admin'); await loadProfile(session.user.id); showNotice('Tu contraseña fue actualizada.', 'success') }} onLogout={logout} /><AppToast notice={notice} /></>

  if (profileError) return <main className="admin-auth-state"><ShieldAlert /><strong>No pudimos cargar tu perfil</strong><span>{profileError}</span><button className="admin-secondary admin-secondary--fit" type="button" onClick={() => { setAuthLoading(true); void loadProfile(session.user.id).finally(() => setAuthLoading(false)) }}>Reintentar</button><button className="owner-setup__logout" type="button" onClick={() => void logout()}>Cerrar sesión</button></main>

  if (!profile) return <><OwnerSetup email={session.user.email ?? ''} suggestedName={String(session.user.user_metadata.full_name ?? '')} onComplete={async () => { await loadProfile(session.user.id); showNotice('Berlin Barber quedó configurado.', 'success') }} onLogout={logout} /><AppToast notice={notice} /></>

  if (session.user.user_metadata.must_set_password === true) return <><SetPassword userId={session.user.id} onComplete={async () => { if (!supabase) return; const { data } = await supabase.auth.refreshSession(); if (data.session) setSession(data.session); await loadProfile(session.user.id); showNotice('Tu contraseña quedó configurada.', 'success') }} onLogout={logout} /><AppToast notice={notice} /></>

  const role = profile.role
  let content
  if (section === 'cash' && role === 'owner') content = <CashView appointments={appointments} members={members} loading={appointmentsLoading} />
  else if (section === 'schedule') content = <ScheduleView businessId={profile.businessId} currentUserId={profile.userId} role={role} members={members} loading={availabilityLoading || membersLoading} schedules={schedules} exceptions={exceptions} onSchedulesChange={setSchedules} onExceptionsChange={setExceptions} onNotice={showNotice} />
  else if (section === 'services' && role === 'owner') content = <ServicesView businessId={profile.businessId} currentUserId={profile.userId} role={role} members={members} onServicesChange={() => loadAppointments(profile.businessId)} onNotice={showNotice} />
  else if (section === 'barbers' && role === 'owner') content = <BarbersView members={members} loading={membersLoading} onMembersChange={setMembers} onRefresh={() => loadMembers(profile.businessId)} onNotice={showNotice} />
  else if (section === 'settings' && role === 'owner') content = <SettingsView businessId={profile.businessId} settings={settings} onSettingsChange={setSettings} onNotice={showNotice} onOpenShare={() => setShowShare(true)} />
  else content = <AgendaView businessId={profile.businessId} currentUserId={profile.userId} role={role} members={members} services={services} loading={appointmentsLoading} appointments={appointments} schedules={schedules} exceptions={exceptions} onAppointmentsChange={setAppointments} onRefresh={() => loadAppointments(profile.businessId)} onNotice={showNotice} onOpenShare={() => setShowShare(true)} />

  return (
    <>
      <AdminShell role={role} userName={profile.fullName} businessName={settings.name} businessLogo={settings.logoUrl} section={section} onSectionChange={setSection} onLogout={() => void logout()}>{content}</AdminShell>
      {showShare && <ShareBookingModal businessName={settings.name} onClose={() => setShowShare(false)} onNotice={showNotice} />}
      <AppToast notice={notice} />
    </>
  )
}
