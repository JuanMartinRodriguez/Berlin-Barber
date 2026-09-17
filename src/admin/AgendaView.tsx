import { CalendarDays, ChevronLeft, ChevronRight, Clock3, LoaderCircle, MessageCircle, Pencil, Plus, Repeat2, Share2, UserRound, X } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { createDynamicAvailableTimes } from '../utils/availability'
import { formatFullDate, toLocalIso } from '../utils/dates'
import { toArgentinaWhatsAppNumber } from '../utils/whatsapp'
import type { AdminAppointment, AdminRole, AdminService, AdminTeamMember, AppointmentStatus, ScheduleException, ScheduleSettings } from './types'
import { PushNotificationCard } from './PushNotificationCard'

interface AgendaViewProps {
  businessId: string
  currentUserId: string
  role: AdminRole
  members: AdminTeamMember[]
  services: AdminService[]
  loading: boolean
  appointments: AdminAppointment[]
  schedules: ScheduleSettings[]
  exceptions: ScheduleException[]
  onAppointmentsChange: (appointments: AdminAppointment[]) => void
  onRefresh: () => Promise<void>
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
  onOpenShare: () => void
}

const statusLabels: Record<AppointmentStatus, string> = {
  confirmed: 'Confirmado',
  completed: 'Completado',
  cancelled: 'Cancelado',
  'no-show': 'No asistió',
}

const weekdayNames = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

function addDays(dateIso: string, amount: number): string {
  const [year, month, day] = dateIso.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + amount)
  return toLocalIso(date)
}

function weekdayName(dateIso: string): string {
  const [year, month, day] = dateIso.split('-').map(Number)
  return weekdayNames[new Date(year, month - 1, day).getDay()]
}

function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number)
  return hours * 60 + minutes
}

function minutesToTime(value: number): string {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}

function initialAgendaDate(): string {
  const requested = new URLSearchParams(window.location.search).get('date')
  return requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : toLocalIso(new Date())
}

export function AgendaView({ businessId, currentUserId, role, members, services, loading, appointments, schedules, exceptions, onAppointmentsChange, onRefresh, onNotice, onOpenShare }: AgendaViewProps) {
  const availableMembers = useMemo(() => members.filter((member) => member.active && (role === 'owner' || member.profileUserId === currentUserId)), [currentUserId, members, role])
  const [dateIso, setDateIso] = useState(initialAgendaDate)
  const [selectedBarberId, setSelectedBarberId] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showNew, setShowNew] = useState(false)
  const [showCloseTurn, setShowCloseTurn] = useState(false)
  const [showEditTurn, setShowEditTurn] = useState(false)
  const [savingAction, setSavingAction] = useState(false)
  const [checkout, setCheckout] = useState({ serviceId: '', service: 'Corte clásico', amount: '15000', paymentMethod: 'Efectivo' as 'Efectivo' | 'Transferencia' | 'Tarjeta' })
  const [newAppointment, setNewAppointment] = useState<{ customer: string; phone: string; time: string; barberId: string; serviceId: string; recurring: boolean; recurrenceEnd: 'rolling' | 'date'; endDate: string }>({ customer: '', phone: '', time: '09:00', barberId: '', serviceId: '', recurring: false, recurrenceEnd: 'rolling', endDate: addDays(toLocalIso(new Date()), 84) })
  const [editAppointment, setEditAppointment] = useState({ customer: '', phone: '', dateIso: '', time: '', barberId: '', serviceId: '' })

  const barberFilter = availableMembers.some((member) => member.id === selectedBarberId) ? selectedBarberId : availableMembers[0]?.id ?? ''

  useEffect(() => {
    if (!showNew && !selectedId) return
    const scrollPosition = window.scrollY
    const previous = {
      position: document.body.style.position,
      top: document.body.style.top,
      width: document.body.style.width,
      overflow: document.body.style.overflow,
    }
    document.body.style.position = 'fixed'
    document.body.style.top = `-${scrollPosition}px`
    document.body.style.width = '100%'
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.position = previous.position
      document.body.style.top = previous.top
      document.body.style.width = previous.width
      document.body.style.overflow = previous.overflow
      window.scrollTo(0, scrollPosition)
    }
  }, [selectedId, showNew])

  const visibleAppointments = useMemo(() => appointments
    .filter((appointment) => appointment.dateIso === dateIso)
    .filter((appointment) => appointment.barberId === barberFilter)
    .sort((a, b) => a.time.localeCompare(b.time)), [appointments, barberFilter, dateIso])
  const activeSchedule = schedules.find((schedule) => schedule.barberId === barberFilter)
  const availableTimes = useMemo(() => {
    if (!activeSchedule) return []
    const durations = services.filter((service) => service.barberId === barberFilter).map((service) => service.durationMinutes)
    const shortestService = durations.length ? Math.min(...durations) : 30
    return createDynamicAvailableTimes(
      activeSchedule,
      dateIso,
      exceptions,
      visibleAppointments.filter((appointment) => appointment.status !== 'cancelled').map((appointment) => ({ time: appointment.time, durationMinutes: appointment.durationMinutes })),
      shortestService,
      30,
    )
  }, [activeSchedule, barberFilter, dateIso, exceptions, services, visibleAppointments])
  const timelineTimes = useMemo(() => [...new Set([...availableTimes, ...visibleAppointments.map((appointment) => appointment.time)])].sort(), [availableTimes, visibleAppointments])
  const appointmentAt = (time: string) => visibleAppointments.find((appointment) => {
    if (appointment.status === 'cancelled') return false
    const minute = timeToMinutes(time)
    const start = timeToMinutes(appointment.time)
    return minute >= start && minute < start + appointment.durationMinutes
  })
  const availableCount = timelineTimes.filter((time) => !appointmentAt(time)).length
  const reservedCount = visibleAppointments.filter((appointment) => appointment.status === 'confirmed').length
  const selected = appointments.find((appointment) => appointment.id === selectedId)
  const selectedSeries = selected?.recurringSeriesId
    ? appointments.filter((appointment) => appointment.recurringSeriesId === selected.recurringSeriesId && appointment.status !== 'cancelled')
    : []

  const contactSelectedByWhatsApp = () => {
    if (!selected) return
    const message = `Hola ${selected.customer}, te escribimos de Berlin Barber por tu turno del ${formatFullDate(selected.dateIso).toLowerCase()} a las ${selected.time} hs.`
    window.open(`https://wa.me/${toArgentinaWhatsAppNumber(selected.phone)}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer')
  }

  const moveDay = (amount: number) => {
    const [year, month, day] = dateIso.split('-').map(Number)
    const date = new Date(year, month - 1, day)
    date.setDate(date.getDate() + amount)
    setDateIso(toLocalIso(date))
    setSelectedId(null)
  }

  const openNewAppointment = (time?: string) => {
    const firstService = services.find((service) => service.barberId === barberFilter)
    setNewAppointment((current) => ({ ...current, time: time ?? current.time, barberId: barberFilter, serviceId: firstService?.id ?? '', endDate: addDays(dateIso, 84) }))
    setShowNew(true)
  }

  const updateStatus = async (status: AppointmentStatus) => {
    if (!selected || !supabase) return
    setSavingAction(true)
    const { error } = await supabase.from('appointments').update({ status: status === 'no-show' ? 'no_show' : status }).eq('id', selected.id)
    setSavingAction(false)
    if (error) {
      onNotice(error.message, 'error')
      return
    }
    onAppointmentsChange(appointments.map((appointment) => appointment.id === selected.id ? {
      ...appointment,
      status,
    } : appointment))
    onNotice(`Turno marcado como ${statusLabels[status].toLowerCase()}.`, status === 'cancelled' ? 'error' : 'success')
    setSelectedId(null)
  }

  const completeAppointment = async (event: FormEvent) => {
    event.preventDefault()
    if (!selected || !supabase || Number(checkout.amount) <= 0) return
    setSavingAction(true)
    const paymentMethod = checkout.paymentMethod === 'Efectivo' ? 'cash' : checkout.paymentMethod === 'Transferencia' ? 'transfer' : 'card'
    const { error } = await supabase.rpc('complete_appointment', {
      p_appointment_id: selected.id,
      p_service_id: checkout.serviceId || null,
      p_service_name: checkout.service,
      p_amount: Number(checkout.amount),
      p_payment_method: paymentMethod,
    })
    setSavingAction(false)
    if (error) {
      onNotice(error.message, 'error')
      return
    }
    onAppointmentsChange(appointments.map((appointment) => appointment.id === selected.id ? {
      ...appointment,
      status: 'completed',
      service: checkout.service,
      amount: Number(checkout.amount),
      paymentMethod: checkout.paymentMethod,
    } : appointment))
    onNotice('Turno completado y movimiento enviado a Caja.', 'success')
    setShowCloseTurn(false)
    setSelectedId(null)
  }

  const createAppointment = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase || !newAppointment.customer.trim() || newAppointment.phone.replace(/\D/g, '').length < 8) return
    const selectedService = services.find((service) => service.id === newAppointment.serviceId && service.barberId === newAppointment.barberId)
    if (!selectedService) {
      onNotice('Elegí uno de los servicios del barbero.', 'error')
      return
    }
    const lastDate = newAppointment.recurring
      ? (newAppointment.recurrenceEnd === 'rolling' ? addDays(dateIso, 90) : newAppointment.endDate)
      : dateIso
    if (lastDate < dateIso) {
      onNotice('La fecha final no puede ser anterior al primer turno.', 'error')
      return
    }

    const recurringSchedule = schedules.find((schedule) => schedule.barberId === newAppointment.barberId)
    const occupiedForDate = appointments
      .filter((appointment) => appointment.barberId === newAppointment.barberId && appointment.dateIso === dateIso && appointment.status !== 'cancelled')
      .map((appointment) => ({ time: appointment.time, durationMinutes: appointment.durationMinutes }))
    if (!recurringSchedule || !createDynamicAvailableTimes(recurringSchedule, dateIso, exceptions, occupiedForDate, selectedService.durationMinutes, 30).includes(newAppointment.time)) {
      onNotice('Ese horario no forma parte de la jornada disponible.', 'error')
      return
    }

    setSavingAction(true)
    let errorMessage = ''
    let recurringResult: { created?: number; skipped?: number } | null = null
    if (newAppointment.recurring) {
      const { data, error } = await supabase.rpc('create_recurring_appointments', {
        p_barber_id: newAppointment.barberId,
        p_service_id: selectedService.id,
        p_customer_name: newAppointment.customer.trim(),
        p_customer_phone: newAppointment.phone.trim(),
        p_start_date: dateIso,
        p_end_date: lastDate,
        p_start_time: newAppointment.time,
        p_duration: selectedService.durationMinutes,
      })
      if (error) errorMessage = error.message
      else recurringResult = data as { created?: number; skipped?: number }
    } else {
      const { error } = await supabase.from('appointments').insert({
        business_id: businessId,
        barber_id: newAppointment.barberId,
        appointment_date: dateIso,
        start_time: newAppointment.time,
        duration_minutes: selectedService.durationMinutes,
        service_id: selectedService.id,
        service_name: selectedService.name,
        customer_name: newAppointment.customer.trim(),
        customer_phone: newAppointment.phone.trim(),
        status: 'confirmed',
        source: 'manual',
        created_by: currentUserId,
      })
      if (error) errorMessage = error.code === '23P01' ? 'Ese horario ya está ocupado.' : error.message
    }
    setSavingAction(false)
    if (errorMessage) {
      onNotice(errorMessage, 'error')
      return
    }

    await onRefresh()
    setShowNew(false)
    setNewAppointment((current) => ({ ...current, customer: '', phone: '', recurring: false, recurrenceEnd: 'rolling' }))
    if (newAppointment.recurring) {
      onNotice(`Turno fijo creado: ${recurringResult?.created ?? 0} fechas${recurringResult?.skipped ? ` (${recurringResult.skipped} ocupadas se omitieron)` : ''}.`, 'success')
    } else {
      onNotice('Turno manual guardado en la agenda.', 'success')
    }
  }

  const removeRecurringAppointments = async (scope: 'one' | 'future' | 'all') => {
    if (!selected?.recurringSeriesId || !supabase) return
    setSavingAction(true)
    let query = supabase.from('appointments').update({ status: 'cancelled' }).eq('recurring_series_id', selected.recurringSeriesId).neq('status', 'completed')
    if (scope === 'one') query = query.eq('id', selected.id)
    if (scope === 'future') query = query.gte('appointment_date', selected.dateIso)
    const { error } = await query
    if (!error && scope === 'all') await supabase.from('recurring_appointment_series').update({ active: false }).eq('id', selected.recurringSeriesId)
    setSavingAction(false)
    if (error) {
      onNotice(error.message, 'error')
      return
    }
    await onRefresh()
    setSelectedId(null)
    onNotice(scope === 'one' ? 'Se liberó esta fecha del turno fijo.' : 'Los turnos seleccionados fueron liberados.', 'success')
  }

  const openCheckout = () => {
    const service = services.find((item) => item.id === selected?.serviceId)
      ?? services.find((item) => item.barberId === selected?.barberId)
    if (service) setCheckout({ serviceId: service.id, service: service.name, amount: String(service.price), paymentMethod: 'Efectivo' })
    setShowCloseTurn(true)
  }

  const openEdit = () => {
    if (!selected) return
    const firstService = services.find((service) => service.barberId === selected.barberId)
    setEditAppointment({ customer: selected.customer, phone: selected.phone, dateIso: selected.dateIso, time: selected.time, barberId: selected.barberId, serviceId: selected.serviceId ?? firstService?.id ?? '' })
    setShowEditTurn(true)
  }

  const saveEditedAppointment = async (event: FormEvent) => {
    event.preventDefault()
    if (!selected || !supabase || editAppointment.phone.replace(/\D/g, '').length < 8) return
    const schedule = schedules.find((item) => item.barberId === editAppointment.barberId)
    const service = services.find((item) => item.id === editAppointment.serviceId && item.barberId === editAppointment.barberId)
    if (!service) {
      onNotice('Elegí uno de los servicios del barbero.', 'error')
      return
    }
    const occupiedForDate = appointments
      .filter((appointment) => appointment.id !== selected.id && appointment.barberId === editAppointment.barberId && appointment.dateIso === editAppointment.dateIso && appointment.status !== 'cancelled')
      .map((appointment) => ({ time: appointment.time, durationMinutes: appointment.durationMinutes }))
    if (!schedule || !createDynamicAvailableTimes(schedule, editAppointment.dateIso, exceptions, occupiedForDate, service.durationMinutes, 30).includes(editAppointment.time)) {
      onNotice('La nueva fecha y hora no forman parte de la jornada disponible.', 'error')
      return
    }
    setSavingAction(true)
    const { error } = await supabase.from('appointments').update({
      barber_id: editAppointment.barberId,
      service_id: service.id,
      service_name: service.name,
      appointment_date: editAppointment.dateIso,
      start_time: editAppointment.time,
      duration_minutes: service.durationMinutes,
      customer_name: editAppointment.customer.trim(),
      customer_phone: editAppointment.phone.trim(),
    }).eq('id', selected.id)
    setSavingAction(false)
    if (error) {
      onNotice(error.code === '23P01' ? 'Ese horario ya está ocupado.' : error.message, 'error')
      return
    }
    await onRefresh()
    setShowEditTurn(false)
    setSelectedId(null)
    onNotice('Turno actualizado.', 'success')
  }

  return (
    <section className="admin-view">
      <div className="admin-view__header"><div><p className="admin-overline">Jornada de trabajo</p><h1>{role === 'owner' ? 'Agenda' : 'Mi agenda'}</h1><p>Visualizá todos los horarios disponibles y reservados.</p></div><div className="admin-header-actions"><button className="admin-secondary admin-secondary--fit" type="button" onClick={onOpenShare}><Share2 size={18} /> Compartir reservas</button><button className="admin-primary admin-primary--fit" type="button" onClick={() => openNewAppointment()}><Plus size={18} /> Nuevo turno</button></div></div>

      <PushNotificationCard onNotice={onNotice} />

      <div className="agenda-toolbar admin-card">
        <div className="agenda-date-control"><button type="button" onClick={() => moveDay(-1)} aria-label="Día anterior"><ChevronLeft /></button><label><CalendarDays size={18} /><input type="date" value={dateIso} onChange={(event) => setDateIso(event.target.value)} /></label><button type="button" onClick={() => moveDay(1)} aria-label="Día siguiente"><ChevronRight /></button></div>
        {role === 'owner' && <div className="admin-segmented admin-segmented--barbers">{availableMembers.map((barber) => <button key={barber.id} type="button" className={barberFilter === barber.id ? 'is-active' : ''} onClick={() => { setSelectedBarberId(barber.id); setSelectedId(null) }}>{barber.name.split(' ')[0]}</button>)}</div>}
      </div>

      <div className="agenda-summary">
        <article><span className="agenda-summary__icon agenda-summary__icon--reserved"><CalendarDays size={18} /></span><div><strong>{reservedCount}</strong><small>reservados</small></div></article>
        <article><span className="agenda-summary__icon agenda-summary__icon--available"><Clock3 size={18} /></span><div><strong>{availableCount}</strong><small>disponibles</small></div></article>
      </div>

      <div className="agenda-heading"><div><h2>{formatFullDate(dateIso)}</h2><span>{availableMembers.find((barber) => barber.id === barberFilter)?.name} · {timelineTimes.length} horarios</span></div><div className="agenda-legend"><span><i className="is-available" /> Disponible</span><span><i className="is-confirmed" /> Confirmado</span><span><i className="is-completed" /> Completado</span></div></div>

      <div className="agenda-list agenda-timeline">
        {loading && <div className="admin-empty"><LoaderCircle className="admin-auth-state__spinner" /><strong>Cargando agenda</strong></div>}
        {!loading && timelineTimes.length === 0 && <div className="admin-empty"><CalendarDays /><strong>No hay jornada configurada</strong><span>Revisá el horario habitual o las excepciones de esta fecha.</span></div>}
        {!loading && timelineTimes.map((time) => {
          const occupyingAppointment = appointmentAt(time)
          const appointment = occupyingAppointment?.time === time ? occupyingAppointment : undefined
          if (!occupyingAppointment) return <button type="button" key={time} className="agenda-item agenda-item--available" onClick={() => openNewAppointment(time)}><time>{time}</time><span className="agenda-item__line" /><span className="agenda-item__availability"><strong>Disponible</strong><small>Agregar un turno en este horario</small></span><ChevronRight className="agenda-item__chevron" size={18} /></button>
          if (!appointment) {
            const endTime = minutesToTime(timeToMinutes(occupyingAppointment.time) + occupyingAppointment.durationMinutes)
            return <div key={time} className="agenda-item agenda-item--blocked"><time>{time}</time><span className="agenda-item__line" /><span className="agenda-item__availability"><strong>Ocupado</strong><small>El servicio anterior finaliza a las {endTime}</small></span></div>
          }
          const barber = availableMembers.find((item) => item.id === appointment.barberId)
          return (
            <button type="button" key={appointment.id} className={`agenda-item agenda-item--${appointment.status}`} onClick={() => { setSelectedId(appointment.id); setShowCloseTurn(false); setShowEditTurn(false) }}>
              <time>{appointment.time}</time><span className="agenda-item__line" /><span className="agenda-item__avatar">{barber?.initials}</span>
              <span className="agenda-item__customer"><strong>{appointment.customer}</strong><small>{appointment.service ?? 'Servicio'} · {appointment.durationMinutes} min · {barber?.name}{appointment.recurringSeriesId && <span className="recurring-inline"><Repeat2 size={12} /> Turno fijo</span>}</small></span>
              <span className={`status-badge status-badge--${appointment.status}`}>{statusLabels[appointment.status]}</span>
            </button>
          )
        })}
      </div>

      {selected && (
        <div className="admin-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setSelectedId(null)}>
          <aside className="admin-drawer" role="dialog" aria-modal="true" aria-labelledby="appointment-title">
            <button className="admin-icon-button admin-drawer__close" type="button" onClick={() => setSelectedId(null)} aria-label="Cerrar"><X /></button>
            <p className="admin-overline">Detalle del turno</p><h2 id="appointment-title">{selected.time} · {selected.customer}</h2>
            {selected.recurringSeriesId && <div className="recurring-banner"><span><Repeat2 size={18} /></span><div><strong>Turno fijo semanal</strong><small>Todos los {weekdayName(selected.dateIso)} a las {selected.time} · {selectedSeries.length} fechas en agenda</small></div></div>}
            <div className="appointment-contact"><span><UserRound size={18} /></span><div><strong>{selected.customer}</strong><small>+54 {selected.phone}</small></div></div>
            <button className="admin-whatsapp" type="button" onClick={contactSelectedByWhatsApp}><MessageCircle size={18} /> Contactar por WhatsApp</button>
            <dl className="appointment-data"><div><dt>Barbero</dt><dd>{availableMembers.find((item) => item.id === selected.barberId)?.name}</dd></div><div><dt>Servicio</dt><dd>{selected.service ?? 'Sin especificar'} · {selected.durationMinutes} min</dd></div><div><dt>Origen</dt><dd>{selected.source}</dd></div><div><dt>Estado</dt><dd>{statusLabels[selected.status]}</dd></div></dl>
            {showEditTurn ? <form className="admin-form close-turn" onSubmit={saveEditedAppointment}>
              <h3>Editar turno</h3>
              <label>Cliente<input value={editAppointment.customer} onChange={(event) => setEditAppointment({ ...editAppointment, customer: event.target.value })} required /></label>
              <label>Teléfono<input value={editAppointment.phone} onChange={(event) => setEditAppointment({ ...editAppointment, phone: event.target.value })} required /></label>
              <label>Barbero<select value={editAppointment.barberId} onChange={(event) => {
                const barberId = event.target.value
                const firstService = services.find((service) => service.barberId === barberId)
                setEditAppointment({ ...editAppointment, barberId, serviceId: firstService?.id ?? '' })
              }}>{availableMembers.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label>
              <label>Servicio<select value={editAppointment.serviceId} onChange={(event) => setEditAppointment({ ...editAppointment, serviceId: event.target.value })} required>{services.filter((service) => service.barberId === editAppointment.barberId).map((service) => <option key={service.id} value={service.id}>{service.name} · {service.durationMinutes} min</option>)}</select></label>
              <div className="admin-form__row"><label>Fecha<input type="date" value={editAppointment.dateIso} onChange={(event) => setEditAppointment({ ...editAppointment, dateIso: event.target.value })} required /></label><label>Horario<input type="time" step={900} value={editAppointment.time} onChange={(event) => setEditAppointment({ ...editAppointment, time: event.target.value })} required /></label></div>
              <button className="admin-primary" type="submit" disabled={savingAction}>{savingAction ? 'Guardando…' : 'Guardar cambios'}</button><button className="admin-secondary" type="button" disabled={savingAction} onClick={() => setShowEditTurn(false)}>Volver</button>
            </form> : selected.status === 'completed' ? <div className="completed-payment"><span>Registrado en Caja</span><strong>{selected.service}</strong><small>${selected.amount?.toLocaleString('es-AR')} · {selected.paymentMethod}</small></div> : showCloseTurn ? (
              <form className="admin-form close-turn" onSubmit={completeAppointment}><h3>Cerrar turno</h3><label>Corte realizado<select value={checkout.serviceId || 'custom'} onChange={(event) => { const service = services.find((item) => item.id === event.target.value); setCheckout(service ? { ...checkout, serviceId: service.id, service: service.name, amount: String(service.price) } : { ...checkout, serviceId: '', service: 'Otro' }) }}>{services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}<option value="custom">Otro</option></select></label><div className="admin-form__row"><label>Importe<input type="number" min="1" value={checkout.amount} onChange={(event) => setCheckout({ ...checkout, amount: event.target.value })} /></label><label>Método<select value={checkout.paymentMethod} onChange={(event) => setCheckout({ ...checkout, paymentMethod: event.target.value as typeof checkout.paymentMethod })}><option>Efectivo</option><option>Transferencia</option><option>Tarjeta</option></select></label></div><button className="admin-primary" type="submit" disabled={savingAction}>{savingAction ? <LoaderCircle className="admin-auth-state__spinner" size={18} /> : null}{savingAction ? 'Registrando…' : 'Confirmar y enviar a Caja'}</button><button className="admin-secondary" type="button" onClick={() => setShowCloseTurn(false)} disabled={savingAction}>Volver</button></form>
            ) : <><div className="appointment-actions"><button type="button" className="admin-secondary" onClick={openEdit} disabled={savingAction}><Pencil size={16} /> Editar turno</button><button type="button" className="admin-primary" onClick={openCheckout} disabled={savingAction}>Marcar completado</button><button type="button" className="admin-secondary" onClick={() => void updateStatus('no-show')} disabled={savingAction}>No asistió</button>{!selected.recurringSeriesId && <button type="button" className="admin-danger" onClick={() => void updateStatus('cancelled')} disabled={savingAction}>Cancelar turno</button>}</div>{selected.recurringSeriesId && <div className="recurring-actions"><h3>Administrar turno fijo</h3><p>Elegí qué fechas querés liberar. Los turnos ya completados se conservan en Caja.</p><button type="button" onClick={() => void removeRecurringAppointments('one')} disabled={savingAction}>Solo esta fecha</button><button type="button" onClick={() => void removeRecurringAppointments('future')} disabled={savingAction}>Esta fecha y las siguientes</button><button type="button" className="is-danger" onClick={() => void removeRecurringAppointments('all')} disabled={savingAction}>Finalizar toda la serie</button></div>}</>}
          </aside>
        </div>
      )}

      {showNew && (
        <div className="admin-modal-backdrop admin-modal-backdrop--appointment" onMouseDown={(event) => event.target === event.currentTarget && setShowNew(false)}><div className="admin-modal admin-modal--appointment" role="dialog" aria-modal="true" aria-labelledby="new-title">
          <div className="admin-modal__header"><div><p className="admin-overline">Carga manual</p><h2 id="new-title">Nuevo turno</h2></div><button className="admin-icon-button" type="button" onClick={() => setShowNew(false)} aria-label="Cerrar"><X /></button></div>
          <form className="admin-form" onSubmit={createAppointment}>
            <label>Cliente<input value={newAppointment.customer} onChange={(event) => setNewAppointment({ ...newAppointment, customer: event.target.value })} placeholder="Nombre y apellido" required /></label>
            <label>Teléfono<input value={newAppointment.phone} onChange={(event) => setNewAppointment({ ...newAppointment, phone: event.target.value })} placeholder="11 2345 6789" required /></label>
            <div className="admin-form__row">
              <label>Barbero<select value={newAppointment.barberId} onChange={(event) => {
                const barberId = event.target.value
                const firstService = services.find((service) => service.barberId === barberId)
                setNewAppointment({ ...newAppointment, barberId, serviceId: firstService?.id ?? '' })
              }}>{availableMembers.map((barber) => <option key={barber.id} value={barber.id}>{barber.name}</option>)}</select></label>
              <label>Servicio<select value={newAppointment.serviceId} onChange={(event) => setNewAppointment({ ...newAppointment, serviceId: event.target.value })} required>{services.filter((service) => service.barberId === newAppointment.barberId).map((service) => <option key={service.id} value={service.id}>{service.name} · {service.durationMinutes} min</option>)}</select></label>
            </div>
            <label>Horario<input type="time" step={900} value={newAppointment.time} onChange={(event) => setNewAppointment({ ...newAppointment, time: event.target.value })} /></label>
            <label className="recurring-toggle"><input type="checkbox" checked={newAppointment.recurring} onChange={(event) => setNewAppointment({ ...newAppointment, recurring: event.target.checked })} /><span className="recurring-toggle__icon"><Repeat2 size={20} /></span><span><strong>Convertir en turno fijo</strong><small>Se repetirá todos los {weekdayName(dateIso)} a las {newAppointment.time}.</small></span><i /></label>
            {newAppointment.recurring && <div className="recurring-config"><p><CalendarDays size={16} /> ¿Hasta cuándo se repite?</p><label className="recurring-option"><input type="radio" name="recurrence-end" checked={newAppointment.recurrenceEnd === 'rolling'} onChange={() => setNewAppointment({ ...newAppointment, recurrenceEnd: 'rolling' })} /><span><strong>Sin fecha de fin</strong><small>Se crearán los turnos de los próximos 90 días.</small></span></label><label className="recurring-option"><input type="radio" name="recurrence-end" checked={newAppointment.recurrenceEnd === 'date'} onChange={() => setNewAppointment({ ...newAppointment, recurrenceEnd: 'date' })} /><span><strong>Elegir una fecha final</strong><small>El último turno se creará antes de esta fecha.</small></span></label>{newAppointment.recurrenceEnd === 'date' && <label className="recurring-end-date">Fecha final<input type="date" min={dateIso} value={newAppointment.endDate} onChange={(event) => setNewAppointment({ ...newAppointment, endDate: event.target.value })} required /></label>}</div>}
            <button className="admin-primary" type="submit" disabled={savingAction}>{savingAction && <LoaderCircle className="admin-auth-state__spinner" size={18} />} {savingAction ? 'Guardando…' : newAppointment.recurring ? 'Crear turno fijo' : 'Guardar turno'}</button>
          </form>
        </div></div>
      )}
    </section>
  )
}
